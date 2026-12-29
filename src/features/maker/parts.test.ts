import { describe, expect, it } from "vitest";
import { VARIANTS, type TierSelection, type WardrobeSpec } from "@/lib/contracts";
import { buildWardrobe, materialCutList, planCutting, quote, samplePriceList, specForSelection } from "@/lib/engine";
import { toCsv } from "./csv";
import { builtDifferently, edgeText, numbersByPart, partRows, partsCsv } from "./parts";

const spec: WardrobeSpec = {
  width: 1800, height: 2300, depth: 600, sections: ["shelves", "rail", "drawers"], doors: true, mount: "freestanding",
};

describe("toCsv", () => {
  it("opens in Excel with Uzbek letters, semicolons and decimal commas", () => {
    expect(toCsv([["Boʻyi", 0.4], ["Eni", 1800]])).toBe("\uFEFFBoʻyi;0,4\r\nEni;1800\r\n");
  });
  it.each(["=1+1", "+998901234567", "-5", "@SUM(A1)", "\t=1", "  =HYPERLINK(1)"])("does not let Excel run %s", (value) => {
    expect(toCsv([[value]])).toContain(`'${value}`);
  });
  it("quotes separators, quotes and new lines", () => {
    expect(toCsv([['a;b "c"\nd']])).toBe('\uFEFF"a;b ""c""\nd"\r\n');
    expect(toCsv([["=1;2"]])).toBe("\uFEFF\"'=1;2\"\r\n");
  });
});

describe("part numbers", () => {
  const selections: TierSelection[] = (["economy", "medium", "premium"] as const).flatMap((tier) =>
    ([1, 2, 3] as const).map((variant) => ({ tier, variant })),
  );

  it.each(selections)("every piece on the plan has a row, $tier $variant", (selection) => {
    const build = buildWardrobe(specForSelection(spec, selection));
    const rows = partRows(build, selection);
    const numbers = numbersByPart(rows);
    const plans = planCutting([{ cutList: materialCutList(build, selection).cutList, selection }]);
    const onPlan = new Map<number, number>();
    for (const { material, nest } of plans)
      for (const sheet of nest.sheets)
        for (const piece of sheet.placements) {
          const no = numbers.get(piece.id)!;
          const row = rows[no - 1]!;
          expect(row.material).toBe(material);
          expect([row.item.cutA, row.item.cutB]).toEqual([piece.a, piece.b]);
          onPlan.set(no, (onPlan.get(no) ?? 0) + 1);
        }
    expect([...onPlan].sort((a, b) => a[0] - b[0])).toEqual(rows.filter((r) => r.onPlan).map((r) => [r.no, r.item.qty]));
    expect(rows.some((r) => r.item.name === "door")).toBe(VARIANTS[selection.tier][selection.variant].door !== null);
  });

  it.each([
    { tier: "medium", variant: 3 },
    { tier: "premium", variant: 3 },
  ] satisfies TierSelection[])("mirror and glass doors are ordered at the finished size, $tier", (selection) => {
    const door = partRows(buildWardrobe(spec), selection).find((row) => row.item.name === "door")!;
    expect(door.onPlan).toBe(false);
    expect([door.item.cutA, door.item.cutB]).toEqual([door.item.a, door.item.b]);
    expect(edgeText(door.item.edges)).toBe("yoʻq");
  });

  it("writes one CSV line per row", () => {
    const selection: TierSelection = { tier: "medium", variant: 1 };
    const rows = partRows(buildWardrobe(spec), selection);
    expect(partsCsv([{ number: "X-1001", rows }]).trim().split("\r\n")).toHaveLength(rows.length + 1);
  });
});

describe("edgeText", () => {
  it("groups equal sides", () => {
    expect(edgeText({ a1: 2, a2: 2, b1: 2, b2: 2 })).toBe("4 tomoni × 2 mm");
    expect(edgeText({ a1: 2, a2: 2, b1: 0.4, b2: 0 })).toBe("A: 2 ta × 2 mm, B: 1 ta × 0,4 mm");
    expect(edgeText({ a1: 0.4, a2: 0, b1: 0, b2: 0 })).toBe("A: 1 ta × 0,4 mm");
    expect(edgeText({ a1: 0, a2: 0, b1: 0, b2: 0 })).toBe("yoʻq");
  });
});

describe("drawer liners", () => {
  it("are sawn, numbered and exported like any other part", () => {
    const selection = { tier: "medium", variant: 1 } as const;
    const rows = partRows(buildWardrobe(spec), selection);
    const liner = rows.find((row) => row.item.name === "drawer-liner")!;
    expect(liner).toMatchObject({ name: "Tortma yon taxtasi", material: "ldsp-white", onPlan: true, item: { qty: 2 } });
    expect(partsCsv([{ number: "X-1001", rows }])).toContain(";Tortma yon taxtasi;Oq LDSP;");
  });
});

describe("orders priced by older rules", () => {
  const build = buildWardrobe(spec);
  const selection = { tier: "medium", variant: 1 } as const;
  const agreed = quote(build, samplePriceList(), selection, 5);

  it("notices a different amount of material, not a different price", () => {
    expect(builtDifferently({ quote: agreed, selection }, build)).toBe(false);
    const list = { ...samplePriceList(), laborPercent: 7, confirmed: true };
    list.materials["ldsp-white"].amount *= 2;
    expect(builtDifferently({ quote: quote(build, list, selection), selection }, build)).toBe(false);

    const older = agreed.lines.map((line) => (line.key === "edge" ? { ...line, qty: line.qty - 2.9 } : line));
    expect(builtDifferently({ quote: { ...agreed, lines: older }, selection }, build)).toBe(true);
  });

  it("notices a wardrobe that can no longer be built", () => {
    const refused = buildWardrobe({ ...spec, width: 900, sections: ["drawers", "drawers", "drawers", "shelves"] });
    expect(refused.ok).toBe(false);
    expect(builtDifferently({ quote: agreed, selection }, refused)).toBe(true);
    expect(partRows(refused, selection)).toEqual([]);
  });
});
