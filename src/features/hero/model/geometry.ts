import { Box3, BoxGeometry, BufferGeometry, CatmullRomCurve3, CylinderGeometry, Float32BufferAttribute, TubeGeometry, Vector3 } from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { heroModel } from "./hero-model.config";
import type { HeroModel } from "./load-model";
import { axisStops, boxEdges, coreHalf, legTaper, sofaParts, sofaStrokes, softSurface, type SofaPart, type Vec3 } from "./sofa";

export interface Detail {
  /** Sharp boxes without rounding, for judging rhythm and camera only. */
  blockout: boolean;
  inner: number;
  corner: number;
  tube: number;
}

/** A rounded, swollen box with shared vertices, so its normals are smooth all around. */
function softBox(part: SofaPart, { inner, corner }: Detail): BufferGeometry {
  const half = coreHalf(part);
  const stops = half.map((h) => axisStops(h, part.radius, inner, corner));
  const positions: number[] = [];
  const index: number[] = [];
  const known = new Map<string, number>();
  const vertex = (cube: Vec3) => {
    const key = cube.map((v) => Math.round(v * 1e5)).join();
    let id = known.get(key);
    if (id === undefined) {
      id = positions.length / 3;
      known.set(key, id);
      positions.push(...softSurface(part, cube));
    }
    return id;
  };
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;
    const us = stops[u]!;
    const vs = stops[v]!;
    for (const side of [1, -1]) {
      const at = (i: number, j: number) => {
        const cube: Vec3 = [0, 0, 0];
        cube[axis] = side * half[axis]!;
        cube[u] = us[i]!;
        cube[v] = vs[j]!;
        return vertex(cube);
      };
      for (let i = 0; i < us.length - 1; i++) {
        for (let j = 0; j < vs.length - 1; j++) {
          const [a, b, c, d] = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
          if (side > 0) index.push(a, b, c, a, c, d);
          else index.push(a, c, b, a, d, c);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** Sewn piping along the two loops of a cushion that face the viewer. */
function piping(part: SofaPart, tube: number): BufferGeometry[] {
  // boxEdges: 0-3 run along x, 4-7 along y, 8-11 along z; signs go (+,+) (+,-) (-,-) (-,+).
  const edges = boxEdges(part, 8);
  const isSeat = part.size[1] < part.size[2];
  const loops = isSeat
    ? [[edges[0]!, edges[8]!.toReversed(), edges[3]!.toReversed(), edges[11]!]]
    : [[edges[0]!, edges[4]!.toReversed(), edges[1]!.toReversed(), edges[5]!]];
  return loops.map((loop) => {
    const points = chain(loop).map((p) => new Vector3(...p));
    const curve = new CatmullRomCurve3(points, true, "centripetal");
    const geometry = new TubeGeometry(curve, points.length * 2, 0.0052, tube, true);
    geometry.deleteAttribute("uv");
    return geometry;
  });
}

/** Joins edges end to end, turning each one around when needed. */
function chain(edges: Vec3[][]): Vec3[] {
  const distance = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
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

function legGeometry(part: SofaPart, blockout: boolean): BufferGeometry {
  const r = part.size[0] / 2;
  const geometry = blockout
    ? new BoxGeometry(...part.size)
    : new CylinderGeometry(r, r * legTaper(0), part.size[1], 20, 1);
  geometry.deleteAttribute("uv");
  return geometry.translate(...part.center);
}

function flatBox(part: SofaPart): BufferGeometry {
  const geometry = new BoxGeometry(...part.size);
  geometry.deleteAttribute("uv");
  return geometry.translate(...part.center);
}

/** How much of the sky each vertex loses to its neighbours: soft dark seams without a render pass. */
export function occlusionAt(p: Vec3, n: Vec3, blockers: SofaPart[], floor: boolean): number {
  let light = 1;
  for (const reach of [0.025, 0.08, 0.22]) {
    const q: Vec3 = [p[0] + n[0] * reach, p[1] + n[1] * reach, p[2] + n[2] * reach];
    let nearest = floor ? q[1] : reach;
    for (const part of blockers) {
      const h = part.size;
      const dx = Math.max(Math.abs(q[0] - part.center[0]) - h[0] / 2 + part.radius, 0);
      const dy = Math.max(Math.abs(q[1] - part.center[1]) - h[1] / 2 + part.radius, 0);
      const dz = Math.max(Math.abs(q[2] - part.center[2]) - h[2] / 2 + part.radius, 0);
      nearest = Math.min(nearest, Math.hypot(dx, dy, dz) - part.radius);
    }
    light *= 1 - 0.42 * Math.max(0, Math.min(1, 1 - nearest / reach));
  }
  return light;
}

function withOcclusion(geometry: BufferGeometry, self: SofaPart, blockout: boolean): BufferGeometry {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const others = sofaParts.filter((p) => p !== self);
  const ao = new Float32Array(position.count).fill(1);
  if (!blockout) {
    for (let i = 0; i < position.count; i++) {
      ao[i] = occlusionAt(
        [position.getX(i), position.getY(i), position.getZ(i)],
        [normal.getX(i), normal.getY(i), normal.getZ(i)],
        others,
        true,
      );
    }
  }
  geometry.setAttribute("aAo", new Float32BufferAttribute(ao, 1));
  return geometry;
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const result = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return result;
}

export function proceduralModel(detail: Detail): HeroModel {
  const soft = sofaParts.filter((p) => p.kind !== "leg");
  const legs = sofaParts.filter((p) => p.kind === "leg");
  const fabric = soft.flatMap((part) => {
    if (detail.blockout) return [withOcclusion(flatBox(part), part, true)];
    const body = withOcclusion(softBox(part, detail), part, false);
    if (part.kind !== "cushion") return [body];
    return [body, ...piping(part, detail.tube).map((g) => withOcclusion(g, part, false))];
  });
  const strokes = sofaStrokes(8);
  if (detail.blockout) {
    const sharp = sofaParts.filter((p) => p.kind !== "leg").map((p) => ({ ...p, radius: 0, crown: [0, 0, 0] as Vec3, tilt: 0 }));
    const edges = strokes.filter((s) => s.kind === "edge");
    sharp.flatMap((p) => boxEdges(p, 2)).forEach((points, i) => (edges[i]!.points = points));
  }
  const model = {
    fabric: merged(fabric),
    legs: merged(legs.map((part) => withOcclusion(legGeometry(part, detail.blockout), part, detail.blockout))),
    strokes,
    blockers: sofaParts,
  };
  fitToSize(model);
  return model;
}

export function bounds(geometries: BufferGeometry[]): Box3 {
  const box = new Box3();
  for (const geometry of geometries) {
    geometry.computeBoundingBox();
    box.union(geometry.boundingBox!);
  }
  return box;
}

/** Swelling and lean move the outside by a few mm; the model must measure exactly what the config says. */
function fitToSize({ fabric, legs, strokes }: HeroModel) {
  const { min, max } = bounds([fabric, legs]);
  const { width, height, depth } = heroModel.sizeMm;
  const scale: Vec3 = [width / 1000 / (max.x - min.x), height / 1000 / (max.y - min.y), depth / 1000 / (max.z - min.z)];
  const shift: Vec3 = [-(min.x + max.x) / 2, -min.y, -(min.z + max.z) / 2];
  for (const geometry of [fabric, legs]) geometry.translate(...shift).scale(...scale);
  for (const stroke of strokes) {
    if (stroke.kind === "guide") continue;
    stroke.points = stroke.points.map((p) => p.map((v, i) => (v + shift[i]!) * scale[i]!) as Vec3);
  }
}
