import { KIND_LIMITS, LIMITS, type FurnitureKind, type FurnitureSpec, type KitchenSpec, type SpecOf } from "@/lib/contracts";
import { HOOD_WIDTH, MIN_CUPBOARD, OVEN, leastWithUpper, ovenHeight } from "./kinds/kitchen";
import { TV_UPPER, screenSize, tvHeight } from "./kinds/tv";
import { BOARD, split } from "./panels";

const DEFAULTS: { [K in FurnitureKind]: SpecOf<K> } = {
  wardrobe: { width: 1800, height: 2300, depth: 600, sections: ["shelves", "rail", "drawers"], doors: true, mount: "freestanding" },
  "walk-in": { kind: "walk-in", width: 2700, height: 2400, depth: 500, sections: ["rail", "drawers", "shelves", "rail"], mount: "wall-to-wall" },
  chest: { kind: "chest", width: 1200, height: 850, depth: 450, columns: ["drawers", "drawers"], rows: 4, base: "legs", mount: "freestanding" },
  tv: {
    kind: "tv", width: 2400, height: 500, lowHeight: 500, depth: 400, columns: ["drawer", "open", "drawer"], upper: "none", base: "legs", screen: 55, mount: "freestanding",
  },
  bookcase: { kind: "bookcase", width: 1600, height: 2100, depth: 320, columns: 3, rows: 5, closedRows: 1, base: "plinth", mount: "freestanding" },
  desk: { kind: "desk", width: 1400, height: 750, depth: 650, left: "panel", right: "drawers", hutch: false, mount: "freestanding" },
  kitchen: {
    kind: "kitchen", width: 2800, height: 2250, depth: 600, counterHeight: 870, upperDepth: 320, mount: "wall-to-wall",
    lower: [
      { type: "drawers", width: 600 },
      { type: "sink", width: 800 },
      { type: "dishwasher", width: 600 },
      { type: "oven", width: 600 },
      { type: "door", width: 200 },
    ],
    upper: [
      { type: "door", width: 600 },
      { type: "door", width: 800 },
      { type: "door", width: 600 },
      { type: "hood", width: 600 },
      { type: "open", width: 200 },
    ],
  },
};

const clamp = (value: number, { min, max }: { min: number; max: number }) => Math.min(max, Math.max(min, Math.round(value)));
const repeat = <T>(list: readonly T[], count: number): T[] => Array.from({ length: count }, (_, i) => list[i % list.length]!);

/** Inside of the furniture that suits other outer sizes. The sizes of `DEFAULTS` give `DEFAULTS`. */
const FIT: { [K in FurnitureKind]: (spec: SpecOf<K>) => SpecOf<K> } = {
  // 232 mm: drawers behind doors, between their liners.
  wardrobe: (s) => ({ ...s, sections: s.sections.slice(-clamp((s.width - BOARD) / (232 + BOARD) - 0.5, { min: 1, max: 3 })) }),
  "walk-in": (s) => ({ ...s, sections: repeat(s.sections, clamp(s.width / 700, { min: 1, max: 6 })) }),
  chest: (s) => ({
    ...s,
    columns: repeat(s.columns, clamp(s.width / 600, { min: 1, max: 4 })),
    rows: clamp((s.height - 130) / 190, { min: 1, max: 6 }),
  }),
  bookcase: (s) => ({
    ...s,
    columns: clamp(s.width / 550, { min: 1, max: 8 }),
    rows: clamp(s.height / 400, { min: 2, max: 8 }),
    closedRows: s.height < 1200 ? 0 : s.closedRows,
  }),
  desk: (s) => s,
  tv: (s) => {
    const columns = clamp(s.width / 800, { min: 2, max: 5 });
    const screens = [55, 50, 43, 32, 0].filter((inches) => inches === 0 || screenSize(inches).width <= s.width);
    const fitted = {
      ...s,
      columns: Array.from({ length: columns }, (_, i) => (columns > 2 && i === Math.floor(columns / 2) ? ("open" as const) : ("drawer" as const))),
    };
    if (s.height <= KIND_LOW.max) return { ...fitted, upper: "none", lowHeight: s.height, screen: screens[0]! };
    const lowHeight = clamp(s.height - TV_UPPER.shelf.height - 300, { min: KIND_LOW.min, max: 500 });
    const high = { ...fitted, upper: "shelf" as const, lowHeight };
    return { ...high, screen: screens.find((screen) => tvHeight({ ...high, screen }) <= s.height) ?? 0 };
  },
  kitchen: (s) => {
    const low = s.height < leastWithUpper(s.counterHeight);
    const counterHeight = low ? clamp(s.height, { min: ovenHeight, max: 950 }) : s.counterHeight;
    const lower = s.width === DEFAULTS.kitchen.width ? s.lower : lowerRow(s.width);
    const upper = s.width === DEFAULTS.kitchen.width ? s.upper : lower.map(({ type, width }) => ({ type: type === "oven" && width >= HOOD_WIDTH ? ("hood" as const) : ("door" as const), width }));
    return low ? { ...s, height: counterHeight, counterHeight, lower, upper: [] } : { ...s, lower, upper };
  },
};
const KIND_LOW = { min: 250, max: 700 } as const;

/** A sink and an oven first, then drawers and a dishwasher, the rest is plain cupboards. */
function lowerRow(width: number): KitchenSpec["lower"] {
  const row: KitchenSpec["lower"] = [{ type: "sink", width: 600 }, { type: "oven", width: OVEN.width }];
  let rest = width - 1200;
  if (rest >= 600) {
    row.unshift({ type: "drawers", width: 600 });
    rest -= 600;
  }
  if (rest >= 600) {
    row.splice(2, 0, { type: "dishwasher", width: 600 });
    rest -= 600;
  }
  if (rest < MIN_CUPBOARD) row.find((m) => m.type === "sink")!.width += rest;
  else for (const w of split(rest, Math.ceil(rest / 600))) row.push({ type: "door", width: w });
  return row;
}

/**
 * A sensible first design. Asked for other outer sizes, the inside is chosen
 * anew so that it can be made. Heights between a low and a full kitchen do not
 * exist: such an order becomes a kitchen without an upper row.
 */
export function defaultSpec(kind: FurnitureKind, size: { width?: number; height?: number; depth?: number } = {}): FurnitureSpec {
  const spec = DEFAULTS[kind];
  const limits = kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind];
  const sized = {
    ...structuredClone(spec),
    width: clamp(size.width ?? spec.width, limits.width),
    height: clamp(size.height ?? spec.height, limits.height),
    depth: clamp(size.depth ?? spec.depth, limits.depth),
  };
  return (FIT[kind] as (spec: FurnitureSpec) => FurnitureSpec)(sized as FurnitureSpec);
}
