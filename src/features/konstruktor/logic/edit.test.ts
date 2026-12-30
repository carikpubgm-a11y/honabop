import { describe, expect, it } from "vitest";
import { isWardrobe, type WardrobeSpec } from "@/lib/contracts";
import { buildFurniture, defaultSpec } from "@/lib/engine";
import { anyInterior, anySpec, randomKind, seeded } from "@/lib/engine/testing";
import * as edit from "./edit";
import { commit, redo, settle, startHistory, undo } from "./history";

const start = defaultSpec("wardrobe") as WardrobeSpec;
const { place, valueOf } = edit;

describe("place", () => {
  it("moves a divider and keeps the whole width", () => {
    const { spec, reason } = place(start, { type: "section", section: 0 }, 700);
    expect(reason).toBeNull();
    expect(edit.insideOf(spec)!.widths).toEqual([700, 458, 578]);
    // The last section moves the divider on its left.
    expect(edit.insideOf(place(start, { type: "section", section: 2 }, 700).spec)!.widths).toEqual([579, 457, 700]);
  });

  it("moves one shelf and leaves the others", () => {
    const { spec, reason } = place(start, { type: "shelf", section: 0, shelf: 1 }, 800);
    expect(reason).toBeNull();
    expect(edit.insideOf(spec)!.shelves).toEqual([[351, 800, 1086, 1453, 1820], [1872], [1148, 1495, 1841]]);
  });

  it("stops at the last place that can be built and says why", () => {
    const wide = place(start, { type: "section", section: 0 }, 5000);
    expect(edit.insideOf(wide.spec)!.widths).toEqual([958, 200, 578]);
    expect(wide.reason).toMatchObject({ code: "interior", section: 1 });
    expect(wide.reason!.message).toMatch(/2-boʻlim/);
    // 100 mm of air above the shelf below.
    const low = place(start, { type: "shelf", section: 0, shelf: 1 }, 0);
    expect(valueOf(low.spec, { type: "shelf", section: 0, shelf: 1 })).toBe(351 + 16 + 100);
    expect(low.reason).not.toBeNull();
  });

  it("explains an outer size out of range", () => {
    const { spec, reason } = place(start, { type: "size", axis: "width" }, 9000);
    expect(spec.width).toBe(2740);
    expect(reason?.code).toBe("width-range");
  });

  it("a drag in many steps, the arrow keys and one typed number end in the same wardrobe", () => {
    const random = seeded(77);
    for (let round = 0; round < 60; round++) {
      const section = random.int(0, 2);
      const target: edit.Target = random.next() < 0.5 ? { type: "section", section } : { type: "shelf", section, shelf: 0 };
      const from = valueOf(start, target)!;
      const to = from + random.int(-15, 15) * 10;
      const typed = place(start, target, to);
      let dragged = start;
      for (let step = 1; step <= 7; step++) dragged = place(start, target, from + ((to - from) * step) / 7).spec;
      let keyed = start;
      for (let at = from; at !== to; ) keyed = place(keyed, target, (at += Math.sign(to - from) * 10)).spec;
      expect(dragged).toEqual(typed.spec);
      if (!typed.reason) expect(keyed).toEqual(typed.spec);
    }
  });
});

it("nothing done by hand ever leaves a wardrobe that cannot be built", { timeout: 30_000 }, () => {
  const random = seeded(4242);
  const { int, next } = random;
  let [changed, stopped, silent] = [0, 0, 0];
  for (let round = 0; round < 60; round++) {
    let spec = anySpec(random);
    if (next() < 0.5) spec = { ...spec, interior: anyInterior(random, spec) };
    if (!buildFurniture(spec).ok) continue;
    for (let step = 0; step < 15; step++) {
      const section = int(0, spec.sections.length - 1);
      const shelves = edit.insideOf(spec)!.shelves[section]!.length;
      const actions: (() => edit.Outcome)[] = [
        () => place(spec, { type: "size", axis: (["width", "height", "depth"] as const)[int(0, 2)]! }, int(200, 3000)),
        () => place(spec, { type: "section", section }, int(-100, 1500)),
        () => place(spec, { type: "shelf", section, shelf: int(0, Math.max(0, shelves - 1)) }, int(-100, 2800)),
        () => edit.setSectionKind(spec, section, randomKind(random)),
        () => edit.splitSection(spec, section),
        () => edit.removeSection(spec, section),
        () => edit.addShelf(spec, section),
        () => (shelves ? edit.removeShelf(spec, section, int(0, shelves - 1)) : { spec, reason: null }),
        () => (spec.sections[section] === "drawers" ? edit.setDrawers(spec, section, int(1, 8)) : { spec, reason: null }),
        () => edit.evenShelves(spec, section),
        () => edit.evenWidths(spec),
      ];
      const { spec: after, reason } = actions[int(0, actions.length - 1)]!();
      expect(buildFurniture(after).errors).toEqual([]);
      if (reason) stopped++;
      else if (after === spec) silent++;
      else changed++;
      if (isWardrobe(after)) spec = after;
    }
  }
  expect(changed).toBeGreaterThan(200);
  expect(stopped).toBeGreaterThan(50);
  expect(silent).toBeLessThan(changed);
});

describe("sections", () => {
  it("halves the chosen one and gives it back", () => {
    const custom = place(start, { type: "section", section: 0 }, 700).spec;
    const more = edit.splitSection(custom, 0).spec;
    expect(more.sections).toEqual(["shelves", "shelves", "rail", "drawers"]);
    expect(more.interior?.widths).toEqual([342, 342, 458, 578]);
    expect(edit.removeSection(more, 1).spec.interior?.widths).toEqual([700, 458, 578]);
  });
  it("an untouched wardrobe stays without hand-made sizes", () => {
    expect(edit.removeSection(edit.splitSection(start, 0).spec, 1).spec).toEqual(start);
    expect(edit.evenWidths(place(start, { type: "section", section: 0 }, 700).spec).spec).toEqual(start);
  });
  it("keeps the hand-made proportions in another outer width", () => {
    const custom = place(start, { type: "section", section: 0 }, 700).spec;
    const wider = place(custom, { type: "size", axis: "width" }, 2000).spec;
    const { widths } = edit.insideOf(wider)!;
    expect(widths.reduce((a, b) => a + b, 0)).toBe(2000 - 4 * 16);
    expect(widths[0]! / widths[1]!).toBeCloseTo(700 / 458, 2);
  });
  it("keeps shelves where they are when the wardrobe gets lower", () => {
    const custom = place(start, { type: "shelf", section: 0, shelf: 0 }, 400).spec;
    const lower = place(custom, { type: "size", axis: "height" }, 1500).spec;
    expect(edit.insideOf(lower)!.shelves[0]).toEqual([400, 718, 1086]);
  });
  it("free gaps add up to the height", () => {
    const gaps = edit.freeGaps(start, 2);
    expect(gaps).toHaveLength(5);
    expect(gaps[0]).toEqual({ from: 0, to: 802, drawers: true });
    expect(gaps.at(-1)!.to).toBe(edit.insideHeight(start));
  });
});

describe("history", () => {
  it("goes back to exactly the same state, step by step", () => {
    let history = startHistory(start);
    const states = [start];
    for (const width of [1900, 2000, 1500]) {
      const next = place(history.present, { type: "size", axis: "width" }, width).spec;
      history = commit(history, next);
      states.push(next);
    }
    for (const expected of states.slice(0, -1).reverse()) {
      history = undo(history);
      expect(history.present).toBe(expected);
    }
    expect(undo(history).present).toBe(start);
    for (const expected of states.slice(1)) {
      history = redo(history);
      expect(history.present).toBe(expected);
    }
  });
  it("undoes one drag at once, two drags one after another", () => {
    let history = startHistory(0);
    for (const x of [1, 2, 3]) history = commit(history, x, "drag");
    history = settle(history);
    for (const x of [4, 5]) history = commit(history, x, "drag");
    expect(undo(history).present).toBe(3);
    expect(undo(undo(history)).present).toBe(0);
    expect(commit(undo(history), 9).future).toEqual([]);
  });
});
