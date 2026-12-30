import { type FurnitureSpec, type KitchenSpec, type TvSpec, type WalkInSpec } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { attempt, type Outcome } from "./edit";

/**
 * Steps of the kinds whose inside follows from a few choices. Like every other
 * change they either work as a whole or change nothing and say why.
 */
export type ColumnSpec = Extract<FurnitureSpec, { kind: "walk-in" | "chest" | "tv" }>;
export const hasColumns = (spec: FurnitureSpec): spec is ColumnSpec => spec.kind === "walk-in" || spec.kind === "chest" || spec.kind === "tv";

const listOf = (spec: ColumnSpec): string[] => (spec.kind === "walk-in" ? spec.sections : spec.columns);
const withList = (spec: ColumnSpec, list: string[]): ColumnSpec =>
  (spec.kind === "walk-in" ? { ...spec, sections: list } : { ...spec, columns: list }) as ColumnSpec;
export const columnsOf = listOf;

export const COLUMN_RANGE = { "walk-in": [1, 8], chest: [1, 4], tv: [2, 6] } as const;

export const setColumn = (spec: ColumnSpec, i: number, value: string): Outcome => attempt<FurnitureSpec>(spec, withList(spec, listOf(spec).with(i, value)));
export const addColumn = (spec: ColumnSpec, i: number): Outcome => attempt<FurnitureSpec>(spec, withList(spec, listOf(spec).toSpliced(i + 1, 0, listOf(spec)[i]!)));
export const removeColumn = (spec: ColumnSpec, i: number): Outcome => attempt<FurnitureSpec>(spec, withList(spec, listOf(spec).toSpliced(i, 1)));

export type LowerType = KitchenSpec["lower"][number]["type"];
export type UpperType = KitchenSpec["upper"][number]["type"];
/** Appliances have one size: the cabinet takes it, its neighbours give or take the rest. */
const EXACT: Partial<Record<LowerType, number>> = { oven: 600, dishwasher: 600 };

/** Cabinet `i` gets this width; the difference goes to the widest other cupboard. */
function settleRow<M extends { type: string; width: number }>(row: M[], i: number, width: number): M[] {
  const difference = row[i]!.width - width;
  const giver = row
    .map((module, k) => ({ k, module }))
    .filter(({ k, module }) => k !== i && !(module.type in EXACT) && module.type !== "hood")
    .sort((a, b) => (difference > 0 ? a.module.width - b.module.width : b.module.width - a.module.width))[0]?.k;
  if (giver === undefined) return row;
  return row.map((module, k) => (k === i ? { ...module, width } : k === giver ? { ...module, width: module.width + difference } : module));
}

/** The upper row over the lower one, with the same widths. */
const over = (spec: KitchenSpec, lower: KitchenSpec["lower"]): KitchenSpec["upper"] =>
  spec.upper.length === lower.length ? spec.upper.map((module, i) => ({ ...module, width: lower[i]!.width })) : spec.upper;

export function setLower(spec: KitchenSpec, i: number, type: LowerType): Outcome {
  const changed = spec.lower.map((module, k) => (k === i ? { ...module, type } : module));
  const exact = EXACT[type];
  const lower = exact === undefined ? changed : settleRow(changed, i, exact);
  return attempt<FurnitureSpec>(spec, { ...spec, lower, upper: over(spec, lower) }, { ...spec, lower });
}
export const setUpper = (spec: KitchenSpec, i: number, type: UpperType): Outcome =>
  attempt<FurnitureSpec>(spec, { ...spec, upper: spec.upper.map((module, k) => (k === i ? { ...module, type } : module)) });

/** One cabinet becomes two cupboards of half the width, over it too. */
export function splitModule(spec: KitchenSpec, i: number): Outcome {
  const halve = <M extends { type: string; width: number }>(row: M[], type: M["type"]): M[] => {
    const { width } = row[i]!;
    const left = Math.ceil(width / 2);
    return row.toSpliced(i, 1, { ...row[i]!, width: left }, { ...row[i]!, type, width: width - left });
  };
  const upper = spec.upper.length === spec.lower.length ? halve(spec.upper, "door") : spec.upper;
  return attempt<FurnitureSpec>(spec, { ...spec, lower: halve(spec.lower, "door"), upper });
}

/** A neighbour that is not an appliance takes its place. */
export function removeModule(spec: KitchenSpec, i: number): Outcome {
  if (spec.lower.length < 2) return { spec, reason: null };
  const merge = <M extends { type: string; width: number }>(row: M[], to: number): M[] =>
    row.map((module, k) => (k === to ? { ...module, width: module.width + row[i]!.width } : module)).toSpliced(i, 1);
  const tries = [i - 1, i + 1]
    .filter((to) => spec.lower[to] && !(spec.lower[to].type in EXACT))
    .map((to) => ({ ...spec, lower: merge(spec.lower, to), upper: spec.upper.length === spec.lower.length ? merge(spec.upper, to) : spec.upper }));
  // Between two appliances nobody can take it, so the widest cupboard does.
  const rest = spec.lower.toSpliced(i, 1);
  const widest = rest.reduce((best, module, k) => (!(module.type in EXACT) && module.width > (rest[best]?.width ?? 0) ? k : best), -1);
  if (widest >= 0) {
    const lower = rest.map((module, k) => (k === widest ? { ...module, width: module.width + spec.lower[i]!.width } : module));
    tries.push({ ...spec, lower, upper: spec.upper.length === spec.lower.length ? over({ ...spec, upper: spec.upper.toSpliced(i, 1) }, lower) : spec.upper });
  }
  return attempt<FurnitureSpec>(spec, ...tries);
}

/** The upper row comes in line with the lower one, or goes away. */
export function setUpperRow(spec: KitchenSpec, on: boolean): Outcome {
  if (!on) return attempt<FurnitureSpec>(spec, { ...spec, upper: [], height: spec.counterHeight });
  const usual = defaultSpec("kitchen") as KitchenSpec;
  const upper = spec.lower.map(({ type, width }) => ({ type: (type === "hob" || type === "oven") && width >= 500 ? ("hood" as const) : ("door" as const), width }));
  return attempt<FurnitureSpec>(spec, { ...spec, upper, height: usual.height, upperDepth: usual.upperDepth });
}

export function setTvUpper(spec: TvSpec, upper: TvSpec["upper"]): Outcome {
  if (upper === "none") return attempt<FurnitureSpec>(spec, { ...spec, upper, height: spec.lowHeight });
  // As high as the screen needs, found upwards from where it stands now.
  const heights = Array.from({ length: 17 }, (_, i) => 1600 + i * 50);
  const from = spec.upper === "none" ? heights : [spec.height, ...heights];
  return attempt<FurnitureSpec>(spec, ...from.map((height) => ({ ...spec, upper, height })));
}

/** Any other single choice. */
export const choose = <S extends FurnitureSpec>(spec: S, change: Partial<S>): Outcome => attempt<FurnitureSpec>(spec, { ...spec, ...change });
export type { WalkInSpec };
