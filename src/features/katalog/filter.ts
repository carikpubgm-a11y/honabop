import { FURNITURE_KINDS, KIND_SLUGS, kindFromSlug, type FurnitureKind, type MaterialId, type Sample } from "@/lib/contracts";

/** Pure filter logic, shared by the server, the browser and the tests. The address is the only state. */
export const COLOR_GROUPS = ["oq", "yogoch", "yashil", "kulrang", "shisha"] as const;
export type ColorGroup = (typeof COLOR_GROUPS)[number];
export const STYLES = ["zamonaviy", "sokin", "klassik", "loft"] as const satisfies readonly Sample["style"][];

export interface CardFacts {
  slug: string;
  title: string;
  kind: FurnitureKind;
  width: number;
  height: number;
  depth: number;
  price: number;
  days: number;
  tier: Sample["selection"]["tier"];
  /** What is seen most: the fronts, or the boards of open furniture. */
  front: MaterialId;
  /** Nothing in front of its shelves. */
  open: boolean;
  /** Total height when something stands on top of `height`. null: nothing does. */
  top: number | null;
  style: Sample["style"];
  color: ColorGroup;
  ratio: number;
  /** Whole sheets it takes, when most of their price is offcuts. null: used well. */
  sheets: number | null;
}

export interface Filter {
  kind: FurnitureKind | null;
  /** The place is this wide, mm. */
  width: number | null;
  /** Whole millions of soʻm. */
  budget: number | null;
  style: Sample["style"] | null;
  color: ColorGroup | null;
}
export const NO_FILTER: Filter = { kind: null, width: null, budget: null, style: null, color: null };
export type FilterKey = keyof Filter;

/** Names in the address. Uzbek like every other address of the site. */
const PARAMS: Record<FilterKey, string> = { kind: "tur", width: "joy", budget: "byudjet", style: "uslub", color: "rang" };

export const WIDTHS = [1000, 1500, 2000, 2500, 3000] as const;
export const BUDGETS = [2, 3, 5, 8, 12] as const;

const oneOf = <T extends string | number>(list: readonly T[], value: string | null): T | null => list.find((item) => String(item) === value) ?? null;

/** Anyone can write an address by hand: what is not on offer is left out. */
export function readFilter(params: Pick<URLSearchParams, "get">): Filter {
  const kind = params.get(PARAMS.kind);
  return {
    kind: kind ? kindFromSlug(kind) : null,
    width: oneOf(WIDTHS, params.get(PARAMS.width)),
    budget: oneOf(BUDGETS, params.get(PARAMS.budget)),
    style: oneOf(STYLES, params.get(PARAMS.style)),
    color: oneOf(COLOR_GROUPS, params.get(PARAMS.color)),
  };
}

/** "" or "?joy=2000&rang=oq", always in the same order. */
export function writeFilter(filter: Filter): string {
  const params = new URLSearchParams();
  for (const key of Object.keys(PARAMS) as FilterKey[]) {
    const value = filter[key];
    if (value !== null) params.set(PARAMS[key], key === "kind" ? KIND_SLUGS[value as FurnitureKind] : String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : "";
}

export const isFiltered = (filter: Filter) => Object.values(filter).some((value) => value !== null);

/** What is wrong with a card, in the units of its criterion. Empty: it fits. */
export type Miss = { key: "kind" | "style" | "color" } | { key: "width" | "budget"; by: number };

export function misses(card: CardFacts, filter: Filter): Miss[] {
  const list: Miss[] = [];
  if (filter.kind && card.kind !== filter.kind) list.push({ key: "kind" });
  if (filter.width !== null && card.width > filter.width) list.push({ key: "width", by: card.width - filter.width });
  if (filter.budget !== null && card.price > filter.budget * 1e6) list.push({ key: "budget", by: card.price - filter.budget * 1e6 });
  if (filter.style && card.style !== filter.style) list.push({ key: "style" });
  if (filter.color && card.color !== filter.color) list.push({ key: "color" });
  return list;
}

export const matches = (cards: readonly CardFacts[], filter: Filter) => cards.filter((card) => misses(card, filter).length === 0);

/** Another colour is easy to accept, a piece that does not fit the wall is not. */
function distance(miss: Miss, filter: Filter): number {
  switch (miss.key) {
    case "kind":
      return 100;
    case "style":
      return 1;
    case "color":
      return 1.2;
    case "budget":
      return 1 + (4 * miss.by) / (filter.budget! * 1e6);
    case "width":
      return 1.5 + (8 * miss.by) / filter.width!;
  }
}

/** The closest cards when nothing fits, each with what is different about it. */
export function nearest(cards: readonly CardFacts[], filter: Filter, count = 2): { card: CardFacts; misses: Miss[] }[] {
  return cards
    .map((card) => ({ card, misses: misses(card, filter) }))
    .map((item) => ({ ...item, far: item.misses.reduce((sum, miss) => sum + distance(miss, filter), 0) }))
    .sort((a, b) => a.far - b.far || a.card.price - b.card.price)
    .slice(0, count)
    .map(({ card, misses: list }) => ({ card, misses: list }));
}

/** How many cards are left if this one choice changes: the number next to every option. */
export const countWith = <K extends FilterKey>(cards: readonly CardFacts[], filter: Filter, key: K, value: Filter[K]) => matches(cards, { ...filter, [key]: value }).length;

/** Only choices that divide the list: a budget above the dearest sample says nothing. */
export function choices(cards: readonly CardFacts[]) {
  const widest = Math.max(0, ...cards.map((card) => card.width));
  const narrowest = Math.min(Infinity, ...cards.map((card) => card.width));
  const [cheap, dear] = [Math.min(Infinity, ...cards.map((card) => card.price)), Math.max(0, ...cards.map((card) => card.price))];
  return {
    kind: FURNITURE_KINDS.filter((kind) => cards.some((card) => card.kind === kind)),
    width: WIDTHS.filter((width) => width >= narrowest && width < widest),
    budget: BUDGETS.filter((budget) => budget * 1e6 >= cheap && budget * 1e6 < dear),
    style: STYLES.filter((style) => cards.some((card) => card.style === style)),
    color: COLOR_GROUPS.filter((color) => cards.some((card) => card.color === color)),
  };
}
