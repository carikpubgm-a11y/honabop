import type { DrillHole, FurnitureBuild, MaterialCutPlan, NumberedPart, SheetPlace, TierSelection } from "@/lib/contracts";
import { buildForSelection, materialCutList, materialOf } from "./material";

/** The one numbering: equal parts share a number, numbers follow the order of building. */
export function numberParts(build: FurnitureBuild, selection: TierSelection, plans: MaterialCutPlan[] = []): NumberedPart[] {
  const { parts, spec } = buildForSelection(build, selection);
  const { cutList } = materialCutList(build, selection);
  const itemOf = new Map(cutList.flatMap((item) => item.partIds.map((id) => [id, item] as const)));
  const sheets = new Map<string, SheetPlace>();
  for (const { material, nest } of plans)
    nest.sheets.forEach((sheet, i) => {
      for (const { id } of sheet.placements) sheets.set(id, { partId: id, material, sheet: i + 1 });
    });

  const rows = new Map<unknown, NumberedPart>();
  for (const part of parts) {
    const item = itemOf.get(part.id);
    const sizes = [part.w, part.h, part.d].sort((a, b) => a - b) as [number, number, number];
    const key = item ?? `${part.name}|${sizes.join("|")}`;
    const row = rows.get(key);
    if (row) {
      if (!item) {
        row.qty++;
        row.partIds.push(part.id);
      }
      continue;
    }
    const bare = { a1: 0, a2: 0, b1: 0, b2: 0 };
    const size = item
      ? { a: item.a, b: item.b, cutA: item.cutA, cutB: item.cutB, edges: item.edges, qty: item.qty, partIds: item.partIds }
      : { a: sizes[2], b: 0, cutA: sizes[2], cutB: 0, edges: bare, qty: 1, partIds: [part.id] };
    rows.set(key, {
      no: rows.size + 1,
      name: part.name,
      role: part.role,
      material: item ? materialOf(item.role, selection, spec) : null,
      thickness: sizes[0],
      sheets: [],
      ...size,
    });
  }
  const list = [...rows.values()];
  for (const row of list) row.sheets = row.partIds.flatMap((id) => sheets.get(id) ?? []);
  return list;
}

/** Filled together with `hardwareItems`: without places there is nothing to drill. */
export function drillHoles(_build: FurnitureBuild, _partId?: string): DrillHole[] {
  return [];
}
