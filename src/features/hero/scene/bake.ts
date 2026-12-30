import { bounds, proceduralModel, type Bounds, type Detail, type HeroModel, type MeshData } from "../model/mesh-data";
import type { Stroke, StrokeKind, Vec3 } from "../model/sofa";
import { contactMap, surfaceMap } from "./surface";

/** Everything that takes real computing, as plain arrays. No three.js, so the worker stays small. */
export interface SceneData {
  fabric: MeshData;
  legs: MeshData;
  bounds: Bounds;
  lines: LineData;
  dimensions: { mm: number; at: Vec3 }[];
  surface: Uint8Array<ArrayBuffer>;
  surfaceSize: number;
  floorContact: Uint8Array<ArrayBuffer>;
  wallContact: Uint8Array<ArrayBuffer>;
  wallZ: number;
}

export interface LineData {
  positions: Float32Array;
  /** Per segment: drawing time at both ends, place along the stroke at both ends. */
  timing: Float32Array;
  /** Per segment: kind, weight, seed. */
  style: Float32Array;
}

export interface BakeRequest {
  detail: Detail;
  surfaceSize: number;
  /** Set when the furniture comes from a GLB. */
  model?: HeroModel;
}

const WALL_GAP = 0.09;

export function bakeScene({ detail, surfaceSize, model = proceduralModel(detail) }: BakeRequest): SceneData {
  const box = bounds([model.fabric, model.legs]);
  const wallZ = box.min[2] - WALL_GAP;
  const dimensions = dimensionLines(box);
  return {
    fabric: model.fabric,
    legs: model.legs,
    bounds: box,
    lines: packLines([...model.strokes, ...dimensions.strokes]),
    dimensions: dimensions.labels,
    surface: surfaceMap(surfaceSize),
    surfaceSize,
    floorContact: contactMap(model.blockers, "floor", wallZ),
    wallContact: contactMap(model.blockers, "wall", wallZ),
    wallZ,
  };
}

/** Buffers that can move between threads without copying. */
export function buffersOf({ fabric, legs, lines, surface, floorContact, wallContact }: SceneData): ArrayBuffer[] {
  return [...Object.values(fabric), ...Object.values(legs), ...Object.values(lines), surface, floorContact, wallContact].map(
    (array) => array.buffer as ArrayBuffer,
  );
}

type LineStroke = Omit<Stroke, "kind"> & { kind: StrokeKind | "dimension" };
const KINDS = { guide: 0, contour: 1, edge: 2, dimension: 3 } as const;

function packLines(strokes: LineStroke[]): LineData {
  const positions: number[] = [];
  const timing: number[] = [];
  const style: number[] = [];
  strokes.forEach((stroke, id) => {
    const count = stroke.points.length - 1;
    for (let i = 0; i < count; i++) {
      positions.push(...stroke.points[i]!, ...stroke.points[i + 1]!);
      const at = (k: number) => stroke.from + ((stroke.to - stroke.from) * k) / count;
      timing.push(at(i), at(i + 1), i / count, (i + 1) / count);
      style.push(KINDS[stroke.kind], stroke.weight, id * 0.618);
    }
  });
  return { positions: new Float32Array(positions), timing: new Float32Array(timing), style: new Float32Array(style) };
}

/** Width, height and depth lines with end ticks, growing from the middle. */
function dimensionLines({ min, max }: Bounds) {
  const away = 0.17;
  const strokes: LineStroke[] = [];
  const line = (a: Vec3, b: Vec3, tick: Vec3) => {
    const mid = a.map((v, i) => (v + b[i]!) / 2) as Vec3;
    strokes.push({ points: [mid, a], kind: "dimension", from: 0, to: 0.8, weight: 1 }, { points: [mid, b], kind: "dimension", from: 0, to: 0.8, weight: 1 });
    for (const end of [a, b]) {
      const shifted = (k: number) => end.map((v, i) => v + tick[i]! * k) as Vec3;
      strokes.push({ points: [shifted(-1), shifted(1)], kind: "dimension", from: 0.82, to: 1, weight: 1 });
    }
    return mid;
  };
  const width = line([min[0], 0, max[2] + away], [max[0], 0, max[2] + away], [0, 0, 0.05]);
  const height = line([min[0] - away, 0, max[2]], [min[0] - away, max[1], max[2]], [0.05, 0, 0]);
  const depth = line([max[0] + away, 0, min[2]], [max[0] + away, 0, max[2]], [0.05, 0, 0]);
  const mm = (metres: number) => Math.round(metres * 1000);
  return {
    strokes,
    labels: [
      { mm: mm(max[0] - min[0]), at: width },
      { mm: mm(max[1] - min[1]), at: height },
      { mm: mm(max[2] - min[2]), at: depth },
    ],
  };
}
