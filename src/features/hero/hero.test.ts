import { BoxGeometry, Group, Mesh } from "three";
import { describe, expect, it } from "vitest";
import { bounds, proceduralModel } from "./model/geometry";
import { heroModel } from "./model/hero-model.config";
import { glbModel } from "./model/load-model";
import { createStoryState } from "./story/shots";
import { buildTimeline } from "./story/timeline";

const boxMesh = (name: string) => {
  const mesh = new Mesh(new BoxGeometry(4, 1, 2).translate(5, 3, 0));
  mesh.name = name;
  return mesh;
};

describe("hero model", () => {
  it.each([true, false])("procedural sofa measures exactly the configured size (blockout: %s)", (blockout) => {
    const model = proceduralModel({ blockout, inner: 4, corner: 2, tube: 4 });
    const { min, max } = bounds([model.fabric, model.legs]);
    expect([max.x - min.x, max.y - min.y, max.z - min.z].map((m) => Math.round(m * 1000))).toEqual([2200, 820, 950]);
    expect(min.y).toBeCloseTo(0);
  });

  it("puts a GLB on the floor at the configured width", () => {
    const root = new Group().add(boxMesh("Frame"), boxMesh("Fabric"), boxMesh("Legs"));
    const { min, max } = bounds([glbModel(root, heroModel, "test.glb").fabric]);
    expect(max.x - min.x).toBeCloseTo(2.2);
    expect(min.y).toBeCloseTo(0);
    expect(min.x + max.x).toBeCloseTo(0);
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
});
