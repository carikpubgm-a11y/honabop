import { MATERIALS, type FurnitureSpec, type MaterialId } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { doorVariantOf } from "@/content/materials";
import { made, priceOf } from "@/features/katalog/facts";

/** One ordinary wardrobe, so that only the fronts make the difference in price. */
export const YARDSTICK: FurnitureSpec = defaultSpec("wardrobe");
export function wardrobePrice(id: MaterialId): number | null {
  const selection = doorVariantOf(id);
  return selection ? priceOf(made(YARDSTICK, selection), selection).total : null;
}
export const swatchOf = (id: MaterialId) => ({ color: MATERIALS[id].color, wood: MATERIALS[id].look === "wood" });
