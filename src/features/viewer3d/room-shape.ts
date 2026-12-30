import type { FurnitureBuild } from "@/lib/contracts";

/**
 * The room around the furniture, mm. The furniture stands with its back to
 * z = 0 and its middle at x = 0; the viewer looks from +z.
 */
export interface RoomShape {
  left: number;
  right: number;
  height: number;
  /** Side walls end here. The wall behind the viewer is only seen in mirrors. */
  front: number;
  /** In the left wall. The sun comes in through it. */
  window: { z0: number; z1: number; sill: number; top: number };
  /** Walls on both sides of a piece that fills a niche: from the furniture outwards. */
  niche: { left: number; right: number; depth: number } | null;
}

/** Room left on each side of a niche, all in all. The engine makes the piece this much narrower. */
const NICHE_GAP = 5;

export function roomAround({ spec }: Pick<FurnitureBuild, "spec">): RoomShape {
  const half = spec.width / 2;
  // Enough floor on the left for the light to fall on, on the right the wall runs out of the picture.
  const left = -(half + 1150);
  const right = half + 3400;
  const height = Math.max(2750, spec.height + 60);
  return {
    left,
    right,
    height,
    front: 4300,
    window: { z0: 900, z1: 2700, sill: 620, top: Math.min(height - 240, 2420) },
    niche: spec.mount === "wall-to-wall" ? { left: -half - NICHE_GAP, right: half + NICHE_GAP, depth: spec.depth + 70 } : null,
  };
}

/** Pitch and yaw the visitor may turn to. */
export const TURN_LIMIT = { yaw: 0.95, up: 0.42, down: 0.015 } as const;

export interface Frame {
  min: readonly [number, number, number];
  max: readonly [number, number, number];
}

/** Everything that must stay in the picture. `pad`: mm for dimension lines and handles. */
export function frameOf({ spec }: Pick<FurnitureBuild, "spec">, pad: { x: number; top: number; bottom: number }): Frame {
  const half = spec.width / 2;
  return { min: [-half - pad.x, -pad.bottom, 0], max: [half + pad.x, spec.height + pad.top, spec.depth] };
}

/**
 * Where a camera with this opening angle must stand so that the whole frame
 * fits into the picture without the covered margins.
 */
export function fitCamera(
  frame: Frame,
  view: { yaw: number; pitch: number; fov: number; width: number; height: number; inset?: { top: number; right: number; bottom: number; left: number } },
) {
  const { yaw, pitch, fov, width, height } = view;
  const inset = view.inset ?? { top: 0, right: 0, bottom: 0, left: 0 };
  const w = Math.max(40, width - inset.left - inset.right);
  const h = Math.max(40, height - inset.top - inset.bottom);
  const tan = Math.tan((fov * Math.PI) / 360);
  const perPixel = (2 * tan) / Math.max(1, height);
  const tanH = (perPixel * w) / 2;
  const tanV = (perPixel * h) / 2;
  const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)] as const;
  const side = [Math.cos(yaw), 0, -Math.sin(yaw)] as const;
  const up = [back[1] * side[2] - back[2] * side[1], back[2] * side[0] - back[0] * side[2], back[0] * side[1] - back[1] * side[0]] as const;
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
    (i & 1 ? frame.max : frame.min)[0],
    (i & 2 ? frame.max : frame.min)[1],
    (i & 4 ? frame.max : frame.min)[2],
  ]);
  const dot = (a: readonly number[], b: readonly number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
  const target = [0, 1, 2].map((i) => (frame.min[i]! + frame.max[i]!) / 2) as [number, number, number];
  let distance = 6000;
  for (let pass = 0; pass < 6; pass++) {
    let [x0, x1, y0, y1, need] = [Infinity, -Infinity, Infinity, -Infinity, 0];
    for (const corner of corners) {
      const p = [corner[0]! - target[0], corner[1]! - target[1], corner[2]! - target[2]];
      const [x, y, z] = [dot(p, side), dot(p, up), dot(p, back)];
      need = Math.max(need, z + Math.abs(x) / tanH, z + Math.abs(y) / tanV);
      const near = distance / Math.max(1, distance - z);
      x0 = Math.min(x0, x * near);
      x1 = Math.max(x1, x * near);
      y0 = Math.min(y0, y * near);
      y1 = Math.max(y1, y * near);
    }
    distance = need;
    if (pass === 5) break;
    for (const i of [0, 1, 2] as const) target[i] += (side[i] * (x0 + x1)) / 2 + (up[i] * (y0 + y1)) / 2;
  }
  // The covered margins move the picture, not the direction of view.
  const shift = { x: ((inset.right - inset.left) / 2) * perPixel * distance, y: ((inset.top - inset.bottom) / 2) * perPixel * distance };
  for (const i of [0, 1, 2] as const) target[i] += side[i] * shift.x + up[i] * shift.y;
  const position = [0, 1, 2].map((i) => target[i]! + back[i]! * distance) as [number, number, number];
  return { position, target, distance };
}
