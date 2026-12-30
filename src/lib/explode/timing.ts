import { offsetAt, type Part } from "@/lib/contracts";
import type { Move } from "./parts";

type Solid = Pick<Part, "x" | "y" | "z" | "w" | "h" | "d">;
/** Touching faces are not a collision. */
const EPS = 0.01;

/** True when two boxes share space, each shifted by its own offset. */
export function overlap(a: Solid, da: readonly number[], b: Solid, db: readonly number[]): boolean {
  return (
    a.x + da[0]! < b.x + db[0]! + b.w - EPS &&
    b.x + db[0]! < a.x + da[0]! + a.w - EPS &&
    a.y + da[1]! < b.y + db[1]! + b.h - EPS &&
    b.y + db[1]! < a.y + da[1]! + a.h - EPS &&
    a.z + da[2]! < b.z + db[2]! + b.d - EPS &&
    b.z + db[2]! < a.z + da[2]! + a.d - EPS
  );
}

const STEPS = 50;
const AXES = [
  ["x", "w"],
  ["y", "h"],
  ["z", "d"],
] as const;

/**
 * Moving in the same window two parts travel in proportion, so a gap that is
 * open along one axis at both ends is open all the way. No need to sample.
 */
function alwaysApart(a: Part, ma: Move, b: Part, mb: Move): boolean {
  if (ma.from !== mb.from || ma.to !== mb.to) return false;
  return AXES.some(([at, size], i) => {
    const shift = mb.offset[i]! - ma.offset[i]!;
    const after = b[at] - a[at] - a[size];
    const before = a[at] - b[at] - b[size];
    return (after >= -EPS && after + shift >= -EPS) || (before >= -EPS && before - shift >= -EPS);
  });
}

/** Pairs of parts that run into each other, with the first slider value at which they do. */
export function clashes(parts: Part[], moves: ReadonlyMap<string, Move>): { a: string; b: string; t: number }[] {
  const at = Array.from({ length: STEPS + 1 }, (_, step) => parts.map((p) => offsetAt(moves.get(p.id)!, step / STEPS)));
  const found: { a: string; b: string; t: number }[] = [];
  for (let i = 0; i < parts.length; i++)
    for (let j = i + 1; j < parts.length; j++) {
      const [a, b] = [parts[i]!, parts[j]!];
      if (alwaysApart(a, moves.get(a.id)!, b, moves.get(b.id)!)) continue;
      const step = at.findIndex((offsets) => overlap(a, offsets[i]!, b, offsets[j]!));
      if (step >= 0) found.push({ a: a.id, b: b.id, t: step / STEPS });
    }
  return found;
}

/**
 * Two parts that would touch on the way get the same window: moving together
 * they keep the order they have at both ends. Pulled further out only if they
 * overlap at the end itself.
 */
export function settle(parts: Part[], moves: Map<string, Move>): void {
  for (let round = 0; round < 24; round++) {
    const list = clashes(parts, moves);
    if (list.length === 0) return;
    for (const { a, b } of list) {
      const [ma, mb] = [moves.get(a)!, moves.get(b)!];
      if (ma.from !== mb.from || ma.to !== mb.to) {
        ma.from = mb.from = Math.min(ma.from, mb.from);
        ma.to = mb.to = Math.max(ma.to, mb.to);
        continue;
      }
      // Same window and still in the way: the one that travels further goes further.
      const far = Math.hypot(...ma.offset) >= Math.hypot(...mb.offset) ? ma : mb;
      const main = [0, 1, 2].reduce((best, i) => (Math.abs(far.offset[i]!) > Math.abs(far.offset[best]!) ? i : best), 0);
      far.offset[main] = Math.round(far.offset[main]! * 1.25 + Math.sign(far.offset[main]! || 1) * 60);
    }
  }
}
