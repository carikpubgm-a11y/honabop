import { BufferGeometry, EdgesGeometry, Float32BufferAttribute, Mesh, type Object3D } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { bounds, proceduralModel, type Detail } from "./geometry";
import { heroModel, type HeroModelConfig } from "./hero-model.config";
import { guideStrokes, schedule, type SofaPart, type Stroke, type Vec3 } from "./sofa";

export interface HeroModel {
  fabric: BufferGeometry;
  legs: BufferGeometry;
  strokes: Stroke[];
  /** Rough boxes that darken the floor and the wall around the model. */
  blockers: SofaPart[];
}

export async function loadHeroModel(detail: Detail, phone: boolean, config: HeroModelConfig = heroModel): Promise<HeroModel> {
  if (config.source === "procedural") return proceduralModel(detail);
  const url = phone ? config.glb.mobile : config.glb.desktop;
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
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

  const fabric = mergeGeometries([...parts.frame, ...parts.fabric]);
  const legs = mergeGeometries(parts.legs);
  const box = bounds([fabric, legs]);
  const scale = config.sizeMm.width / 1000 / (box.max.x - box.min.x);
  for (const geometry of [fabric, legs]) {
    geometry.translate(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2);
    geometry.scale(scale, scale, scale);
  }
  const { min, max } = bounds([fabric, legs]);
  return {
    fabric,
    legs,
    strokes: [...guideStrokes, ...edgeStrokes(fabric, "contour"), ...edgeStrokes(fabric, "edge")],
    blockers: [
      {
        kind: "frame",
        center: [0, (max.y + min.y) / 2 + 0.06, 0],
        size: [max.x - min.x, max.y - min.y - 0.12, max.z - min.z],
        radius: 0.05,
        crown: [0, 0, 0],
        tilt: 0,
      },
    ],
  };
}

/** Every mesh at or under the named node, with only the attributes the hero material needs. */
function collect(root: Object3D, name: string): BufferGeometry[] {
  const found: BufferGeometry[] = [];
  root.getObjectByName(name)?.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    const source = (node.geometry as BufferGeometry).index ? node.geometry.toNonIndexed() : node.geometry.clone();
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", source.getAttribute("position").clone());
    if (source.getAttribute("normal")) geometry.setAttribute("normal", source.getAttribute("normal").clone());
    else geometry.computeVertexNormals();
    geometry.applyMatrix4(node.matrixWorld);
    geometry.setAttribute("aAo", new Float32BufferAttribute(new Float32Array(geometry.getAttribute("position").count).fill(1), 1));
    found.push(geometry);
  });
  return found;
}

function edgeStrokes(geometry: BufferGeometry, kind: "contour" | "edge"): Stroke[] {
  const edges = new EdgesGeometry(geometry, 28);
  const position = edges.getAttribute("position");
  const strokes: Omit<Stroke, "from" | "to">[] = [];
  for (let i = 0; i < position.count; i += 2) {
    const at = (k: number): Vec3 => [position.getX(k), position.getY(k), position.getZ(k)];
    strokes.push({ points: [at(i), at(i + 1)], kind, weight: 1 });
  }
  edges.dispose();
  return schedule(strokes.sort((a, b) => a.points[0]![0] - b.points[0]![0]), 0.5);
}
