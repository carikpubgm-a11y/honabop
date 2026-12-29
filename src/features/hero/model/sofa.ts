import { heroModel } from "./hero-model.config";

/**
 * The procedural sofa as plain numbers, in metres, origin on the floor under
 * its centre. No three.js here: the server also uses it to draw the first
 * sketch as SVG.
 */
export type Vec3 = [number, number, number];

export interface SofaPart {
  /** "leg" is a tapered round leg, the others are rounded boxes. */
  kind: "frame" | "cushion" | "leg";
  center: Vec3;
  /** Outer size, bulge included. */
  size: Vec3;
  radius: number;
  /** How far each pair of faces swells in the middle. */
  crown: Vec3;
  /** Lean around the x axis, radians. */
  tilt: number;
  /** The seat cushions cover the top edge: leave it out of the outline. */
  covered?: true;
}

export type StrokeKind = "contour" | "edge" | "guide";

export interface Stroke {
  points: Vec3[];
  kind: StrokeKind;
  /** When it is drawn, 0 to 1 within its own kind. */
  from: number;
  to: number;
  weight: number;
}

const { width: W, height: H, depth: D } = {
  width: heroModel.sizeMm.width / 1000,
  height: heroModel.sizeMm.height / 1000,
  depth: heroModel.sizeMm.depth / 1000,
};

const ARM = 0.17;
const LEG = 0.125;
const BASE_TOP = 0.255;
const SEAT_TOP = 0.455;
const BACK = 0.17;
const seatWidth = (W - 2 * ARM) / 3;

const box = (kind: SofaPart["kind"], from: Vec3, to: Vec3, radius: number, crown: Vec3 = [0, 0, 0], tilt = 0): SofaPart => ({
  kind,
  center: [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2],
  size: [to[0] - from[0], to[1] - from[1], to[2] - from[2]],
  radius,
  crown,
  tilt,
});

const front = D / 2;
const back = -D / 2;

const leg = (x: number, z: number): SofaPart => box("leg", [x - 0.024, 0, z - 0.024], [x + 0.024, LEG + 0.02, z + 0.024], 0);

const seat = (i: number) => {
  const left = -W / 2 + ARM + i * seatWidth;
  return box("cushion", [left + 0.003, BASE_TOP - 0.012, back + BACK], [left + seatWidth - 0.003, SEAT_TOP, front], 0.052, [0.004, 0.016, 0.014]);
};

const backCushion = (i: number) => {
  const left = -W / 2 + ARM + i * seatWidth;
  return box(
    "cushion",
    [left + 0.006, SEAT_TOP - 0.02, back + BACK - 0.02],
    [left + seatWidth - 0.006, H, back + BACK + 0.175],
    0.068,
    [0.006, 0.014, 0.03],
    -0.17,
  );
};

/** Left to right: this is also the order in which the pencil draws them. */
export const sofaParts: SofaPart[] = [
  box("frame", [-W / 2, LEG, back + 0.01], [-W / 2 + ARM, 0.6, front - 0.02], 0.048, [0.004, 0.006, 0.006]),
  leg(-W / 2 + 0.11, front - 0.12),
  leg(-W / 2 + 0.11, back + 0.11),
  { ...box("frame", [-W / 2 + ARM, LEG, back + 0.02], [W / 2 - ARM, BASE_TOP, front - 0.03], 0.02), covered: true },
  seat(0),
  backCushion(0),
  seat(1),
  backCushion(1),
  box("frame", [-W / 2 + ARM - 0.02, LEG, back], [W / 2 - ARM + 0.02, 0.735, back + BACK], 0.045, [0, 0.006, 0]),
  seat(2),
  backCushion(2),
  box("frame", [W / 2 - ARM, LEG, back + 0.01], [W / 2, 0.6, front - 0.02], 0.048, [0.004, 0.006, 0.006]),
  leg(W / 2 - 0.11, front - 0.12),
  leg(W / 2 - 0.11, back + 0.11),
];

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

/** Cube half size before the faces swell. */
export const coreHalf = (part: SofaPart): Vec3 => [
  part.size[0] / 2 - part.crown[0],
  part.size[1] / 2 - part.crown[1],
  part.size[2] / 2 - part.crown[2],
];

/** Maps a point on the surface of the sharp box onto the soft, rounded one. */
export function softSurface(part: SofaPart, cube: Vec3): Vec3 {
  const half = coreHalf(part);
  const r = Math.max(1e-5, part.radius);
  const inner = cube.map((v, axis) => clamp(v, half[axis]! - r)) as Vec3;
  const dir: Vec3 = [cube[0] - inner[0], cube[1] - inner[1], cube[2] - inner[2]];
  const length = Math.hypot(...dir) || 1;
  const n = dir.map((v) => v / length) as Vec3;
  const p = inner.map((v, axis) => v + r * n[axis]!) as Vec3;
  const swell = (axis: number) => 1 - Math.min(1, (p[axis]! / half[axis]!) ** 2);
  const s: Vec3 = [swell(0), swell(1), swell(2)];
  const soft: Vec3 = [
    p[0] + part.crown[0] * n[0] * s[1] * s[2],
    p[1] + part.crown[1] * n[1] * s[0] * s[2],
    p[2] + part.crown[2] * n[2] * s[0] * s[1],
  ];
  const cos = Math.cos(part.tilt);
  const sin = Math.sin(part.tilt);
  return [
    part.center[0] + soft[0],
    part.center[1] + soft[1] * cos - soft[2] * sin,
    part.center[2] + soft[1] * sin + soft[2] * cos,
  ];
}

const LEG_FOOT = 0.62;
/** Leg radius at height t (0 floor, 1 top) relative to its half width. */
export const legTaper = (t: number) => LEG_FOOT + (1 - LEG_FOOT) * t;

const samples = (from: number, to: number, count: number) =>
  Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);

/**
 * Positions along one axis of the cube, denser where the corner is rounded.
 * `inner` must be even so that 0 is always one of them.
 */
export function axisStops(half: number, radius: number, inner: number, corner: number): number[] {
  const flat = half - radius;
  const bend = radius > 0 ? samples(0, Math.PI / 4, corner).slice(1).map((a) => flat + radius * Math.tan(a)) : [];
  return [...bend.map((v) => -v).reverse(), ...samples(-flat, flat, inner), ...bend];
}

/** What a draughtsman would draw from the front: the outline of the part. */
function frontContour(part: SofaPart, detail: number): Vec3[] {
  const [hx, hy, hz] = part.size.map((v) => v / 2) as Vec3;
  if (part.kind === "leg") {
    const [x, y, z] = part.center;
    return [
      [x - hx, y + hy, z + hz],
      [x - hx * LEG_FOOT, y - hy, z + hz],
      [x + hx * LEG_FOOT, y - hy, z + hz],
      [x + hx, y + hy, z + hz],
    ];
  }
  const [cx, cy] = coreHalf(part);
  const xs = axisStops(cx, part.radius, detail, 4);
  const ys = axisStops(cy, part.radius, detail, 4);
  const right = xs.filter((x) => x >= -1e-9);
  const left = xs.filter((x) => x <= 1e-9);
  // Clockwise from the middle of the top, so the ends do not meet on a corner.
  const sides: Vec3[] = [
    ...ys.toReversed().slice(1).map((y): Vec3 => [cx, y, 0]),
    ...xs.toReversed().slice(1).map((x): Vec3 => [x, -cy, 0]),
    ...ys.slice(1).map((y): Vec3 => [-cx, y, 0]),
  ];
  const loop: Vec3[] = part.covered
    ? sides
    : [...right.map((x): Vec3 => [x, cy, 0]), ...sides, ...left.slice(1).map((x): Vec3 => [x, cy, 0])];
  const z = part.center[2] + hz;
  return loop.map((c) => {
    const p = softSurface(part, c);
    return [p[0], p[1], z];
  });
}

/** The twelve edges of a box, running along the middle of the rounding. */
export function boxEdges(part: SofaPart, detail: number): Vec3[][] {
  const h = coreHalf(part);
  const edges: Vec3[][] = [];
  for (let axis = 0; axis < 3; axis++) {
    const [b, c] = [(axis + 1) % 3, (axis + 2) % 3] as [number, number];
    for (const [sb, sc] of [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const) {
      edges.push(
        axisStops(h[axis]!, part.radius, detail, 4).map((v) => {
          const cube: Vec3 = [0, 0, 0];
          cube[axis] = v;
          cube[b] = sb * h[b]!;
          cube[c] = sc * h[c]!;
          return softSurface(part, cube);
        }),
      );
    }
  }
  return edges;
}

export const polylineLength = (points: Vec3[]) =>
  points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - points[i]![0], p[1] - points[i]![1], p[2] - points[i]![2]), 0);

/** Gives every stroke its slot in the drawing order; neighbours overlap a little. */
export function schedule(strokes: Omit<Stroke, "from" | "to">[], overlap = 0.5): Stroke[] {
  const lengths = strokes.map((s) => Math.sqrt(polylineLength(s.points)) + 0.15);
  let cursor = 0;
  const raw = strokes.map((stroke, i) => {
    const from = cursor;
    cursor += lengths[i]! * (1 - overlap);
    return { ...stroke, from, to: from + lengths[i]! };
  });
  const end = Math.max(...raw.map((s) => s.to));
  return raw.map((s) => ({ ...s, from: s.from / end, to: s.to / end }));
}

const guide = (a: Vec3, b: Vec3, weight = 0.3): Omit<Stroke, "from" | "to"> => ({
  points: samples(0, 1, 24).map((t): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]),
  kind: "guide",
  weight,
});

/** Faint construction lines, on the sheet from the very start. */
export const guideStrokes: Stroke[] = schedule([
  guide([-W / 2 - 0.2, 0.006, front], [W / 2 + 0.2, 0.006, front], 0.75),
  guide([-W / 2 - 0.09, H, front], [W / 2 + 0.09, H, front]),
  guide([-W / 2, 0, front], [-W / 2, H + 0.08, front]),
  guide([W / 2, 0, front], [W / 2, H + 0.08, front]),
  guide([-W / 2 - 0.09, SEAT_TOP, front], [W / 2 + 0.09, SEAT_TOP, front], 0.22),
  guide([-seatWidth / 2, 0, front], [-seatWidth / 2, H + 0.08, front], 0.22),
  guide([seatWidth / 2, 0, front], [seatWidth / 2, H + 0.08, front], 0.22),
]);

export function sofaStrokes(detail: number): Stroke[] {
  const contour = schedule(
    sofaParts
      .filter((p) => p.kind !== "leg" || p.center[2] > 0)
      .map((part) => ({ points: frontContour(part, detail), kind: "contour" as const, weight: 1 })),
  );
  const edge = schedule(
    sofaParts
      .filter((p) => p.kind !== "leg")
      .flatMap((part) => boxEdges(part, detail).map((points) => ({ points, kind: "edge" as const, weight: 1 }))),
    0.9,
  );
  // A second, lighter pass of the pencil over every outline.
  const again = contour.map((stroke) => ({ ...stroke, weight: 0.4 }));
  return [...guideStrokes, ...contour, ...again, ...edge];
}

/** Contours back to front, for painting the sketch without a depth buffer. */
export function frontSketch(drawn: number): { outline: Vec3[]; stroke: Vec3[] }[] {
  const parts = sofaParts.filter((p) => p.kind !== "leg" || p.center[2] > 0);
  const strokes = sofaStrokes(4).filter((s) => s.kind === "contour");
  return parts
    .map((part, i) => {
      const { points, from, to } = strokes[i]!;
      const share = Math.max(0, Math.min(1, (drawn - from) / (to - from)));
      return { z: part.center[2] + part.size[2] / 2, outline: points, stroke: points.slice(0, Math.round(share * points.length)) };
    })
    .sort((a, b) => a.z - b.z);
}
