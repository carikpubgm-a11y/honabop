import { LIMITS, SIDE_CLEARANCE_MM, WALL_FIT_GAP_MM, type BuildResult, type Issue, type RoomInput, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, checkFit, fitToRoom } from "@/lib/engine";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import type { Draft } from "./draft";
import { oddOneOut, readMeasure, type MeasureKind, type Reading } from "./measure";

/** Shown until the customer types their own. */
export const EXAMPLE = { width: 1840, height: 2300, ceiling: 2700, depth: 600 } as const;

export interface Readings {
  widths: Reading[];
  heights: Reading[];
  depth: Reading;
  ceiling: Reading;
}

export interface Plan {
  readings: Readings;
  /** Every size is typed and readable. */
  complete: boolean;
  /** Which of the three readings looks like a slip and is not confirmed yet. */
  odd: { widths: number | null; heights: number | null };
  /** Nothing about the place is typed yet, the picture is an example. */
  untouched: boolean;
  room: RoomInput;
  spec: WardrobeSpec;
  build: BuildResult;
  /** Engine errors, each once. */
  errors: Issue[];
  warnings: Issue[];
}

/** A sensible inside for this width: about one door per section. */
export function suggestSections(width: number, depth: number): SectionKind[] {
  const patterns: SectionKind[][] = [
    ["shelves"],
    ["rail", "drawers"],
    ["rail", "shelves", "drawers"],
    ["rail", "shelves", "drawers", "rail"],
    ["rail", "shelves", "drawers", "shelves", "rail"],
  ];
  const count = Math.min(patterns.length, Math.max(1, Math.ceil(width / 600)));
  // Hangers and drawers need depth.
  return patterns[count - 1]!.map((kind) => ((kind === "rail" && depth < 500) || (kind === "drawers" && depth < 350) ? "shelves" : kind));
}

/** The same inside with another number of sections. */
export const resizeSections = (sections: SectionKind[], count: number): SectionKind[] =>
  Array.from({ length: count }, (_, i) => sections[i] ?? "shelves");

/** The nearest number of sections that can be built, when their number is the problem. */
export function workingSections({ errors, spec }: Pick<Plan, "errors" | "spec">): SectionKind[] | null {
  if (!errors.some((e) => e.field === "sections")) return null;
  const { min, max } = LIMITS.sections;
  const now = spec.sections.length;
  return (
    Array.from({ length: max - min + 1 }, (_, i) => min + i)
      .sort((a, b) => Math.abs(a - now) - Math.abs(b - now))
      .map((count) => resizeSections(spec.sections, count))
      .find((sections) => !buildWardrobe({ ...spec, sections }).errors.some((e) => e.field === "sections")) ?? null
  );
}

export const readingsKey = (readings: Reading[]) => readings.map((r) => (r.state === "ok" ? r.mm : "")).join(",");

const okValues = (readings: Reading[]) => readings.flatMap((r) => (r.state === "ok" ? [r.mm] : []));

/** What is still missing is filled from the typed values, then from the example. */
function triple(readings: Reading[], example: number): [number, number, number] {
  const known = okValues(readings);
  const filler = known.length > 0 ? Math.min(...known) : example;
  return readings.map((r) => (r.state === "ok" ? r.mm : filler)) as [number, number, number];
}

export function makePlan(draft: Pick<Draft, "widths" | "heights" | "depth" | "ceiling" | "mount" | "sections" | "kept">): Plan {
  const read = (raw: string, kind: MeasureKind) => readMeasure(raw, kind);
  const readings: Readings = {
    widths: draft.widths.map((v) => read(v, "width")),
    heights: draft.heights.map((v) => read(v, "height")),
    depth: read(draft.depth, "depth"),
    ceiling: read(draft.ceiling, "ceiling"),
  };
  const all = [...readings.widths, ...readings.heights, readings.depth, readings.ceiling];
  const heights = triple(readings.heights, EXAMPLE.height);
  const partial = {
    widths: triple(readings.widths, EXAMPLE.width),
    heights,
    depth: okValues([readings.depth])[0] ?? EXAMPLE.depth,
    // A guess must not shorten the wardrobe the customer has already measured.
    ceiling: okValues([readings.ceiling])[0] ?? Math.max(EXAMPLE.ceiling, Math.min(10_000, Math.max(...heights) + 200)),
    mount: draft.mount,
    doors: true,
  };
  const width = fitToRoom({ ...partial, sections: ["shelves"] }).width;
  const room: RoomInput = { ...partial, sections: draft.sections ?? suggestSections(width, partial.depth) };
  const spec = fitToRoom(room);
  const build = buildWardrobe(spec);
  const fit = checkFit(room, spec);
  return {
    readings,
    complete: all.every((r) => r.state === "ok"),
    odd: {
      widths: draft.kept.widths === readingsKey(readings.widths) ? null : oddOneOut(readings.widths),
      heights: draft.kept.heights === readingsKey(readings.heights) ? null : oddOneOut(readings.heights),
    },
    untouched: [...draft.widths, ...draft.heights, draft.ceiling].every((v) => v.trim() === ""),
    room,
    spec,
    build,
    errors: [...fit.errors, ...build.errors],
    warnings: [...fit.warnings, ...build.warnings],
  };
}

/** Why the wardrobe is not simply as big as the place, in plain words. */
export function explainSize({ room, spec }: Pick<Plan, "room" | "spec">): string[] {
  const text = t.configurator.size;
  const width = Math.min(...room.widths);
  const height = Math.min(...room.heights);
  const clearance = spec.mount === "freestanding" ? SIDE_CLEARANCE_MM : 0;
  const notes: string[] = [];
  if (new Set(room.widths).size > 1 || new Set(room.heights).size > 1) notes.push(text.smallest(formatMm(width), formatMm(height)));
  const taken = clearance > 0 ? 2 * clearance : WALL_FIT_GAP_MM;
  if (width - taken > spec.width) notes.push(text.cappedWidth(formatMm(spec.width)));
  else notes.push(clearance > 0 ? text.clearance(formatMm(clearance)) : text.wallGap(formatMm(WALL_FIT_GAP_MM)));
  if (spec.height < height) notes.push(spec.height === LIMITS.height.max ? text.cappedHeight(formatMm(spec.height)) : text.tilted);
  if (spec.depth < room.depth) notes.push(text.cappedDepth(formatMm(spec.depth)));
  return notes;
}
