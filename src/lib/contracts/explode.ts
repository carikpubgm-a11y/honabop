import type { HardwareType, Vec3 } from "./hardware";
import type { FurnitureBuild } from "./wardrobe";

/**
 * How the furniture comes apart. Made by `explode()` in `@/lib/explode`, used
 * by the browser 3D, the Blender scenes and the printed drawing alike.
 */
export interface ExplodeMove {
  /** Part id or hardware place id. */
  id: string;
  /** Way travelled at 100%, mm, along the assembly axis of the piece. */
  offset: Vec3;
  /** Share of the slider, 0..1, during which it moves. Outer pieces leave first. */
  from: number;
  to: number;
}

export interface AssemblyStep {
  /** 1-based. */
  no: number;
  /** Plain Uzbek instruction, one sentence. */
  title: string;
  /** Carcass or drawer assembled on its own. */
  unit?: string;
  partIds: string[];
  hardware: { key: string; type: HardwareType; size: string; qty: number; placeIds: string[] }[];
}

export interface ExplodePlan {
  /** One entry for every part and every hardware place. */
  moves: Record<string, ExplodeMove>;
  /** Every part and place is in exactly one step. Played backwards it is the way apart. */
  steps: AssemblyStep[];
  /** Box around everything at 100%, for the camera. */
  bounds: { min: Vec3; max: Vec3 };
}

export type Explode = (build: FurnitureBuild) => ExplodePlan;

/** Position of a piece for slider value `t`. Smooth at both ends and the same forwards and backwards. */
export function offsetAt({ offset, from, to }: Pick<ExplodeMove, "offset" | "from" | "to">, t: number): Vec3 {
  const k = Math.min(1, Math.max(0, (t - from) / Math.max(1e-6, to - from)));
  const s = k * k * (3 - 2 * k);
  return [offset[0] * s, offset[1] * s, offset[2] * s];
}
