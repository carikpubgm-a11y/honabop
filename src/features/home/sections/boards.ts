import { TIERS, VARIANTS, type MaterialId, type TierSelection } from "@/lib/contracts";
import { t } from "@/lib/i18n";

/** What fronts are made of, cheapest first. Mirror and glass belong to the materials page. */
const IDS = ["ldsp-white", "ldsp-oak", "mdf-film-matte", "mdf-film-oak", "mdf-painted", "veneer-oak"] as const satisfies readonly MaterialId[];

export interface Board {
  id: MaterialId;
  name: string;
  /** The first variant whose doors are of this board. */
  selection: TierSelection;
}

export const boards: Board[] = IDS.map((id) => ({ id, name: t.engine.materials[id], selection: selectionOf(id) }));

function selectionOf(id: MaterialId): TierSelection {
  for (const tier of TIERS) for (const variant of [1, 2, 3] as const) if (VARIANTS[tier][variant].door === id) return { tier, variant };
  throw new Error(`no doors of ${id}`);
}
