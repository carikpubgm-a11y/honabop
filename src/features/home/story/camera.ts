import { offsetAt, type ExplodePlan, type FurnitureBuild, type Vec3 } from "@/lib/contracts";
import type { Camera } from "@/lib/scene";

/** Which of the two picture shapes: a wide screen or a phone held upright. */
export type Shape = "wide" | "tall";

export const FRAME = {
  wide: { width: 1600, height: 900 },
  tall: { width: 900, height: 1800 },
} as const satisfies Record<Shape, { width: number; height: number }>;

interface Pose {
  /** Degrees around the furniture, negative: seen from its left. */
  yaw: number;
  /** Degrees from which the lens looks down on the middle of it. */
  rise: number;
  lens: number;
  /** Part of the picture the furniture fills, shares from the top left corner. */
  window: { x0: number; x1: number; y0: number; y1: number };
}

/** Standing in the room, and in pieces. Everything between is mixed from these two. */
const POSES: Record<Shape, { room: Pose; apart: Pose }> = {
  wide: {
    room: { yaw: -27, rise: 1.5, lens: 34, window: { x0: 0.47, x1: 0.94, y0: 0.1, y1: 0.86 } },
    apart: { yaw: -52, rise: 17, lens: 58, window: { x0: 0.3, x1: 0.96, y0: 0.115, y1: 0.955 } },
  },
  tall: {
    room: { yaw: -22, rise: 1.5, lens: 38, window: { x0: 0.12, x1: 0.88, y0: 0.455, y1: 0.85 } },
    apart: { yaw: -58, rise: 22, lens: 60, window: { x0: 0.085, x1: 0.94, y0: 0.31, y1: 0.95 } },
  },
};

/** Shares of the way the boards fly: a phone has height to give and no width. */
export const SPREAD: Record<Shape, Vec3> = { wide: [1, 1, 0.66], tall: [0.85, 2, 0.42] };

/** Share of the way in which the camera has turned: on a phone early, or the doors would hide the shelves for long. */
const TURNED: Record<Shape, number> = { wide: 1, tall: 0.55 };

const SENSOR = 36;
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const radians = (degrees: number) => (degrees * Math.PI) / 180;
export const smooth = (k: number) => k * k * (3 - 2 * k);

/**
 * The camera for `s` between the room (0) and the furniture in pieces (1). It
 * stays level all the way, so uprights are upright in every frame and the
 * furniture never jumps.
 */
export function cameraAt(build: FurnitureBuild, plan: ExplodePlan, shape: Shape, s: number): Camera {
  const k = smooth(s);
  const { room, apart } = POSES[shape];
  const pose: Pose = {
    yaw: lerp(room.yaw, apart.yaw, smooth(Math.min(1, s / TURNED[shape]))),
    rise: lerp(room.rise, apart.rise, k),
    lens: lerp(room.lens, apart.lens, k),
    window: {
      x0: lerp(room.window.x0, apart.window.x0, k),
      x1: lerp(room.window.x1, apart.window.x1, k),
      y0: lerp(room.window.y0, apart.window.y0, k),
      y1: lerp(room.window.y1, apart.window.y1, k),
    },
  };
  const points = build.parts.flatMap((part) => {
    const [x, y, z] = placeOf(plan, part.id, shape, s);
    return corners(part.x + x, part.y + y, part.z + z, part.w, part.h, part.d);
  });
  return aim(points, pose, FRAME[shape].width / FRAME[shape].height);
}

const corners = (x: number, y: number, z: number, w: number, h: number, d: number): Vec3[] =>
  [0, 1].flatMap((i) => [0, 1].flatMap((j) => [0, 1].map((l): Vec3 => [x + i * w, y + j * h, z + l * d])));

/** Finds the place from which `points` fill the window of the picture. */
function aim(points: Vec3[], { yaw, rise, lens, window }: Pose, aspect: number): Camera {
  const [s, c] = [Math.sin(radians(yaw)), Math.cos(radians(yaw))];
  // Local axes: to the right in the picture, up, and towards the camera.
  const local = points.map(([x, y, z]): Vec3 => [x * c - z * s, y, x * s + z * c]);
  const middleY = (Math.min(...local.map((p) => p[1])) + Math.max(...local.map((p) => p[1]))) / 2;
  const middleZ = (Math.min(...local.map((p) => p[2])) + Math.max(...local.map((p) => p[2]))) / 2;
  const half = SENSOR / 2 / lens;
  const [wide, high] = [2 * half, (2 * half) / aspect];
  let distance = 8000;
  let across = 0;
  let shift = 0;
  let eye = 0;
  for (let round = 0; round < 200; round++) {
    eye = middleY + distance * Math.tan(radians(rise));
    const seen = local.map(([x, y, z]) => {
      const depth = distance + middleZ - z;
      return [(x - across) / depth / wide + 0.5, 0.5 - ((y - eye) / depth - shift) / high] as const;
    });
    const [x0, x1] = [Math.min(...seen.map((p) => p[0])), Math.max(...seen.map((p) => p[0]))];
    const [y0, y1] = [Math.min(...seen.map((p) => p[1])), Math.max(...seen.map((p) => p[1]))];
    const fit = Math.max((x1 - x0) / (window.x1 - window.x0), (y1 - y0) / (window.y1 - window.y0));
    across += ((x0 + x1) / 2 - (window.x0 + window.x1) / 2) * wide * distance;
    // Standing on the lower edge of its window, the furniture keeps the floor where it is.
    shift -= (y1 - window.y1) * high;
    distance *= 1 + (fit - 1) * 0.6;
  }
  const world = (x: number, y: number, z: number): Vec3 => [x * c + z * s, y, -x * s + z * c];
  const back = distance + middleZ;
  // A hundredth of a millimetre: whole ones would make a moving picture tremble.
  const exact = (v: Vec3): Vec3 => [v[0], v[1], v[2]].map((n) => Math.round(n * 100) / 100) as unknown as Vec3;
  return { at: exact(world(across, eye, back)), to: exact(world(across, eye + shift * distance, middleZ)), level: true, lens, aperture: 0, focus: Math.round(distance) };
}

/** Where a point of the room lands in the picture, shares from the top left corner. */
export function project(camera: Camera, aspect: number, [x, y, z]: Vec3): { x: number; y: number; depth: number } {
  const [ax, ay, az] = camera.at;
  const [dx, dz] = [camera.to[0] - ax, camera.to[2] - az];
  const flat = Math.hypot(dx, dz);
  const [fx, fz] = [dx / flat, dz / flat];
  const depth = (x - ax) * fx + (z - az) * fz;
  const right = -(x - ax) * fz + (z - az) * fx;
  const wide = SENSOR / camera.lens;
  const shift = (camera.to[1] - ay) / flat;
  return { x: 0.5 + right / depth / wide, y: 0.5 - (((y - ay) / depth - shift) / wide) * aspect, depth };
}

/** How far a board or a screw is from its place when the furniture is `s` apart. */
export function placeOf(plan: ExplodePlan, id: string, shape: Shape, s: number): Vec3 {
  const [x, y, z] = offsetAt(plan.moves[id]!, s);
  const spread = SPREAD[shape];
  return [x * spread[0], y * spread[1], z * spread[2]];
}
