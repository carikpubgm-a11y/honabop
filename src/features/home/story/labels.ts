import type { FurnitureBuild, NumberedPart, PartName, Vec3 } from "@/lib/contracts";
import { numberParts } from "@/lib/engine";
import { FRAME, cameraAt, placeOf, project, type Shape } from "./camera";
import { storyBuild, storyDesign, storyPlan } from "./scenes";

/** A size beside one piece of the wardrobe. Everything but the place of the words comes from the engine. */
export interface StoryLabel {
  no: number;
  name: PartName;
  /** Finished size, mm. */
  a: number;
  b: number;
  /** Pieces with this number, and all that look the same: doors differ by a millimetre and have two numbers. */
  qty: number;
  alike: number;
  /** Middle of the words, share of the picture. */
  x: number;
  y: number;
  /** A visible spot of the piece. */
  target: { x: number; y: number };
}

/** A line with a size on the first picture, as on a drawing. Shares of the picture. */
export interface SizeLine {
  mm: number;
  from: Spot;
  to: Spot;
  /** Corners of the furniture the line speaks of. */
  corners: [Spot, Spot];
  upright: boolean;
}
type Spot = { x: number; y: number };

/** Width along the floor before the wardrobe, height in the air beside it. */
export function sizesOf(shape: Shape): SizeLine[] {
  const camera = cameraAt(storyBuild, storyPlan, shape, 0);
  const aspect = FRAME[shape].width / FRAME[shape].height;
  const { width, height } = storyDesign.spec;
  const front = Math.max(...storyBuild.parts.map((part) => part.z + part.d));
  const see = (x: number, y: number, z: number): Spot => {
    const spot = project(camera, aspect, [x, y, z]);
    return { x: spot.x, y: spot.y };
  };
  return [
    { mm: width, from: see(0, 0, front + 170), to: see(width, 0, front + 170), corners: [see(0, 0, front), see(width, 0, front)], upright: false },
    { mm: height, from: see(width + 130, 0, front), to: see(width + 130, height, front), corners: [see(width, 0, front), see(width, height, front)], upright: true },
  ];
}

export const storyParts = numberParts(storyBuild, storyDesign.selection);

/** Which pieces are named and where there is room for the words. */
const PICKS: Record<Shape, { name: PartName; near: [number, number]; at: [number, number] }[]> = {
  wide: [
    { name: "side", near: [0.365, 0.5], at: [0.255, 0.5] },
    { name: "bottom", near: [0.41, 0.83], at: [0.255, 0.83] },
    { name: "top", near: [0.585, 0.125], at: [0.7, 0.135] },
    { name: "door", near: [0.89, 0.3], at: [0.86, 0.2] },
    { name: "drawer-front", near: [0.66, 0.7], at: [0.675, 0.84] },
  ],
  tall: [
    { name: "top", near: [0.36, 0.326], at: [0.268, 0.293] },
    { name: "door", near: [0.93, 0.42], at: [0.732, 0.352] },
    { name: "plinth", near: [0.46, 0.85], at: [0.69, 0.905] },
  ],
};

export function labelsOf(shape: Shape): StoryLabel[] {
  const camera = cameraAt(storyBuild, storyPlan, shape, 1);
  const aspect = FRAME[shape].width / FRAME[shape].height;
  const solids = placed(storyBuild, shape);
  return PICKS[shape].map(({ name, near, at }) => {
    const rows = rowsOf(name);
    const ids = rows.flatMap((row) => row.partIds);
    let best = { x: 0, y: 0, id: "" };
    let gap = Infinity;
    for (const solid of solids.filter((item) => ids.includes(item.id)))
      for (const point of faceOf(solid)) {
        const seen = project(camera, aspect, point);
        const distance = Math.hypot(seen.x - near[0], seen.y - near[1]);
        if (distance >= gap || firstHit(solids, camera.at, point) !== solid.id) continue;
        gap = distance;
        best = { x: seen.x, y: seen.y, id: solid.id };
      }
    if (gap === Infinity) throw new Error(`no visible spot on ${name} (${shape})`);
    const row = rows.find(({ partIds }) => partIds.includes(best.id))!;
    return { no: row.no, name, a: row.a, b: row.b, qty: row.qty, alike: rows.reduce((sum, { qty }) => sum + qty, 0), x: at[0], y: at[1], target: { x: best.x, y: best.y } };
  });
}

/** The first row of this name and those that look the same: doors differ by a millimetre. */
export function rowsOf(name: PartName): NumberedPart[] {
  const rows = storyParts.filter((part) => part.name === name);
  return rows.filter((row) => row.a === rows[0]!.a && Math.abs(row.b - rows[0]!.b) <= 1);
}

interface Solid {
  id: string;
  min: Vec3;
  max: Vec3;
}

/** The boards where they hang in the air when all is apart. */
export const placed = (build: FurnitureBuild, shape: Shape): Solid[] =>
  build.parts.map((part) => {
    const [x, y, z] = placeOf(storyPlan, part.id, shape, 1);
    const min: Vec3 = [part.x + x, part.y + y, part.z + z];
    return { id: part.id, min, max: [min[0] + part.w, min[1] + part.h, min[2] + part.d] };
  });

/** A net of points on both broad sides of a board, away from its edges. */
function faceOf({ min, max }: Solid): Vec3[] {
  const steps = [0.08, 0.15, 0.3, 0.5, 0.7, 0.85, 0.92];
  const points: Vec3[] = [];
  const thick = [0, 1, 2].reduce((a, b) => (max[b]! - min[b]! < max[a]! - min[a]! ? b : a));
  for (const axis of [thick])
    for (const end of [min[axis]!, max[axis]!])
      for (const u of steps)
        for (const v of steps) {
          const point = [0, 1, 2].map((i) => (i === axis ? end : min[i]! + (max[i]! - min[i]!) * (i === (axis + 1) % 3 ? u : v)));
          points.push(point as unknown as Vec3);
        }
  return points;
}

/** The board that the eye meets first on its way to `point`. */
export function firstHit(solids: Solid[], eye: Vec3, point: Vec3): string | null {
  let first: string | null = null;
  // The point itself lies on a face: anything within a hair of it counts as reached.
  let nearest = 1 + 1e-6;
  for (const { id, min, max } of solids) {
    let [enter, leave] = [0, Infinity];
    for (const i of [0, 1, 2] as const) {
      const way = point[i] - eye[i];
      if (Math.abs(way) < 1e-9) {
        if (eye[i] < min[i] || eye[i] > max[i]) enter = Infinity;
        continue;
      }
      const [a, b] = [(min[i] - eye[i]) / way, (max[i] - eye[i]) / way];
      enter = Math.max(enter, Math.min(a, b));
      leave = Math.min(leave, Math.max(a, b));
    }
    if (enter <= leave && enter < nearest) {
      nearest = enter;
      first = id;
    }
  }
  return first;
}
