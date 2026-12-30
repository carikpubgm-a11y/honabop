import { BufferGeometry, EdgesGeometry, Float32BufferAttribute, Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import type { HeroModelConfig } from "./hero-model.config";
import { bounds, mergeMeshes, transform, type HeroModel, type MeshData } from "./mesh-data";
import { guideStrokes, schedule, type Stroke, type Vec3 } from "./sofa";

export async function loadGlb(url: string, config: HeroModelConfig): Promise<HeroModel> {
  const gltf = await new GLTFLoader().loadAsync(url);
  return glbModel(gltf.scene, config, url);
}

/** Finds the named meshes, puts the model on the floor and scales it to `sizeMm.width`. */
export function glbModel(root: Object3D, config: HeroModelConfig, url: string): HeroModel {
  root.updateMatrixWorld(true);
  const parts = { frame: collect(root, config.parts.frame), fabric: collect(root, config.parts.fabric), legs: collect(root, config.parts.legs) };
  const missing = (Object.keys(parts) as (keyof typeof parts)[]).filter((key) => parts[key].length === 0);
  if (missing.length > 0) {
    const names: string[] = [];
    root.traverse((node) => {
      if (node.name) names.push(node.name);
    });
    throw new Error(
      `Hero model ${url}: mesh not found: ${missing.map((key) => `"${config.parts[key]}" (parts.${key})`).join(", ")}. ` +
        `Names in the file: ${names.join(", ") || "none"}. Fix them in hero-model.config.ts or in the GLB.`,
    );
  }

  const fabric = mergeMeshes([...parts.frame, ...parts.fabric]);
  const legs = mergeMeshes(parts.legs);
  const raw = bounds([fabric, legs]);
  const scale = config.sizeMm.width / 1000 / (raw.max[0] - raw.min[0]);
  transform([fabric, legs], [-(raw.min[0] + raw.max[0]) / 2, -raw.min[1], -(raw.min[2] + raw.max[2]) / 2], [scale, scale, scale]);
  const { min, max } = bounds([fabric, legs]);
  return {
    fabric,
    legs,
    strokes: [...guideStrokes, ...edgeStrokes(fabric, "contour"), ...edgeStrokes(fabric, "edge")],
    blockers: [
      {
        kind: "frame",
        center: [0, (max[1] + min[1]) / 2 + 0.06, 0],
        size: [max[0] - min[0], max[1] - min[1] - 0.12, max[2] - min[2]],
        radius: 0.05,
        crown: [0, 0, 0],
        tilt: 0,
      },
    ],
  };
}

/** Every mesh at or under the named node, with only the data the hero material needs. */
function collect(root: Object3D, name: string): MeshData[] {
  const found: MeshData[] = [];
  root.getObjectByName(name)?.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const source = node.geometry as BufferGeometry;
    const geometry = new BufferGeometry();
    geometry.setIndex(source.index);
    geometry.setAttribute("position", source.getAttribute("position").clone());
    if (source.getAttribute("normal")) geometry.setAttribute("normal", source.getAttribute("normal").clone());
    else geometry.computeVertexNormals();
    geometry.applyMatrix4(node.matrixWorld);
    const position = geometry.getAttribute("position");
    const normal = geometry.getAttribute("normal");
    const read = (from: typeof position) => {
      const out = new Float32Array(from.count * 3);
      for (let i = 0; i < from.count; i++) out.set([from.getX(i), from.getY(i), from.getZ(i)], i * 3);
      return out;
    };
    found.push({
      position: read(position),
      normal: read(normal),
      ao: new Float32Array(position.count).fill(1),
      index: source.index ? Uint32Array.from(source.index.array) : Uint32Array.from({ length: position.count }, (_, i) => i),
    });
  });
  return found;
}

function edgeStrokes(mesh: MeshData, kind: "contour" | "edge"): Stroke[] {
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(mesh.position, 3));
  geometry.setIndex([...mesh.index]);
  const edges = new EdgesGeometry(geometry, 28);
  const position = edges.getAttribute("position");
  const strokes: Omit<Stroke, "from" | "to">[] = [];
  for (let i = 0; i < position.count; i += 2) {
    const at = (k: number): Vec3 => [position.getX(k), position.getY(k), position.getZ(k)];
    strokes.push({ points: [at(i), at(i + 1)], kind, weight: 1 });
  }
  return schedule(strokes.sort((a, b) => a.points[0]![0] - b.points[0]![0]), 0.5);
}
