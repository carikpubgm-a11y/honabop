import { describe, expect, it } from "vitest";
import { furnitureSpecSchema, quoteSchema, type FurnitureKind, type TierSelection } from "@/lib/contracts";
import { hardwareDefect, partsDefect, sheetDefect, sizeDefect } from "../checks";
import { buildFurniture, defaultSpec, drillHoles, materialCutList, numberParts, planCutting, quote, readyKinds, samplePriceList } from "../index";
import { ANY_ORDER, anyRules, seeded } from "../testing";

const SELECTIONS: TierSelection[] = [
  { tier: "economy", variant: 3 },
  { tier: "medium", variant: 3 },
  { tier: "premium", variant: 1 },
];

/** What every kind must pass before it may take orders: see `readyKinds`. */
export function kindSuite(kind: Exclude<FurnitureKind, "wardrobe">, { accepted: least }: { accepted: number }) {
  describe(`random orders: ${kind}`, () => {
    // 10 000 orders in four parts, so that none comes near the time limit on a slow machine.
    it.each([4242, 5242, 6242, 7242])("2 500 from %i: exact size, nothing overlaps, nothing is loose, no face is pierced, refusals say why", (seed) => {
      const random = seeded(seed);
      const defects: unknown[] = [];
      let accepted = 0;
      for (let i = 0; i < 2_500; i++) {
        const spec = ANY_ORDER[kind](random);
        const build = buildFurniture(spec);
        if (!build.ok) {
          const bad = build.errors.length === 0 || build.parts.length > 0 || build.errors.some((e) => !e.message || !e.fix);
          // A fastener without room means that the rules of the kind are wrong, not the order.
          if (bad || build.errors.some((e) => e.code === "interior" || e.code === "part-too-big")) defects.push({ spec, errors: build.errors });
          continue;
        }
        accepted++;
        const found = partsDefect(build) ?? sizeDefect(build) ?? sheetDefect(build) ?? hardwareDefect(build);
        if (found) defects.push({ spec, found });
      }
      expect(defects.slice(0, 5)).toEqual([]);
      expect(accepted).toBeGreaterThan(least / 4);
    });

    it("holds under any rules a maker can set, or says what has no room", () => {
      const random = seeded(4243);
      const defects: unknown[] = [];
      let [accepted, refused] = [0, 0];
      for (let i = 0; i < 800; i++) {
        const [spec, rules] = [ANY_ORDER[kind](random), anyRules(random)];
        const build = buildFurniture(spec, rules);
        if (build.errors.some((e) => e.code === "interior")) refused++;
        if (!build.ok) continue;
        accepted++;
        const found = hardwareDefect(build);
        if (found) defects.push({ spec, rules, found });
      }
      expect(defects.slice(0, 3)).toEqual([]);
      expect(refused).toBeLessThanOrEqual(accepted / 50);
    });

    it("has a price, a cutting plan and numbers in every variant", () => {
      const random = seeded(4244);
      let checked = 0;
      while (checked < 60) {
        const build = buildFurniture(ANY_ORDER[kind](random));
        if (!build.ok) continue;
        checked++;
        for (const selection of SELECTIONS) {
          const price = quoteSchema.parse(quote(build, samplePriceList(), selection));
          expect(price.total).toBe(price.lines.reduce((sum, line) => sum + line.amount, 0));
          expect(price.isSample).toBe(true);
          const { cutList } = materialCutList(build, selection);
          const plans = planCutting([{ cutList, selection, spec: build.spec }]);
          expect(plans.reduce((sum, p) => sum + p.nest.sheets.length, 0)).toBe(price.sheetCount);
          expect(plans.flatMap((p) => p.nest.unplaced)).toEqual([]);
          const rows = numberParts(build, selection, plans);
          expect(rows.reduce((sum, row) => sum + row.qty, 0)).toBe(build.parts.length);
          const fittings = build.hardwareItems.filter((i) => i.type === "leg" || i.type === "wall-bracket").reduce((sum, i) => sum + i.qty, 0);
          expect(price.lines.find((l) => l.key === "fittings")?.qty ?? 0).toBe(fittings);
        }
      }
    });

    it("the first design is possible, also at the smallest and largest size asked for", () => {
      expect(readyKinds).toContain(kind);
      for (const size of [{}, { width: 1 }, { width: 99_999 }, { height: 1 }, { height: 99_999 }, { depth: 1 }, { depth: 99_999 }, { width: 1777, height: 1111, depth: 444 }]) {
        const spec = defaultSpec(kind, size);
        expect(furnitureSpecSchema.safeParse(spec).success).toBe(true);
        expect(buildFurniture(spec).errors, JSON.stringify(spec)).toEqual([]);
      }
    });

    it("broken input is explained, never thrown", () => {
      for (const patch of [{ width: NaN }, { height: "1" }, { depth: undefined }, { width: 1.5 }, { mount: 3 }]) {
        const { ok, errors } = buildFurniture({ ...defaultSpec(kind), ...patch } as never);
        expect(ok).toBe(false);
        expect(errors.every((e) => e.message && e.fix)).toBe(true);
      }
    });

    it("standing boards and fronts have upright grain", () => {
      const random = seeded(11);
      for (let i = 0; i < 60; i++) {
        const { parts } = buildFurniture(ANY_ORDER[kind](random));
        expect(parts.filter((p) => ["side", "divider", "door", "drawer-front"].includes(p.name) && p.grain !== "y" && p.d >= p.h)).toEqual([]);
      }
    });

    it("counts one order, holes included, in less than 20 ms", () => {
      const spec = defaultSpec(kind);
      for (let i = 0; i < 5; i++) drillHoles(buildFurniture(spec));
      const start = performance.now();
      for (let i = 0; i < 10; i++) drillHoles(buildFurniture(spec));
      expect((performance.now() - start) / 10).toBeLessThan(20);
    });
  });
}
