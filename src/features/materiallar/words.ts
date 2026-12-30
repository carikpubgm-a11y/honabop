import { frontTiersOf, tiersOf } from "@/content/materials";
import type { MaterialId, Tier } from "@/lib/contracts";
import { t } from "@/lib/i18n";

const names = (tiers: Tier[]) => tiers.map((tier) => t.configurator.budget.tiers[tier].title).join(" va ");

/** "Tejamkor byudjetda eshigi, Oʻrta va Premium byudjetda korpusi.": a board can be the front in one budget and the box in another. */
export function whereUsed(id: MaterialId): string {
  const front = frontTiersOf(id);
  const body = tiersOf(id).filter((tier) => !front.includes(tier));
  const { asFront, asBody } = t.katalog.materials;
  return [front.length > 0 ? asFront(names(front)) : null, body.length > 0 ? asBody(names(body)) : null].filter(Boolean).join(", ");
}

/** The box a door material is also used for in other budgets, if any. */
export function usedAsBody(id: MaterialId): string | null {
  const front = frontTiersOf(id);
  const body = tiersOf(id).filter((tier) => !front.includes(tier));
  return body.length > 0 ? t.katalog.materials.asBody(names(body)) : null;
}
