import { describe, expect, it } from "vitest";
import { buildFurniture, materialCutList, planCutting, samplePriceList } from "@/lib/engine";
import { EXAMPLES, FIRST_CHOICE, SELECTION, savedMoney, savingsOf } from "./savings";

const item = (id: string) => {
  const { spec } = EXAMPLES.find((example) => example.id === id)!;
  const build = buildFurniture(spec);
  expect(build.ok, id).toBe(true);
  return { orderRef: id, cutList: materialCutList(build, SELECTION).cutList, selection: SELECTION, spec };
};
const sheets = (plans: ReturnType<typeof planCutting>) => plans.reduce((sum, { nest }) => sum + nest.sheets.length, 0);

describe("savings calculator", () => {
  it.each([[FIRST_CHOICE], [["A", "B"]], [["F", "G", "H"]], [EXAMPLES.map(({ id }) => id)]] as const)(
    "%s: the numbers are those of the cutting plans", (ids) => {
      const result = savingsOf(ids);
      const separately = ids.reduce((sum, id) => sum + sheets(planCutting([item(id)])), 0);
      const together = planCutting(ids.map(item));
      expect(result.separately).toBe(separately);
      expect(result.shared).toBe(sheets(together));
      expect(result.saved).toBe(separately - sheets(together));
      expect(result.together).toEqual(together);
      expect(result.rows.reduce((sum, row) => sum + row.separately, 0)).toBe(separately);
      for (const { nest } of together) expect(nest.unplaced).toEqual([]);
    });

  it("never loses or doubles a piece", () => {
    const pieces = savingsOf(FIRST_CHOICE).together.flatMap(({ nest }) => nest.sheets.flatMap(({ placements }) => placements.map((p) => p.id)));
    expect(new Set(pieces).size).toBe(pieces.length);
  });

  it("starts with an example that saves something, and says 0 for one order", () => {
    expect(savingsOf(FIRST_CHOICE).saved).toBeGreaterThan(0);
    expect(savingsOf(["C"]).saved).toBe(0);
    expect(savingsOf([])).toMatchObject({ separately: 0, shared: 0, saved: 0, together: [] });
  });

  it("counts money only from saved sheets", () => {
    const prices = samplePriceList();
    const result = savingsOf(FIRST_CHOICE);
    const expected = result.rows.reduce((sum, r) => sum + (r.separately - r.together) * prices.materials[r.material].amount, 0);
    expect(savedMoney(result, prices)).toBe(expected);
  });
});
