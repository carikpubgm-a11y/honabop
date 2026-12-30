import type { CutItem, MaterialId } from "@/lib/contracts";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { formatDecimal } from "./describe";
import { sheetsOf, type OrderWork } from "./order-work";
import type { PartRow } from "./parts";

export interface PartLabel {
  key: string;
  row: PartRow;
  /** Which of the equal parts, from 1. */
  copy: number;
  /** null: not sawn from our sheets, e.g. a mirror. */
  sheet: { material: MaterialId; index: number } | null;
}

/** One label for every board, in the order they come off the saw. Bought metal gets none. */
export function partLabels({ rows, plans }: Pick<OrderWork, "rows" | "plans">): PartLabel[] {
  const all = new Map(
    rows
      .filter(({ material }) => material !== null)
      .flatMap((row) => row.item.partIds.map((id, i): [string, PartLabel] => [id, { key: id, row, copy: i + 1, sheet: null }])),
  );
  const sawn = sheetsOf(plans).flatMap(({ material, index, placements }) =>
    placements.flatMap(({ id }) => {
      const label = all.get(id);
      return label ? [{ ...label, sheet: { material, index } }] : [];
    }),
  );
  const done = new Set(sawn.map(({ key }) => key));
  return [...sawn, ...[...all.values()].filter(({ key }) => !done.has(key))];
}

/** "Kromka 0,4 mm: 2 300 (1 ta), 600 (2 ta)": sides by their length, there is no drawing on a sticker to look A and B up. */
export function edgeLine({ a, b, edges: { a1, a2, b1, b2 } }: Pick<CutItem, "a" | "b" | "edges">): string {
  const text = t.maker.labels;
  const lines = [...new Set([a1, a2, b1, b2])]
    .filter((mm) => mm > 0)
    .map((mm) => {
      const count = (sides: number[]) => sides.filter((side) => side === mm).length;
      const [long, short] = [count([a1, a2]), count([b1, b2])];
      const sides = long + short === 4 ? text.allSides : [...(long ? [text.side(long, formatNumber(a))] : []), ...(short ? [text.side(short, formatNumber(b))] : [])].join(", ");
      return text.edge(formatDecimal(mm), sides);
    });
  return lines.length ? text.edges(lines) : text.noEdge;
}
