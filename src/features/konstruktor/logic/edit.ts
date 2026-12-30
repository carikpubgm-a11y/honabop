import { KIND_LIMITS, LIMITS, isWardrobe, kindOf, type FurnitureBuild, type FurnitureSpec, type Interior, type Issue, type KitchenSpec, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { buildFurniture, interiorOf } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";

export type Axis = "width" | "height" | "depth";

/** What can be moved. Every value is a whole number of millimetres. */
export type Target =
  | { type: "size"; axis: Axis }
  /** Clear width of a section. Its neighbour gives or takes the difference. */
  | { type: "section"; section: number }
  /** Underside of a shelf above the floor of its section. */
  | { type: "shelf"; section: number; shelf: number }
  /** Outer width of a kitchen cabinet. Its neighbour gives or takes the difference. */
  | { type: "module"; row: "lower" | "upper"; module: number }
  /** One number of the kind itself, e.g. rows of a bookcase. */
  | { type: "option"; key: OptionKey };

export type OptionKey = "rows" | "columns" | "closedRows" | "lowHeight" | "counterHeight" | "upperDepth";

export interface Outcome<S extends FurnitureSpec = FurnitureSpec> {
  spec: S;
  /** Why it is not exactly what was asked: the engine's own words. */
  reason: Issue | null;
}

/** One change asks for the same build several times; a spec is never changed in place. */
const builds = new WeakMap<FurnitureSpec, FurnitureBuild>();
export function buildOf(spec: FurnitureSpec): FurnitureBuild {
  let build = builds.get(spec);
  if (!build) builds.set(spec, (build = buildFurniture(spec)));
  return build;
}
const problem = (spec: FurnitureSpec): Issue | null => buildOf(spec).errors[0] ?? null;

/** The inside as it is now, written out in full, or null when there is none to move. */
export function insideOf(spec: FurnitureSpec): Required<Interior> | null {
  return isWardrobe(spec) ? interiorOf(buildOf(spec)) : null;
}

/** The divider that moves when this section changes: the one on its right, for the last section on its left. */
export const dividerOf = (section: number, count: number) => Math.min(section, count - 2);

export function valueOf(spec: FurnitureSpec, target: Target): number | null {
  if (target.type === "size") return spec[target.axis];
  if (target.type === "option") {
    const value = (spec as Partial<Record<OptionKey, unknown>>)[target.key];
    return typeof value === "number" ? value : null;
  }
  if (target.type === "module") return (spec.kind === "kitchen" && spec[target.row][target.module]?.width) || null;
  const inside = insideOf(spec);
  if (target.type === "section") return inside?.widths[target.section] ?? null;
  return inside?.shelves[target.section]?.[target.shelf] ?? null;
}

/** Widths with the same proportions and exactly this sum. */
function rescale(widths: number[], total: number): number[] {
  const sum = widths.reduce((a, b) => a + b, 0);
  let [before, given] = [0, 0];
  return widths.map((w) => {
    before += w;
    const upTo = Math.round((before / sum) * total);
    const mine = upTo - given;
    given = upTo;
    return mine;
  });
}

/** Appliances come in one size, only cupboards give way. */
const FIXED = ["oven", "dishwasher", "hood"];

type Module = { type: string; width: number };
/** The engine's least widths; a test holds them against it. */
export const LEAST: Partial<Record<string, number>> = { door: 170, drawers: 232, sink: 400, hob: 400, hood: 500 };
export const [NARROWEST, WIDEST] = [150, 1000];

/** Widths with the same proportions and this sum. A cabinet at its limit stays there and the others take the rest. */
function share(widths: number[], total: number, least: number[]): number[] {
  const held = new Map<number, number>();
  for (;;) {
    const free = widths.flatMap((_, i) => (held.has(i) ? [] : [i]));
    const rest = total - [...held.values()].reduce((a, b) => a + b, 0);
    const own = rescale(free.map((i) => widths[i]!), rest);
    // Those too narrow and those too wide pull in opposite directions, so only one of the two is held at a time.
    const short = free.reduce((sum, i, k) => sum + Math.max(0, least[i]! - own[k]!) - Math.max(0, own[k]! - WIDEST), 0);
    const over = free.filter((i, k) => (short >= 0 ? own[k]! < least[i]! : own[k]! > WIDEST));
    if (over.length === 0 || over.length === free.length) return widths.map((_, i) => held.get(i) ?? own[free.indexOf(i)]!);
    for (const i of over) held.set(i, short >= 0 ? least[i]! : WIDEST);
  }
}

function fitRow<M extends Module>(row: M[], total: number, above: Module[] = []): M[] {
  const loose = row.filter((module) => !FIXED.includes(module.type));
  const own = loose.reduce((sum, module) => sum + module.width, 0);
  const wanted = total - (row.reduce((sum, module) => sum + module.width, 0) - own);
  if (loose.length === 0 || wanted <= 0) return row;
  const least = loose.map((module) => Math.max(LEAST[module.type] ?? NARROWEST, LEAST[above[row.indexOf(module)]?.type ?? ""] ?? NARROWEST));
  const widths = share(loose.map((module) => module.width), wanted, least);
  return row.map((module) => (FIXED.includes(module.type) ? module : { ...module, width: widths[loose.indexOf(module)]! }));
}
/** Cupboards over cabinets of the same widths stay in line with them. */
const inLine = ({ lower, upper }: KitchenSpec) => lower.length === upper.length && lower.every((module, i) => module.width === upper[i]!.width);

/** Outer size changed: what was placed by hand stays where it still fits. */
function resize<S extends FurnitureSpec>(old: S, axis: Axis, value: number): S {
  const spec = { ...old, [axis]: value };
  if (spec.kind === "kitchen" && axis === "width") {
    const together = inLine(spec);
    const lower = fitRow(spec.lower, value, together ? spec.upper : []);
    const upper = together ? spec.upper.map((module, i) => ({ ...module, width: lower[i]!.width })) : fitRow(spec.upper, value);
    return { ...spec, lower, upper };
  }
  if (spec.kind === "kitchen" && axis === "height" && spec.upper.length === 0) return { ...spec, counterHeight: value };
  if (spec.kind === "tv" && axis === "height" && spec.upper === "none") return { ...spec, lowHeight: value };
  if (!isWardrobe(spec) || !spec.interior) return spec;
  const wardrobe: WardrobeSpec = spec;
  const inside = insideOf(old);
  if (!inside) return spec;
  const interior: Interior = { ...wardrobe.interior };
  if (axis === "width" && interior.widths) {
    const total = interior.widths.reduce((a, b) => a + b, 0) + value - old.width;
    if (total > 0) interior.widths = rescale(interior.widths, total);
  }
  if (axis === "height") {
    const lost = old.height - value;
    const ceiling = (old.height > 0 ? insideHeight(old) : 0) - lost;
    interior.shelves = interior.shelves?.map((own) => own && own.filter((y) => y + 16 + 100 <= ceiling));
    const shorter = { ...wardrobe, interior };
    // A section that cannot stay as it was is spaced evenly again.
    for (const { code, section } of buildOf(shorter).errors) {
      if (code !== "interior" || section === undefined) continue;
      interior.shelves = interior.shelves?.map((own, i) => (i === section ? null : own));
      interior.drawers = interior.drawers?.map((own, i) => (i === section ? null : own));
    }
  }
  return { ...spec, interior };
}

/** Clear height between the floor and the ceiling of the sections. */
export function insideHeight(spec: FurnitureSpec): number {
  const { parts } = buildOf(spec);
  const upright = parts.find((p) => p.name === "divider");
  if (upright) return upright.h;
  const [bottom, top] = [parts.find((p) => p.name === "bottom"), parts.find((p) => p.name === "top")];
  return bottom && top ? top.y - bottom.y - bottom.h : spec.height;
}

function moved<S extends FurnitureSpec>(spec: S, target: Target, value: number): S {
  if (target.type === "size") return resize(spec, target.axis, value);
  if (target.type === "option") {
    // Without anything above, the cabinet is the whole height.
    const whole = (target.key === "counterHeight" && spec.kind === "kitchen" && spec.upper.length === 0) || (target.key === "lowHeight" && spec.kind === "tv" && spec.upper === "none");
    return { ...spec, [target.key]: value, ...(whole && { height: value }) };
  }
  if (target.type === "module") {
    if (spec.kind !== "kitchen") return spec;
    const together = inLine(spec);
    const resized = <M extends Module>(row: M[]): M[] => {
      const left = dividerOf(target.module, row.length);
      if (left < 0) return row;
      const pair = row[left]!.width + row[left + 1]!.width;
      const first = target.module === left ? value : pair - value;
      return row.map((module, i) => (i === left ? { ...module, width: first } : i === left + 1 ? { ...module, width: pair - first } : module));
    };
    return { ...spec, lower: together || target.row === "lower" ? resized(spec.lower) : spec.lower, upper: together || target.row === "upper" ? resized(spec.upper) : spec.upper };
  }
  const inside = insideOf(spec);
  if (!inside || !isWardrobe(spec)) return spec;
  if (target.type === "section") {
    const widths = [...inside.widths];
    const left = dividerOf(target.section, widths.length);
    if (left < 0) return spec;
    const pair = widths[left]! + widths[left + 1]!;
    widths[left] = target.section === left ? value : pair - value;
    widths[left + 1] = pair - widths[left];
    return { ...spec, interior: { ...spec.interior, widths } };
  }
  const shelves = spec.sections.map((_, i) => spec.interior?.shelves?.[i] ?? null);
  const own = [...inside.shelves[target.section]!];
  own[target.shelf] = value;
  shelves[target.section] = own;
  return { ...spec, interior: { ...spec.interior, shelves } };
}

/** The engine speaks of the cabinet that stopped it. Who typed the width of the whole kitchen has to hear about the kitchen. */
function sizeWords(spec: FurnitureSpec, target: Target, wanted: number, last: number): Partial<Issue> {
  if (target.type !== "size") return {};
  const { axis } = target;
  const { narrow, wide, stand, ...stops } = t.konstruktor.size.stops;
  const kind = kindOf(spec);
  const { min, max } = (kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind])[axis];
  // Only the end that was reached: both together would not agree with what is written under the size.
  if (last === min || last === max) return { message: stops[last === min ? "min" : "max"](t.konstruktor.size[axis], formatNumber(last)), fix: "" };
  if (spec.kind === "kitchen" && axis === "width") return (wanted < last ? narrow : wide)(formatNumber(last));
  if (spec.kind === "tv" && axis === "height" && spec.upper === "none" && wanted > last) return stand(formatNumber(last));
  return {};
}

/** How far a size can go with the inside as it is now, within what is made at all. */
export function reachOf(spec: FurnitureSpec, axis: Axis, { min, max }: { min: number; max: number }): { min: number; max: number } {
  const to = (value: number) => place(spec, { type: "size", axis }, value).spec[axis];
  return { min: to(min), max: to(max) };
}

/**
 * The one way to move anything: a finger, the arrow keys, a typed number and
 * the assistant all end here. When the engine refuses the value, the board
 * stops at the last place on the way that can be built, and the engine says why.
 */
export function place<S extends FurnitureSpec>(spec: S, target: Target, wanted: number): Outcome<S> {
  const value = Math.round(wanted);
  const now = valueOf(spec, target);
  if (now === null || !Number.isFinite(value) || value === now) return { spec, reason: null };
  const straight = moved(spec, target, value);
  const reason = problem(straight);
  if (!reason) return { spec: straight, reason: null };
  let [good, bad] = [now, value];
  // The sections of a wardrobe may not allow a size at all, so the way there is halved, not guessed.
  while (Math.abs(bad - good) > 1) {
    const middle = Math.round((good + bad) / 2);
    if (problem(moved(spec, target, middle))) bad = middle;
    else good = middle;
  }
  const last = good === now ? spec : moved(spec, target, good);
  const why = problem(moved(spec, target, bad)) ?? reason;
  return { spec: last, reason: { ...why, ...sizeWords(spec, target, value, good), ...(target.type === "size" && { field: target.axis }) } };
}

/** A change that either works as a whole or changes nothing. */
export function attempt<S extends FurnitureSpec>(spec: S, ...tries: S[]): Outcome<S> {
  let reason: Issue | null = null;
  for (const next of tries) {
    const issue = problem(next);
    if (!issue) return { spec: next, reason: null };
    reason ??= issue;
  }
  return { spec, reason };
}

const lists = ({ sections, interior }: WardrobeSpec) => ({
  widths: interior?.widths,
  shelves: sections.map((_, i) => interior?.shelves?.[i] ?? null),
  drawers: sections.map((_, i) => interior?.drawers?.[i] ?? null),
});

/** Leaves out what the engine would do anyway, so that an untouched wardrobe stays untouched. */
function tidy({ interior, ...spec }: WardrobeSpec): WardrobeSpec {
  const own: Interior = {};
  if (interior?.widths) own.widths = interior.widths;
  if (interior?.shelves?.some((s) => s !== null)) own.shelves = interior.shelves;
  if (interior?.drawers?.some((d) => d !== null)) own.drawers = interior.drawers;
  return Object.keys(own).length > 0 ? { ...spec, interior: own } : spec;
}

export function setSectionKind(spec: WardrobeSpec, section: number, kind: SectionKind): Outcome<WardrobeSpec> {
  if (spec.sections[section] === kind) return { spec, reason: null };
  const { widths, shelves, drawers } = lists(spec);
  [shelves[section], drawers[section]] = [null, null];
  const sections = spec.sections.map((old, i) => (i === section ? kind : old));
  return attempt(spec, tidy({ ...spec, sections, interior: { widths, shelves, drawers } }));
}

/** One more section: the chosen one is halved, the others stay as they are. */
export function splitSection(spec: WardrobeSpec, section: number): Outcome<WardrobeSpec> {
  const inside = insideOf(spec);
  if (!inside) return { spec, reason: problem(spec) };
  const { shelves, drawers } = lists(spec);
  const kind = spec.sections[section]!;
  const sections = spec.sections.toSpliced(section + 1, 0, kind === "rail" ? "shelves" : kind);
  const room = inside.widths[section]! - 16;
  const half = Math.ceil(room / 2);
  const next = {
    shelves: shelves.toSpliced(section + 1, 0, kind === "rail" ? null : (shelves[section] ?? null)),
    drawers: drawers.toSpliced(section + 1, 0, drawers[section] ?? null),
  };
  const widths = spec.interior?.widths ? inside.widths.toSpliced(section, 1, half, room - half) : undefined;
  return attempt(
    spec,
    tidy({ ...spec, sections, interior: { widths, ...next } }),
    tidy({ ...spec, sections, interior: { ...next } }),
  );
}

/** One section less: a neighbour gets its place. */
export function removeSection(spec: WardrobeSpec, section: number): Outcome<WardrobeSpec> {
  const inside = insideOf(spec);
  if (!inside || spec.sections.length < 2) return { spec, reason: null };
  const { shelves, drawers } = lists(spec);
  const rest = { shelves: shelves.toSpliced(section, 1), drawers: drawers.toSpliced(section, 1) };
  const sections = spec.sections.toSpliced(section, 1);
  let widths: number[] | undefined;
  if (spec.interior?.widths) {
    widths = inside.widths.toSpliced(section, 1);
    widths[Math.max(0, section - 1)]! += inside.widths[section]! + 16;
  }
  return attempt(spec, tidy({ ...spec, sections, interior: { widths, ...rest } }), tidy({ ...spec, sections, interior: rest }));
}

/** A new shelf in the middle of the largest free gap. */
export function addShelf(spec: WardrobeSpec, section: number): Outcome<WardrobeSpec> {
  const inside = insideOf(spec);
  if (!inside) return { spec, reason: problem(spec) };
  const own = inside.shelves[section]!;
  const gaps = freeGaps(spec, section);
  const { from, to } = gaps.reduce((best, gap) => (gap.to - gap.from > best.to - best.from ? gap : best));
  const { shelves, ...rest } = lists(spec);
  shelves[section] = [...own, Math.round((from + to - 16) / 2)].sort((a, b) => a - b);
  return attempt(spec, tidy({ ...spec, interior: { ...rest, shelves } }));
}

export function removeShelf(spec: WardrobeSpec, section: number, shelf: number): Outcome<WardrobeSpec> {
  const inside = insideOf(spec);
  if (!inside) return { spec, reason: null };
  const { shelves, ...rest } = lists(spec);
  shelves[section] = inside.shelves[section]!.toSpliced(shelf, 1);
  return attempt(spec, tidy({ ...spec, interior: { ...rest, shelves } }));
}

export function setDrawers(spec: WardrobeSpec, section: number, count: number): Outcome<WardrobeSpec> {
  const { drawers, shelves, widths } = lists(spec);
  drawers[section] = count;
  const even = shelves.map((own, i) => (i === section ? null : own));
  return attempt(spec, tidy({ ...spec, interior: { widths, shelves, drawers } }), tidy({ ...spec, interior: { widths, shelves: even, drawers } }));
}

/** Everything in this section spaced by the engine again. */
export function evenShelves(spec: WardrobeSpec, section: number): Outcome<WardrobeSpec> {
  const { shelves, ...rest } = lists(spec);
  shelves[section] = null;
  return attempt(spec, tidy({ ...spec, interior: { ...rest, shelves } }));
}

export function evenWidths(spec: WardrobeSpec): Outcome<WardrobeSpec> {
  return attempt(spec, tidy({ ...spec, interior: { ...lists(spec), widths: undefined } }));
}

/** Clear spaces of one section from the bottom, mm above its floor. The space of the drawers is the first one there. */
export function freeGaps(spec: FurnitureSpec, section: number): { from: number; to: number; drawers?: true }[] {
  const { parts } = buildOf(spec);
  const base = parts.find((p) => p.name === "bottom");
  if (!base) return [];
  const floor = base.y + base.h;
  const boards = parts.filter((p) => p.name === "shelf" && p.section === section).sort((a, b) => a.y - b.y);
  const edges = [...boards.map((p) => p.y - floor), insideHeight(spec)];
  const covered = parts.some((p) => p.name === "drawer-front" && p.section === section);
  return edges.map((to, i) => ({ from: i === 0 ? 0 : edges[i - 1]! + boards[i - 1]!.h, to, ...(covered && i === 0 && { drawers: true as const }) }));
}
