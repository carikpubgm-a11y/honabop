import { BoxGeometry, Group, Mesh, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { heroModel } from "./model/hero-model.config";
import { glbModel } from "./model/load-glb";
import { bounds, proceduralModel } from "./model/mesh-data";
import { createStoryState, REST_POINTS, REST_SHOTS } from "./story/shots";
import { buildTimeline, sceneAt } from "./story/timeline";

const boxMesh = (name: string) => {
  const mesh = new Mesh(new BoxGeometry(4, 1, 2).translate(5, 3, 0));
  mesh.name = name;
  return mesh;
};

describe("hero model", () => {
  it.each([true, false])("procedural sofa measures exactly the configured size (blockout: %s)", (blockout) => {
    const model = proceduralModel({ blockout, inner: 4, corner: 2, tube: 4 });
    const { min, max } = bounds([model.fabric, model.legs]);
    expect(max.map((v, i) => v - min[i]!).map((m) => Math.round(m * 1000))).toEqual([2200, 820, 950]);
    expect(min[1]).toBeCloseTo(0);
  });

  it.each([true, false])("turns its surface outwards, so nothing visible is culled (blockout: %s)", (blockout) => {
    const model = proceduralModel({ blockout, inner: 4, corner: 2, tube: 5 });
    for (const { position, normal, index } of [model.fabric, model.legs]) {
      const at = (array: Float32Array, i: number) => new Vector3().fromArray(array, i * 3);
      let inwards = 0;
      let total = 0;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]!, index[i + 1]!, index[i + 2]!];
        const face = at(position, b).sub(at(position, a)).cross(at(position, c).sub(at(position, a)));
        const side = at(normal, a).add(at(normal, b)).add(at(normal, c));
        total += face.length();
        if (face.dot(side) < 0) inwards += face.length();
      }
      // Piping folds a little on the hidden side of tight corners.
      expect(inwards / total).toBeLessThan(0.001);
    }
  });

  it("puts a GLB on the floor at the configured width", () => {
    const root = new Group().add(boxMesh("Frame"), boxMesh("Fabric"), boxMesh("Legs"));
    const { min, max } = bounds([glbModel(root, heroModel, "test.glb").fabric]);
    expect(max[0] - min[0]).toBeCloseTo(2.2);
    expect(min[1]).toBeCloseTo(0);
    expect(min[0] + max[0]).toBeCloseTo(0);
  });

  it("names the mesh that is missing from a GLB", () => {
    const root = new Group().add(boxMesh("Frame"), boxMesh("Fabric"));
    expect(() => glbModel(root, heroModel, "test.glb")).toThrow(/"Legs" \(parts\.legs\).*Names in the file: Frame, Fabric/);
  });
});

describe("hero timeline", () => {
  it("gives the same state for the same progress in both directions", () => {
    const state = createStoryState();
    const timeline = buildTimeline(state, []);
    expect(timeline.duration()).toBe(1);
    const at = (progress: number) => {
      timeline.progress(progress);
      // gsap keeps its cache on the object it animates.
      return { ...state, _gsap: undefined };
    };
    const points = [0, 0.15, 0.3, 0.43, 0.55, 0.63, 0.72, 0.84, 1];
    const forward = points.map(at);
    const backward = points.toReversed().map(at).toReversed();
    expect(backward).toEqual(forward);
    expect(forward[0]).toMatchObject(createStoryState());
    expect(forward[8]).toMatchObject({ shot: 5, reveal: 1, fabric: 2, room: 1, dims: 0 });
  });

  it("shows the still pictures' camera at every resting point", () => {
    const state = createStoryState();
    const timeline = buildTimeline(state, []);
    REST_POINTS.forEach((point, scene) => {
      timeline.progress(point);
      expect(state.shot).toBeCloseTo(REST_SHOTS[scene]!);
      expect(sceneAt(point)).toBe(scene);
    });
  });
});
