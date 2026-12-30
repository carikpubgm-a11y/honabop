import { describe, expect, it } from "vitest";
import { FURNITURE_KINDS, KIND_LIMITS, kindOf, type FurnitureSpec, type KitchenSpec, type TvSpec } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { seeded } from "@/lib/engine/testing";
import { baysOf, limitsOf, spanOf, uprightAfter } from "./bays";
import { place, valueOf, type OptionKey, type Outcome } from "./edit";
import * as kinds from "./kinds";
import { insideText, lookName, variantsOf } from "./words";

const others = FURNITURE_KINDS.filter((kind): kind is keyof typeof KIND_LIMITS => kind !== "wardrobe");
const kitchen = defaultSpec("kitchen") as KitchenSpec;
const sum = (row: { width: number }[]) => row.reduce((total, { width }) => total + width, 0);

describe("outer sizes of every kind", () => {
  it.each(others)("%s: whatever is asked can be built, and a size not reached has a reason", (kind) => {
    const { int } = seeded(kind.length * 97);
    let spec: FurnitureSpec = defaultSpec(kind);
    for (let i = 0; i < 40; i++) {
      const axis = (["width", "height", "depth"] as const)[i % 3]!;
      const { min, max } = KIND_LIMITS[kind][axis];
      const wanted = int(min - 200, max + 300);
      const next = place(spec, { type: "size", axis }, wanted);
      expect(buildFurniture(next.spec).errors, `${axis} ${wanted}`).toEqual([]);
      if (next.spec[axis] !== wanted) expect(next.reason?.message.length).toBeGreaterThan(5);
      spec = next.spec;
    }
  });
});

describe("bays", () => {
  it.each(FURNITURE_KINDS)("%s: they lie side by side inside the piece", (kind) => {
    const spec = defaultSpec(kind);
    const build = buildFurniture(spec);
    const bays = baysOf(build);
    expect(bays.length).toBe(build.sectionWidths.length);
    bays.forEach((bay, i) => expect(bay.x).toBeGreaterThanOrEqual(i === 0 ? 0 : bays[i - 1]!.x + bays[i - 1]!.w));
    const last = bays.at(-1)!;
    expect(last.x + last.w).toBe(spec.width - (kind === "kitchen" ? 0 : 16));
    const { from, to } = spanOf(build);
    expect(from).toBeGreaterThanOrEqual(0);
    expect(to).toBeGreaterThan(from);
    expect(to).toBeLessThanOrEqual(spec.height);
  });
  it("counts both sides where two carcasses meet", () => {
    const wide = place(defaultSpec("walk-in"), { type: "size", axis: "width" }, 3600).spec;
    const bays = baysOf(buildFurniture(wide));
    expect(bays.at(-1)!.x + bays.at(-1)!.w).toBe(3600 - 16);
  });
});

describe("columns", () => {
  it.each(["walk-in", "chest", "tv"] as const)("%s: one more, another kind, one less", (kind) => {
    const start = defaultSpec(kind) as kinds.ColumnSpec;
    const count = kinds.columnsOf(start).length;
    const more = kinds.addColumn(start, 0);
    expect(more.reason).toBeNull();
    expect(kinds.columnsOf(more.spec as kinds.ColumnSpec)).toHaveLength(count + 1);
    const open = kinds.setColumn(start, 1, kind === "walk-in" ? "shelves" : "open");
    expect(buildFurniture(open.spec).ok).toBe(true);
    expect(kinds.columnsOf(open.spec as kinds.ColumnSpec)[1]).toBe(kind === "walk-in" ? "shelves" : "open");
    const less = kinds.removeColumn(more.spec as kinds.ColumnSpec, 0);
    expect(less.spec).toEqual(start);
  });
});

describe("counted choices", () => {
  it.each([
    ["bookcase", "rows", 99],
    ["bookcase", "columns", 99],
    ["bookcase", "closedRows", 9],
    ["chest", "rows", 20],
    ["kitchen", "counterHeight", 2000],
    ["kitchen", "upperDepth", 900],
  ] as const)("%s %s stops where the engine says and tells why", (kind, key: OptionKey, wanted) => {
    const start = defaultSpec(kind);
    const { spec, reason } = place(start, { type: "option", key }, wanted);
    expect(buildFurniture(spec).ok).toBe(true);
    expect(valueOf(spec, { type: "option", key })!).toBeGreaterThanOrEqual(valueOf(start, { type: "option", key })!);
    expect(reason?.message).toBeTruthy();
  });
});

describe("kitchen", () => {
  const adds = ({ spec }: Outcome) => {
    const built = spec as KitchenSpec;
    expect(buildFurniture(built).errors).toEqual([]);
    expect(sum(built.lower)).toBe(built.width);
    if (built.upper.length > 0) expect(sum(built.upper)).toBe(built.width);
    return built;
  };
  it("gives the neighbour what one cabinet loses, above and below alike", () => {
    const next = adds(place(kitchen, { type: "module", row: "lower", module: 0 }, 500));
    expect(next.lower.map((m) => m.width)).toEqual([500, 900, 600, 600, 200]);
    expect(next.upper.map((m) => m.width)).toEqual([500, 900, 600, 600, 200]);
    // A finger on the line between them does the same.
    expect(uprightAfter(kitchen, 0)).toEqual({ type: "module", row: "lower", module: 0 });
  });
  it("does not squeeze an appliance and says so", () => {
    const { spec, reason } = place(kitchen, { type: "module", row: "lower", module: 2 }, 700);
    adds({ spec, reason });
    expect(reason?.message).toBeTruthy();
  });
  it("splits, removes and changes cabinets without losing the sum", () => {
    adds(kinds.splitModule(kitchen, 1));
    for (let i = 0; i < kitchen.lower.length; i++) adds(kinds.removeModule(kitchen, i));
    for (const type of ["door", "drawers", "sink", "hob", "oven", "dishwasher"] as const) for (let i = 0; i < kitchen.lower.length; i++) adds(kinds.setLower(kitchen, i, type));
  });
  it("makes room for an oven", () => {
    const wide = place(defaultSpec("kitchen", { width: 1800 }), { type: "size", axis: "width" }, 2400).spec as KitchenSpec;
    const at = wide.lower.findIndex((m) => m.type === "door" || m.type === "drawers");
    const without = { ...wide, lower: wide.lower.map((m) => (m.type === "oven" ? { ...m, type: "door" as const } : m)) };
    const next = adds(kinds.setLower(without, at, "oven"));
    expect(next.lower[at]).toEqual({ type: "oven", width: 600 });
  });
  it("lives without an upper row and gets it back", () => {
    const low = adds(kinds.setUpperRow(kitchen, false));
    expect([low.upper.length, low.height]).toEqual([0, 870]);
    // The worktop is the top then: both numbers are the same size.
    expect(adds(place(low, { type: "option", key: "counterHeight" }, 900)).height).toBe(900);
    const back = adds(kinds.setUpperRow(low, true));
    expect(back.upper.map((m) => m.width)).toEqual(low.lower.map((m) => m.width));
  });
});

describe("TV wall", () => {
  const low = defaultSpec("tv") as TvSpec;
  it.each(["shelf", "cabinets"] as const)("puts a %s over the screen and takes it away again", (upper) => {
    const high = kinds.setTvUpper(low, upper);
    expect(high.reason).toBeNull();
    expect(buildFurniture(high.spec).ok).toBe(true);
    expect(high.spec.height).toBeGreaterThan(1200);
    expect(kinds.setTvUpper(high.spec as TvSpec, "none").spec).toEqual(low);
  });
});

describe("words", () => {
  it.each(FURNITURE_KINDS)("%s has a short description and at least two looks in every tier", (kind) => {
    const spec = defaultSpec(kind);
    expect(insideText(spec).length).toBeGreaterThan(3);
    for (const tier of ["economy", "medium", "premium"] as const) {
      const list = variantsOf(spec, { tier, variant: 1 });
      expect(list.length).toBeGreaterThanOrEqual(2);
      expect(new Set(list.map((variant) => lookName(spec, { tier, variant }))).size).toBe(list.length);
    }
    expect(limitsOf(spec).width.max).toBeGreaterThan(spec.width);
    expect(kindOf(spec)).toBe(kind);
  });
  it("does not call a chest of drawers doorless, nor offer the same chest twice", () => {
    const chest = defaultSpec("chest");
    expect(lookName(chest, { tier: "economy", variant: 3 })).toBe("Butunlay yogʻoch naqshli");
    expect(variantsOf(chest, { tier: "medium", variant: 1 })).toEqual([1, 2]);
    // What came with a link stays chosen.
    expect(variantsOf(chest, { tier: "medium", variant: 3 })).toEqual([2, 3]);
  });
  it("says repeated things once", () => {
    expect(insideText(defaultSpec("chest"))).toBe("Tortma × 2");
  });
});
