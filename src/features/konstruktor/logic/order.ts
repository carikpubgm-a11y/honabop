import { type Issue, type RoomInput, type WardrobeSpec } from "@/lib/contracts";
import { checkFit, fitToRoom } from "@/lib/engine";
import { oddOneOut, readMeasure, type Reading } from "@/features/configurator/logic/measure";
import { readingsKey } from "@/features/configurator/logic/plan";
import type { Draft } from "@/features/configurator/logic/draft";
import { place, type Axis } from "./edit";

export interface Place {
  readings: { widths: Reading[]; heights: Reading[]; depth: Reading; ceiling: Reading };
  odd: { widths: number | null; heights: number | null };
  /** Set once every size is typed, readable and not in doubt. */
  room: RoomInput | null;
  errors: Issue[];
  warnings: Issue[];
  /** The nearest change that makes the furniture fit, null when none does or none is needed. */
  fixed: WardrobeSpec | null;
  /** The same furniture as wide as the place, when much of it would stay empty. */
  filled: WardrobeSpec | null;
}

/** Emptier than this at the sides is worth asking about. */
const EMPTY_MM = 100;
const AXES: Axis[] = ["height", "width", "depth"];

const okMm = (readings: Reading[]) => readings.flatMap((r) => (r.state === "ok" ? [r.mm] : []));

export function checkPlace(draft: Pick<Draft, "widths" | "heights" | "depth" | "ceiling" | "kept">, spec: WardrobeSpec): Place {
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
    sections: spec.sections,
    doors: spec.doors,
  };
  const { errors, warnings } = checkFit(room, spec);
  const largest = fitToRoom(room);
  if (errors.length > 0 || warnings.some((w) => w.code === "exceeds-room")) {
    let fixed = spec;
    for (const axis of AXES) if (fixed[axis] > largest[axis]) fixed = place(fixed, { type: "size", axis }, largest[axis]).spec;
    const after = checkFit(room, fixed);
    const works = after.errors.length === 0 && after.warnings.every((w) => w.code !== "exceeds-room");
    return { ...nothing, room, errors, warnings, fixed: works && fixed !== spec ? fixed : null };
  }
  let filled: WardrobeSpec | null = null;
  if (largest.width - spec.width >= EMPTY_MM) {
    const wider = place(spec, { type: "size", axis: "width" }, largest.width);
    if (wider.reason === null) filled = wider.spec;
  }
  return { ...nothing, room, errors, warnings, filled };
}
