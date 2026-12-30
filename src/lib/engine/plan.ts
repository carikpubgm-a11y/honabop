import {
  DEFAULT_SHEET,
  MATERIALS,
  type CutItem,
  type FurnitureSpec,
  type MaterialCutPlan,
  type MaterialId,
  type NestPiece,
  type Sheet,
  type TierSelection,
} from "@/lib/contracts";
import { t } from "@/lib/i18n";
import { materialOf } from "./material";
import { EFFORT, nestSheets } from "./nest";

export function planCutting(
  items: { orderRef?: string; cutList: CutItem[]; selection: TierSelection; spec?: FurnitureSpec }[],
  sheet: Sheet = DEFAULT_SHEET,
): MaterialCutPlan[] {
  const stacks = new Map<MaterialId, NestPiece[]>();
  items.forEach(({ orderRef, cutList, selection, spec }, index) => {
    const prefix = items.length > 1 ? `${index + 1}/` : "";
    for (const { name, role, cutA, cutB, partIds } of cutList) {
      const material = materialOf(role, selection, spec);
      if (material === null || MATERIALS[material].unit !== "sheet") continue;
      const pieces = stacks.get(material) ?? [];
      for (const id of partIds) {
        pieces.push({
          id: prefix + id,
          label: t.engine.parts[name],
          a: cutA,
          b: cutB,
          ...(orderRef !== undefined && { orderRef }),
        });
      }
      stacks.set(material, pieces);
    }
  });
  // One order must cost the same here and in its quote, so it gets the same effort.
  const effort = items.length > 1 ? EFFORT.thorough : EFFORT.quick;
  return [...stacks].map(([material, pieces]) => ({
    material,
    nest: nestSheets(pieces, sheet, { allowRotation: !MATERIALS[material].grain, effort }),
  }));
}
