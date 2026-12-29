import { heroModel } from "./hero-model.config";
import { axisStops, boxEdges, coreHalf, legTaper, sofaParts, sofaStrokes, softSurface, type SofaPart, type Stroke, type Vec3 } from "./sofa";

/** A triangle mesh as plain arrays: built in a worker, handed over without copying. */
export interface MeshData {
  position: Float32Array;
  normal: Float32Array;
  /** Light left by the neighbours, 1 is open sky. */
  ao: Float32Array;
  index: Uint32Array;
}

export interface HeroModel {
  /** The upholstered frame and the cushions. */
  fabric: MeshData;
  legs: MeshData;
  strokes: Stroke[];
  /** Rough boxes that darken the floor and the wall around the model. */
  blockers: SofaPart[];
}

export interface Detail {
  /** Sharp boxes without rounding, for judging rhythm and camera only. */
  blockout: boolean;
  inner: number;
  corner: number;
  tube: number;
}

interface Shape {
  positions: number[];
  /** Smooth normals are computed when a shape does not bring its own. */
  normals?: number[];
  index: number[];
}

/** Grid over the six faces of a cube, `at` maps a cube point to a vertex number. */
function cubeFaces(half: Vec3, stops: number[][], at: (cube: Vec3, axis: number, side: number) => number): number[] {
  const index: number[] = [];
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const us = stops[u]!;
    const vs = stops[v]!;
    for (const side of [1, -1]) {
      const grid = us.map((a) =>
        vs.map((b) => {
          const cube: Vec3 = [0, 0, 0];
          cube[axis] = side * half[axis]!;
          cube[u] = a;
          cube[v] = b;
          return at(cube, axis, side);
        }),
      );
      for (let i = 0; i < us.length - 1; i++) {
        for (let j = 0; j < vs.length - 1; j++) {
          const [a, b, c, d] = [grid[i]![j]!, grid[i + 1]![j]!, grid[i + 1]![j + 1]!, grid[i]![j + 1]!];
          if (side > 0) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }
      }
    }
  }
  return index;
}

/** A rounded, swollen box with shared vertices, so its normals are smooth all around. */
function softBox(part: SofaPart, { inner, corner }: Detail): Shape {
  const half = coreHalf(part);
  const stops = half.map((h) => axisStops(h, part.radius, inner, corner));
  const positions: number[] = [];
  const known = new Map<string, number>();
  const index = cubeFaces(half, stops, (cube) => {
    const key = `${Math.round(cube[0] * 1e5)},${Math.round(cube[1] * 1e5)},${Math.round(cube[2] * 1e5)}`;
    let id = known.get(key);
    if (id === undefined) {
      id = positions.length / 3;
      known.set(key, id);
      positions.push(...softSurface(part, cube));
    }
    return id;
  });
  return { positions, index };
}

function flatBox(part: SofaPart): Shape {
  const half = part.size.map((v) => v / 2) as Vec3;
  const positions: number[] = [];
  const normals: number[] = [];
  const index = cubeFaces(half, half.map((h) => [-h, h]), (cube, axis, side) => {
    positions.push(...cube.map((v, i) => v + part.center[i]!));
    normals.push(axis === 0 ? side : 0, axis === 1 ? side : 0, axis === 2 ? side : 0);
    return positions.length / 3 - 1;
  });
  return { positions, normals, index };
}

const subtract = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const length = Math.hypot(...a) || 1;
  return [a[0] / length, a[1] / length, a[2] / length];
};

/** Sewn piping along the loop of a cushion that faces the viewer. */
function piping(part: SofaPart, sides: number): Shape {
  const radius = 0.0068;
  // boxEdges: 0-3 run along x, 4-7 along y, 8-11 along z; signs go (+,+) (+,-) (-,-) (-,+).
  const edges = boxEdges(part, sides > 5 ? 8 : 4);
  const isSeat = part.size[1] < part.size[2];
  const loop = chain(isSeat ? [edges[0]!, edges[8]!, edges[3]!, edges[11]!] : [edges[0]!, edges[4]!, edges[1]!, edges[5]!]);
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const at = (i: number) => loop[(i + loop.length) % loop.length]!;
  // The loop is nearly flat, so its axis gives a frame that never twists.
  const axis: Vec3 = isSeat ? [0, 1, 0] : [0, Math.sin(-part.tilt), Math.cos(part.tilt)];
  loop.forEach((point, i) => {
    const tangent = unit(subtract(at(i + 1), at(i - 1)));
    const side = unit(cross(tangent, axis));
    const up = cross(side, tangent);
    for (let k = 0; k < sides; k++) {
      const angle = (k / sides) * Math.PI * 2;
      const n = side.map((v, c) => v * Math.cos(angle) + up[c]! * Math.sin(angle)) as Vec3;
      normals.push(...n);
      positions.push(point[0] + n[0] * radius, point[1] + n[1] * radius, point[2] + n[2] * radius);
      const [a, b] = [i * sides + k, i * sides + ((k + 1) % sides)];
      const next = ((i + 1) % loop.length) * sides;
      const [c, d] = [next + k, next + ((k + 1) % sides)];
      index.push(a, c, b, b, c, d);
    }
  });
  return { positions, normals, index };
}

/** Joins edges end to end, turning each one around when needed. */
function chain(edges: Vec3[][]): Vec3[] {
  const distance = (a: Vec3, b: Vec3) => Math.hypot(...subtract(a, b));
  const rest = edges.slice(1);
  const out = [...edges[0]!];
  while (rest.length > 0) {
    const end = out[out.length - 1]!;
    const best = rest
      .flatMap((edge, i) => [
        { i, points: edge, gap: distance(end, edge[0]!) },
        { i, points: edge.toReversed(), gap: distance(end, edge[edge.length - 1]!) },
      ])
      .reduce((a, b) => (b.gap < a.gap ? b : a));
    out.push(...best.points.slice(1));
    rest.splice(best.i, 1);
  }
  return out.slice(0, -1);
}

/** A tapered round leg; its ends stay open, one is on the floor and the other inside the frame. */
function roundLeg(part: SofaPart): Shape {
  const sides = 16;
  const [r, h] = [part.size[0] / 2, part.size[1]];
  const positions: number[] = [];
  const normals: number[] = [];
  const index: number[] = [];
  const lean = (r - r * legTaper(0)) / h;
  for (let k = 0; k <= sides; k++) {
    const angle = (k / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(angle), Math.sin(angle)];
    for (const t of [0, 1]) {
      const radius = r * legTaper(t);
      positions.push(part.center[0] + c * radius, t * h, part.center[2] + s * radius);
      normals.push(...unit([c, -lean, s]));
    }
    if (k < sides) index.push(k * 2, k * 2 + 1, k * 2 + 2, k * 2 + 1, k * 2 + 3, k * 2 + 2);
  }
  return { positions, normals, index };
}

function smoothNormals({ positions, index }: Shape): Float32Array {
  const normal = new Float32Array(positions.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [abx, aby, abz] = [positions[b]! - positions[a]!, positions[b + 1]! - positions[a + 1]!, positions[b + 2]! - positions[a + 2]!];
    const [acx, acy, acz] = [positions[c]! - positions[a]!, positions[c + 1]! - positions[a + 1]!, positions[c + 2]! - positions[a + 2]!];
    const [x, y, z] = [aby * acz - abz * acy, abz * acx - abx * acz, abx * acy - aby * acx];
    for (const v of [a, b, c]) {
      normal[v]! += x;
      normal[v + 1]! += y;
      normal[v + 2]! += z;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const length = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
    normal[i]! /= length;
    normal[i + 1]! /= length;
    normal[i + 2]! /= length;
  }
  return normal;
}

/** How much of the sky a point loses to its neighbours: soft dark seams without a render pass. */
export function occlusionAt(p: Vec3, n: Vec3, blockers: SofaPart[], floor: boolean): number {
  let light = 1;
  for (const reach of [0.025, 0.08, 0.22]) {
    const [x, y, z] = [p[0] + n[0] * reach, p[1] + n[1] * reach, p[2] + n[2] * reach];
    let nearest = floor ? Math.min(y, reach) : reach;
    for (const { size, center, radius } of blockers) {
      const dx = Math.max(Math.abs(x - center[0]) - size[0] / 2 + radius, 0);
      const dy = Math.max(Math.abs(y - center[1]) - size[1] / 2 + radius, 0);
      const dz = Math.max(Math.abs(z - center[2]) - size[2] / 2 + radius, 0);
      nearest = Math.min(nearest, Math.sqrt(dx * dx + dy * dy + dz * dz) - radius);
    }
    light *= 1 - 0.42 * Math.max(0, Math.min(1, 1 - nearest / reach));
  }
  return light;
}

function finish(shape: Shape, self: SofaPart, blockout: boolean): MeshData {
  const position = new Float32Array(shape.positions);
  const normal = shape.normals ? new Float32Array(shape.normals) : smoothNormals(shape);
  const ao = new Float32Array(position.length / 3).fill(1);
  if (!blockout) {
    const others = sofaParts.filter((p) => p !== self);
    for (let i = 0; i < ao.length; i++) {
      const k = i * 3;
      ao[i] = occlusionAt([position[k]!, position[k + 1]!, position[k + 2]!], [normal[k]!, normal[k + 1]!, normal[k + 2]!], others, true);
    }
  }
  return { position, normal, ao, index: new Uint32Array(shape.index) };
}

export function mergeMeshes(meshes: MeshData[]): MeshData {
  const total = (pick: (m: MeshData) => number) => meshes.reduce((sum, m) => sum + pick(m), 0);
  const out: MeshData = {
    position: new Float32Array(total((m) => m.position.length)),
    normal: new Float32Array(total((m) => m.normal.length)),
    ao: new Float32Array(total((m) => m.ao.length)),
    index: new Uint32Array(total((m) => m.index.length)),
  };
  let vertex = 0;
  let corner = 0;
  for (const mesh of meshes) {
    out.position.set(mesh.position, vertex * 3);
    out.normal.set(mesh.normal, vertex * 3);
    out.ao.set(mesh.ao, vertex);
    for (let i = 0; i < mesh.index.length; i++) out.index[corner + i] = mesh.index[i]! + vertex;
    vertex += mesh.ao.length;
    corner += mesh.index.length;
  }
  return out;
}

export interface Bounds {
  min: Vec3;
  max: Vec3;
}

export function bounds(meshes: MeshData[]): Bounds {
  const min: Vec3 = [Infinity, Infinity, Infinity];
  const max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (const { position } of meshes) {
    for (let i = 0; i < position.length; i++) {
      const axis = i % 3;
      min[axis] = Math.min(min[axis]!, position[i]!);
      max[axis] = Math.max(max[axis]!, position[i]!);
    }
  }
  return { min, max };
}

/** Moves and scales in place. Normals are left alone, the scale is uniform or within a percent of it. */
export function transform(meshes: MeshData[], shift: Vec3, scale: Vec3) {
  for (const { position } of meshes) {
    for (let i = 0; i < position.length; i++) position[i] = (position[i]! + shift[i % 3]!) * scale[i % 3]!;
  }
}

export function proceduralModel(detail: Detail): HeroModel {
  const { blockout } = detail;
  const soft = sofaParts.filter((p) => p.kind !== "leg");
  const fabric = soft.flatMap((part) => {
    if (blockout) return [finish(flatBox(part), part, true)];
    const body = finish(softBox(part, detail), part, false);
    return part.kind === "cushion" ? [body, finish(piping(part, detail.tube), part, false)] : [body];
  });
  const legs = sofaParts.filter((p) => p.kind === "leg").map((part) => finish(blockout ? flatBox(part) : roundLeg(part), part, blockout));
  const strokes = sofaStrokes(8);
  if (blockout) {
    const edges = strokes.filter((s) => s.kind === "edge");
    soft
      .flatMap((p) => boxEdges({ ...p, radius: 0, crown: [0, 0, 0], tilt: 0 }, 2))
      .forEach((points, i) => (edges[i]!.points = points));
  }
  const model = { fabric: mergeMeshes(fabric), legs: mergeMeshes(legs), strokes, blockers: sofaParts };
  fitToSize(model);
  return model;
}

/** Swelling and lean move the outside by a few mm; the model must measure exactly what the config says. */
function fitToSize({ fabric, legs, strokes }: HeroModel) {
  const { min, max } = bounds([fabric, legs]);
  const { width, height, depth } = heroModel.sizeMm;
  const scale: Vec3 = [width / 1000 / (max[0] - min[0]), height / 1000 / (max[1] - min[1]), depth / 1000 / (max[2] - min[2])];
  const shift: Vec3 = [-(min[0] + max[0]) / 2, -min[1], -(min[2] + max[2]) / 2];
  transform([fabric, legs], shift, scale);
  for (const stroke of strokes) {
    if (stroke.kind === "guide") continue;
    stroke.points = stroke.points.map((p) => p.map((v, i) => (v + shift[i]!) * scale[i]!) as Vec3);
  }
}
