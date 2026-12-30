import type { MaterialId } from "@/lib/contracts";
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
