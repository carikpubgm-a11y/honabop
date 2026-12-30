import { describe, expect, it } from "vitest";
import { TIERS, quoteSchema, priceListSchema, type PriceList, type TierSelection, type VariantIndex } from "@/lib/contracts";
import { addWorkingDays, buildWardrobe, materialCutList, planCutting, quote, samplePriceList, specForSelection } from "./index";
import { anySpec, seeded, typicalSpec, type Random } from "./testing";

const VARIANTS: VariantIndex[] = [1, 2, 3];
const SELECTIONS: TierSelection[] = TIERS.flatMap((tier) => VARIANTS.map((variant) => ({ tier, variant })));

/** The sample list with every price shifted, so that nothing is a round number. */
function randomPrices({ int }: Random): PriceList {
  const list = JSON.parse(JSON.stringify(samplePriceList()), (key, value) =>
    key === "amount" ? value + int(1, 9_999) : value,
  ) as PriceList;
  return { ...list, laborPercent: int(0, 120), confirmed: true };
}

describe("quote", () => {
  it("lines add up exactly to the total, for random orders in all nine variants", () => {
    const random = seeded(21);
    let quoted = 0;
    while (quoted < 250) {
      const build = buildWardrobe(anySpec(random));
      if (!build.ok) continue;
      quoted++;
      const prices = randomPrices(random);
      for (const selection of SELECTIONS) {
        const result = quote(build, prices, selection, 3);
        quoteSchema.parse(result);
        expect(result.total).toBe(result.lines.reduce((sum, line) => sum + line.amount, 0));
        expect(result.lines.every((line) => Number.isInteger(line.amount))).toBe(true);
      }
    }
  });

  it("materialCutList and quote agree on edge metres, area and sheets in all nine variants", () => {
    const random = seeded(41);
    let checked = 0;
    while (checked < 100) {
      const build = buildWardrobe(anySpec(random));
      if (!build.ok) continue;
      checked++;
      for (const selection of SELECTIONS) {
        const { cutList, edgeMm } = materialCutList(build, selection);
        const { lines, sheetCount } = quote(build, samplePriceList(), selection);
        expect(lines.find((l) => l.key === "edge")!.qty).toBe((edgeMm.body + edgeMm.front) / 1000);
        const area = cutList.filter((c) => c.role === "door").reduce((s, c) => s + c.cutA * c.cutB * c.qty, 0) / 1e6;
        const sold = lines.find((l) => l.key === "area");
        if (sold) expect(sold.qty).toBe(area);
        const plans = planCutting([{ cutList, selection }]);
        expect(plans.reduce((s, p) => s + p.nest.sheets.length, 0)).toBe(sheetCount);
      }
    }
  });

  it.each([["medium"], ["premium"]] as const)("%s 3: bought doors come at finished size, without banding", (tier) => {
    const build = buildWardrobe({ ...typicalSpec(seeded(1)), sections: ["drawers", "rail"] });
    const { cutList, edgeMm } = materialCutList(build, { tier, variant: 3 });
    const door = cutList.find((c) => c.role === "door")!;
    expect(door).toMatchObject({ cutA: door.a, cutB: door.b, edges: { a1: 0, a2: 0, b1: 0, b2: 0 } });
    const drawer = cutList.find((c) => c.name === "drawer-front")!;
    expect(drawer).toMatchObject({ cutA: drawer.a - 4, cutB: drawer.b - 4 });
    expect(edgeMm.body).toBe(build.edgeMm.body);
    expect(edgeMm.front).toBeLessThan(build.edgeMm.front);
    // Sheet doors stay as built, and the build itself is untouched.
    expect(materialCutList(build, { tier, variant: 1 })).toEqual({ cutList: build.cutList, edgeMm: build.edgeMm });
    // An unadapted list gives the same plan.
    const selection = { tier, variant: 3 } as const;
    expect(planCutting([{ cutList: build.cutList, selection }])).toEqual(planCutting([{ cutList, selection }]));
  });

  it("quotes nine variants from one build, the open one without doors", () => {
    const build = buildWardrobe(typicalSpec(seeded(1)));
    const open: TierSelection = { tier: "economy", variant: 3 };
    expect(quote(build, samplePriceList(), open)).toEqual(
      quote(buildWardrobe(specForSelection(build.spec, open)), samplePriceList(), open),
    );
    expect(specForSelection(build.spec, open).doors).toBe(false);
    expect(specForSelection(build.spec, { tier: "premium", variant: 3 }).doors).toBe(true);
  });

  it("sells mirror doors by area, without banding", () => {
    const build = buildWardrobe(typicalSpec(seeded(1)));
    const lines = quote(build, samplePriceList(), { tier: "medium", variant: 3 }).lines;
    const doors = build.cutList.filter((c) => c.role === "door");
    const m2 = doors.reduce((s, c) => s + c.a * c.b * c.qty, 0) / 1e6;
    expect(lines.find((l) => l.key === "area")).toMatchObject({ material: "mirror", qty: m2, amount: Math.round(m2 * 320_000) });
    const edge = (variant: VariantIndex) =>
      quote(build, samplePriceList(), { tier: "medium", variant }).lines.find((l) => l.key === "edge")!.qty;
    expect(edge(1) - edge(3)).toBeCloseTo(doors.reduce((s, c) => s + 2 * (c.a + c.b) * c.qty, 0) / 1000, 6);
  });

  // Variant 3 is checked on typical sizes only: on a tiny wardrobe the grained body of
  // economy 3 may need one sheet more than the plain white body of medium 3.
  it.each([
    ["any size, variants 1 and 2", anySpec, [1, 2]],
    ["typical size, all variants", typicalSpec, VARIANTS],
  ] as const)("sample prices: economy < medium < premium with doors (%s)", (_, generate, variants) => {
    const random = seeded(31);
    for (let i = 0; i < 150; i++) {
      const build = buildWardrobe({ ...generate(random), doors: true });
      if (!build.ok) continue;
      for (const variant of variants) {
        const [economy, medium, premium] = TIERS.map((tier) => quote(build, samplePriceList(), { tier, variant }).total);
        expect(economy).toBeLessThan(medium!);
        expect(medium).toBeLessThan(premium!);
      }
    }
  });

  it("marks sample prices and adds the queue to the lead time", () => {
    const list = samplePriceList();
    priceListSchema.parse(list);
    expect(list.confirmed).toBe(false);
    const entries = [...Object.values(list.materials), ...Object.values(list.hardware).flatMap(Object.values), list.rail, list.cutting];
    expect(entries.every((e) => e.updatedAt === null && e.supplier === "" && e.amount > 0)).toBe(true);
    const build = buildWardrobe(typicalSpec(seeded(1)));
    expect(quote(build, list, { tier: "economy", variant: 1 })).toMatchObject({ isSample: true, leadDays: 7 });
    expect(quote(build, { ...list, confirmed: true }, { tier: "premium", variant: 1 }, 4)).toMatchObject({ isSample: false, leadDays: 19 });
  });

  it("gives an impossible order no price", () => {
    const build = buildWardrobe({ ...typicalSpec(seeded(1)), width: 10 });
    expect(quote(build, samplePriceList(), { tier: "economy", variant: 1 })).toMatchObject({ lines: [], total: 0 });
  });
});

describe("addWorkingDays", () => {
  it.each([
    ["2026-12-29", 0, "2026-12-29"],
    ["2026-12-29", 1, "2026-12-30"],
    ["2026-12-29", 7, "2027-01-06"],
    ["2026-12-26", 1, "2026-12-28"],
    ["2026-12-27", 1, "2026-12-28"],
    ["2028-02-28", 1, "2028-02-29"],
  ])("%s + %i = %s", (from, days, expected) => {
    expect(addWorkingDays(from, days)).toBe(expected);
  });
});
