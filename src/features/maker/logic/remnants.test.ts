import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import { DEFAULT_SHEET, MATERIALS, type MaterialId, type NestPlacement, type Remnant, type Sheet } from "@/lib/contracts";
import { buildFurniture, materialCutList, nestSheets, planCutting } from "@/lib/engine";
import { OFFCUT_MIN, newOffcuts, offcutsOf, planWithRemnants, restoreShelf, updateShelf, type RemnantPlan } from "./remnants";

function random(seed: number) {
  let state = seed;
  return (from: number, to: number) => from + ((state = (state * 48271) % 2147483647) % (to - from + 1));
}

type Rect = { x: number; y: number; w: number; h: number };
/** Two things on one sheet need a blade between them. */
const apart = (p: Rect, q: Rect, kerf: number) => p.x + p.w + kerf <= q.x || q.x + q.w + kerf <= p.x || p.y + p.h + kerf <= q.y || q.y + q.h + kerf <= p.y;

function checkSheet({ length, width, trim, kerf }: Sheet, placements: NestPlacement[], offcuts: Rect[]) {
  const all: Rect[] = [...placements, ...offcuts];
  for (const [i, p] of all.entries()) {
    expect(p.x).toBeGreaterThanOrEqual(trim);
    expect(p.y).toBeGreaterThanOrEqual(trim);
    expect(p.x + p.w).toBeLessThanOrEqual(length - trim);
    expect(p.y + p.h).toBeLessThanOrEqual(width - trim);
    for (const q of all.slice(i + 1)) if (!apart(p, q, kerf)) throw new Error(`overlap: ${JSON.stringify([p, q])}`);
  }
  for (const { w, h } of offcuts) {
    expect(Math.max(w, h)).toBeGreaterThanOrEqual(OFFCUT_MIN.long);
    expect(Math.min(w, h)).toBeGreaterThanOrEqual(OFFCUT_MIN.short);
  }
}

function checkPlan(plan: RemnantPlan, wanted: { id: string; a: number; b: number }[]) {
  const cuts = [...plan.nest.sheets.map(({ placements }) => ({ sheet: plan.nest.sheet, placements })), ...plan.fromShelf];
  const placed = cuts.flatMap(({ placements }) => placements);
  expect(placed.map(({ id, a, b }) => `${id} ${a} ${b}`).sort()).toEqual(wanted.map(({ id, a, b }) => `${id} ${a} ${b}`).sort());
  if (MATERIALS[plan.material].grain) expect(placed.every((p) => !p.rotated && p.w === p.a)).toBe(true);
  for (const { sheet, placements } of cuts) checkSheet(sheet, placements, offcutsOf(sheet, placements));
}

const remnant = (id: string, material: MaterialId, a: number, b: number, qty = 1): Remnant => ({ id, material, a, b, qty, note: "", createdAt: "2026-12-30T08:00:00.000Z" });

describe("offcuts", () => {
  it("leaves the whole strip next to one row of parts", () => {
    const sheet = { length: 1000, width: 1000, trim: 0, kerf: 4 };
    const { sheets } = nestSheets([{ id: "1", label: "", a: 1000, b: 300 }], sheet);
    expect(offcutsOf(sheet, sheets[0]!.placements)).toEqual([{ x: 0, y: 304, w: 1000, h: 696 }]);
  });

  it("does not offer a piece the blade would eat", () => {
    const sheet = { length: 1000, width: 500, trim: 0, kerf: 4 };
    const { sheets } = nestSheets([{ id: "1", label: "", a: 1000, b: 298 }], sheet);
    expect(offcutsOf(sheet, sheets[0]!.placements)).toEqual([]);
  });
});

describe("cutting with remnants", () => {
  it("places every part exactly once, without overlaps, in 300 random jobs", () => {
    const next = random(20261230);
    let used = 0;
    for (let run = 0; run < 300; run++) {
      const material: MaterialId = run % 2 ? "ldsp-oak" : "ldsp-white";
      const wanted = Array.from({ length: next(3, 22) }, (_, i) => ({ id: `p${i}`, label: "", a: next(120, 2400), b: next(80, 1100) }));
      const nest = nestSheets(wanted, DEFAULT_SHEET, { allowRotation: !MATERIALS[material].grain });
      const shelf = Array.from({ length: next(1, 4) }, (_, i) => remnant(`r${i}`, material, next(400, 2400), next(200, 1200), next(1, 2)));
      const [plan] = planWithRemnants([{ material, nest }], shelf);
      checkPlan(plan!, wanted);
      expect(plan!.nest.sheets.length).toBeLessThanOrEqual(nest.sheets.length);
      if (plan!.fromShelf.length) {
        used++;
        expect(plan!.nest.sheets.length).toBeLessThan(nest.sheets.length);
        for (const { id, qty } of shelf) expect(plan!.fromShelf.filter((cut) => cut.remnant.id === id).length).toBeLessThanOrEqual(qty);
      }
    }
    // The test means nothing if the shelf is never used.
    expect(used).toBeGreaterThan(40);
  });

  it("saves a sheet for two real orders with one oak board", () => {
    const items = ["eman-yotoqxona-shkafi", "mat-yashil-shkaf"].map((slug) => {
      const { spec, selection } = samples.find((s) => s.slug === slug)!;
      return { cutList: materialCutList(buildFurniture(spec), selection).cutList, selection, spec };
    });
    const plans = planCutting(items);
    const withShelf = planWithRemnants(plans, [remnant("r1", "ldsp-oak", 2300, 800), remnant("r2", "ldsp-white", 500, 300)], 1500);
    const sheets = (list: { nest: { sheets: unknown[] } }[]) => list.reduce((sum, { nest }) => sum + nest.sheets.length, 0);
    expect(sheets(withShelf)).toBe(sheets(plans) - 1);
    expect(withShelf.flatMap((p) => p.fromShelf.map((cut) => cut.remnant.id))).toEqual(["r1"]);
    withShelf.forEach((plan, i) => checkPlan(plan, plans[i]!.nest.sheets.flatMap((s) => s.placements)));
    expect(newOffcuts(withShelf).length).toBeGreaterThan(0);
  });

  it("never offers a board of another material", () => {
    const nest = nestSheets([{ id: "1", label: "", a: 500, b: 300 }], DEFAULT_SHEET);
    expect(planWithRemnants([{ material: "ldsp-white", nest }], [remnant("r1", "ldsp-oak", 2000, 1000)])[0]!.fromShelf).toEqual([]);
  });
});

describe("the shelf after cutting", () => {
  function shelf(list: Remnant[]) {
    let next = 100;
    return {
      list,
      listRemnants: async () => [...list],
      saveRemnant: async (r: Omit<Remnant, "id" | "createdAt"> & { id?: string }) => {
        const saved = { ...r, id: r.id ?? `n${next++}`, createdAt: "2026-12-30T08:00:00.000Z" };
        const at = list.findIndex((old) => old.id === saved.id);
        if (at < 0) list.push(saved);
        else list[at] = saved;
        return saved;
      },
      deleteRemnant: async (id: string) => void list.splice(list.findIndex((r) => r.id === id), 1),
    };
  }

  it("takes the used ones and adds the new ones", async () => {
    const one = remnant("a", "ldsp-white", 900, 500, 3);
    const two = remnant("b", "ldsp-white", 1200, 500);
    const store = shelf([one, two]);
    await updateShelf(store, [one, one, two], [{ material: "ldsp-white", a: 700, b: 400, qty: 2 }], "X-1001");
    expect(store.list.map(({ id, a, qty, note }) => [id, a, qty, note])).toEqual([["a", 900, 1, ""], ["n100", 700, 2, "X-1001"]]);
  });

  it("keeps what another window changed meanwhile", async () => {
    const store = shelf([remnant("a", "ldsp-white", 900, 500, 5)]);
    await updateShelf(store, [remnant("a", "ldsp-white", 900, 500, 2), remnant("gone", "ldsp-white", 900, 500)], [], "");
    expect(store.list[0]!.qty).toBe(4);
  });

  it("puts everything back, also a piece that was used up", async () => {
    const one = remnant("a", "ldsp-white", 900, 500, 3);
    const two = remnant("b", "ldsp-oak", 1200, 500);
    const store = shelf([one, two]);
    const added = await updateShelf(store, [one, one, two], [{ material: "ldsp-white", a: 700, b: 400, qty: 2 }], "X-1001");
    expect(await restoreShelf(store, [one, one, two], added)).toBe(true);
    expect(store.list.map(({ material, a, b, qty }) => [material, a, b, qty])).toEqual([["ldsp-white", 900, 500, 3], ["ldsp-oak", 1200, 500, 1]]);
  });

  it("touches nothing when the new pieces are already used", async () => {
    const one = remnant("a", "ldsp-white", 900, 500, 3);
    const store = shelf([one]);
    const added = await updateShelf(store, [one], [{ material: "ldsp-white", a: 700, b: 400, qty: 2 }], "X-1001");
    await updateShelf(store, [added[0]!], [], "");
    const before = JSON.stringify(store.list);
    expect(await restoreShelf(store, [one], added)).toBe(false);
    expect(JSON.stringify(store.list)).toBe(before);
  });
});
