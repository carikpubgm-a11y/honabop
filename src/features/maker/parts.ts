import {
  MATERIALS,
  type Edges,
  type FurnitureBuild,
  type MaterialId,
  type NumberedPart,
  type Order,
  type Quote,
  type TierSelection,
} from "@/lib/contracts";
import { numberParts, quote, samplePriceList } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { toCsv } from "./csv";
import { formatDecimal } from "./describe";

const text = t.maker.parts;

export interface PartRow {
  /** The same number is written on the cutting plan. */
  no: number;
  item: NumberedPart;
  name: string;
  /** null: bought metal. */
  material: MaterialId | null;
  /** false: mirror, glass, HDF and metal are not on the plan. */
  onPlan: boolean;
}

/** In the order of the numbers, so row `no` is at `no - 1`. Bought metal has a number too. */
export const partRows = (build: FurnitureBuild, selection: TierSelection): PartRow[] =>
  numberParts(build, selection).map((item) => ({
    no: item.no,
    item,
    name: t.engine.parts[item.name],
    material: item.material,
    onPlan: item.material !== null && MATERIALS[item.material].unit === "sheet",
  }));

export const materialName = (material: MaterialId | null) => (material === null ? t.engine.metal : t.engine.materials[material]);

/** Tables are read by material: what is sawn from sheets first, bought metal last. */
export function materialsOf(rows: PartRow[]): (MaterialId | null)[] {
  const rank = (material: MaterialId | null) => (material === null ? 2 : MATERIALS[material].unit === "sheet" ? 0 : 1);
  return [...new Set(rows.map((row) => row.material))].sort((a, b) => rank(a) - rank(b));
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
export const builtDifferently = ({ quote: agreed, selection }: Pick<Order, "quote" | "selection">, build: FurnitureBuild) =>
  quantities(agreed) !== quantities(quote(build, samplePriceList(), selection));

/** Part id to its number in the table. */
export const numbersByPart = (rows: PartRow[]) =>
  new Map(rows.flatMap(({ no, item }) => item.partIds.map((id) => [id, no] as const)));

export const pairText = (a: number, b: number) => `${formatNumber(a)} × ${formatNumber(b)}`;

export const grainText = (material: MaterialId | null) => (material !== null && MATERIALS[material].grain ? text.alongA : text.noGrain);

/** "A: 2 ta × 2 mm, B: 1 ta × 0,4 mm" */
export function edgeText({ a1, a2, b1, b2 }: Edges): string {
  if (a1 > 0 && a1 === a2 && a1 === b1 && a1 === b2) return text.allSides(formatDecimal(a1));
  const side = (name: string, [first, second]: [number, number]) => {
    const thicknesses = [...new Set([first, second])].filter((mm) => mm > 0);
    return thicknesses.map((mm) => text.edgeSides(name, first === second ? 2 : 1, formatDecimal(mm)));
  };
  return [...side(text.sideA, [a1, a2]), ...side(text.sideB, [b1, b2])].join(", ") || text.noEdge;
}

/** The same in fewer letters, for a narrow column on paper: "A: 1 ta, B: 2 ta × 0,4 mm" */
export function shortEdgeText(edges: Edges): string {
  const { a1, a2, b1, b2 } = edges;
  const on = (...sides: number[]) => sides.filter((mm) => mm > 0);
  const [a, b, all] = [on(a1, a2).length, on(b1, b2).length, new Set(on(a1, a2, b1, b2))];
  return a && b && a + b < 4 && all.size === 1 ? text.edgeBoth(a, b, formatDecimal([...all][0]!)) : edgeText(edges);
}

export function partsCsv(orders: { number: string; rows: PartRow[] }[]): string {
  const h = text.csvHeader;
  return toCsv([
    [h.order, h.no, h.name, h.material, h.a, h.b, h.cutA, h.cutB, h.qty, h.a1, h.a2, h.b1, h.b2, h.grain],
    ...orders.flatMap(({ number, rows }) =>
      rows.map(({ no, name, material, item }) => [
        number, no, name, materialName(material), item.a, item.b, item.cutA, item.cutB, item.qty,
        item.edges.a1, item.edges.a2, item.edges.b1, item.edges.b2, grainText(material),
      ]),
    ),
  ]);
}
