import { SIDE_CLEARANCE_MM, WALL_FIT_GAP_MM, type FurnitureSpec, type Issue, type RoomInput } from "@/lib/contracts";
import { checkFit } from "@/lib/engine";
import { oddOneOut, readMeasure, type Reading } from "@/features/configurator/logic/measure";
import { readingsKey } from "@/features/configurator/logic/plan";
import type { Draft } from "@/features/configurator/logic/draft";
import { limitsOf } from "./bays";
import { place, type Axis } from "./edit";

export interface Place {
  readings: { widths: Reading[]; heights: Reading[]; depth: Reading; ceiling: Reading };
  odd: { widths: number | null; heights: number | null };
  /** Set once every size is typed, readable and not in doubt. */
  room: RoomInput | null;
  errors: Issue[];
  warnings: Issue[];
  /** The nearest change that makes the furniture fit, null when none does or none is needed. */
  fixed: FurnitureSpec | null;
  /** The same furniture as wide as the place, when much of it would stay empty. */
  filled: FurnitureSpec | null;
}

/** Emptier than this at the sides is worth asking about. */
const EMPTY_MM = 100;
const AXES: Axis[] = ["height", "width", "depth"];

const okMm = (readings: Reading[]) => readings.flatMap((r) => (r.state === "ok" ? [r.mm] : []));

export function checkPlace(draft: Pick<Draft, "widths" | "heights" | "depth" | "ceiling" | "kept">, spec: FurnitureSpec): Place {
  const readings = {
    widths: draft.widths.map((v) => readMeasure(v, "width")),
    heights: draft.heights.map((v) => readMeasure(v, "height")),
    depth: readMeasure(draft.depth, "depth"),
    ceiling: readMeasure(draft.ceiling, "ceiling"),
  };
  const odd = {
    widths: draft.kept.widths === readingsKey(readings.widths) ? null : oddOneOut(readings.widths),
    heights: draft.kept.heights === readingsKey(readings.heights) ? null : oddOneOut(readings.heights),
  };
  const [widths, heights, rest] = [okMm(readings.widths), okMm(readings.heights), okMm([readings.depth, readings.ceiling])];
  const nothing: Place = { readings, odd, room: null, errors: [], warnings: [], fixed: null, filled: null };
  if (widths.length < 3 || heights.length < 3 || rest.length < 2 || odd.widths !== null || odd.heights !== null) return nothing;
  const room: RoomInput = {
    widths: widths as [number, number, number],
    heights: heights as [number, number, number],
    depth: rest[0]!,
    ceiling: rest[1]!,
    mount: spec.mount,
    // Only a wardrobe is planned from the room; the engine checks the outside of the others.
    sections: "sections" in spec ? spec.sections.slice(0, 6) : ["shelves"],
    doors: "doors" in spec ? spec.doors : true,
  };
  const { errors, warnings } = checkFit(room, spec);
  if (errors.length > 0 || warnings.some(tight)) {
    let fixed: FurnitureSpec | null = spec;
    for (const axis of AXES) fixed = fixed && shrink(room, fixed, axis);
    return { ...nothing, room, errors, warnings, fixed: fixed !== spec && fixed && fits(room, fixed) ? fixed : null };
  }
  const widest = Math.min(limitsOf(spec).width.max, Math.min(...room.widths) - (spec.mount === "wall-to-wall" ? WALL_FIT_GAP_MM : 2 * SIDE_CLEARANCE_MM));
  let filled: FurnitureSpec | null = null;
  if (widest - spec.width >= EMPTY_MM) {
    const wider = place(spec, { type: "size", axis: "width" }, widest);
    if (wider.reason === null && fits(room, wider.spec)) filled = wider.spec;
  }
  return { ...nothing, room, errors, warnings, filled };
}

/** It goes in, but not with the air a wall needs. */
const tight = (issue: Issue) => issue.code === "exceeds-room";
function fits(room: RoomInput, spec: FurnitureSpec, axis?: Axis): boolean {
  const { errors, warnings } = checkFit(room, spec);
  return [...errors, ...warnings.filter(tight)].every((issue) => axis !== undefined && issue.field !== axis);
}

/** The largest size along one axis that goes in and can be built, or null. */
function shrink(room: RoomInput, spec: FurnitureSpec, axis: Axis): FurnitureSpec | null {
  if (fits(room, spec, axis)) return spec;
  let [low, high, best] = [limitsOf(spec)[axis].min, spec[axis] - 1, null as FurnitureSpec | null];
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const smaller = place(spec, { type: "size", axis }, middle).spec;
    if (!fits(room, smaller, axis)) high = middle - 1;
    else {
      best = smaller;
      low = middle + 1;
    }
  }
  return best;
}
