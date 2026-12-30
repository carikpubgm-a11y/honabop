import { MATERIALS, type BuildResult, type CutItem, type Edges, type MaterialId, type Order, type Quote, type TierSelection } from "@/lib/contracts";
import { materialCutList, quote, samplePriceList } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { toCsv } from "./csv";
import { formatDecimal, materialOf } from "./describe";

const text = t.maker.parts;

export interface PartRow {
  /** The same number is written on the cutting plan. */
  no: number;
  item: CutItem;
  name: string;
  material: MaterialId;
  /** false: mirror, glass and HDF are not on the plan. */
  onPlan: boolean;
}

/** Rows of one material stay together: this is the order they are sawn in. */
export function partRows(build: BuildResult, selection: TierSelection): PartRow[] {
  const rows = materialCutList(build, selection).cutList.map((item) => {
    const material = materialOf(item.role, selection);
    return { item, name: t.engine.parts[item.name], material, onPlan: MATERIALS[material].unit === "sheet" };
  });
  const materials = [...new Set(rows.map((row) => row.material))].sort(
    (a, b) => Number(MATERIALS[b].unit === "sheet") - Number(MATERIALS[a].unit === "sheet"),
  );
  return materials.flatMap((material) => rows.filter((row) => row.material === material)).map((row, i) => ({ no: i + 1, ...row }));
}

/** How much of everything was counted. Prices and the labour percent change without the wardrobe changing. */
const quantities = ({ lines }: Quote) =>
  lines
    .filter((line) => line.key !== "labor")
    .map(({ key, material, qty }) => `${key}/${material}/${qty}`)
    .sort()
    .join();

/**
 * Parts are always built by today's rules, the price is the one agreed on. True
 * when an older order was priced from a different set of parts.
 */
export const builtDifferently = ({ quote: agreed, selection }: Pick<Order, "quote" | "selection">, build: BuildResult) =>
  quantities(agreed) !== quantities(quote(build, samplePriceList(), selection));

/** Part id to its number in the table. */
export const numbersByPart = (rows: PartRow[]) =>
  new Map(rows.flatMap(({ no, item }) => item.partIds.map((id) => [id, no] as const)));

export const pairText = (a: number, b: number) => `${formatNumber(a)} × ${formatNumber(b)}`;

export const grainText = (material: MaterialId) => (MATERIALS[material].grain ? text.alongA : text.noGrain);

/** "A: 2 ta × 2 mm, B: 1 ta × 0,4 mm" */
export function edgeText({ a1, a2, b1, b2 }: Edges): string {
  if (a1 > 0 && a1 === a2 && a1 === b1 && a1 === b2) return text.allSides(formatDecimal(a1));
  const side = (name: string, [first, second]: [number, number]) => {
    const thicknesses = [...new Set([first, second])].filter((mm) => mm > 0);
    return thicknesses.map((mm) => text.edgeSides(name, first === second ? 2 : 1, formatDecimal(mm)));
  };
  return [...side(text.sideA, [a1, a2]), ...side(text.sideB, [b1, b2])].join(", ") || text.noEdge;
}

export function partsCsv(orders: { number: string; rows: PartRow[] }[]): string {
  const h = text.csvHeader;
  return toCsv([
    [h.order, h.no, h.name, h.material, h.a, h.b, h.cutA, h.cutB, h.qty, h.a1, h.a2, h.b1, h.b2, h.grain],
    ...orders.flatMap(({ number, rows }) =>
      rows.map(({ no, name, material, item }) => [
        number, no, name, t.engine.materials[material], item.a, item.b, item.cutA, item.cutB, item.qty,
        item.edges.a1, item.edges.a2, item.edges.b1, item.edges.b2, grainText(material),
      ]),
    ),
  ]);
}
