import type { FurnitureKind } from "@/lib/contracts";
import { t } from "@/lib/i18n";

/** What a customer can order on the site today: not everything the engine can count. */
const ORDER_KINDS: readonly FurnitureKind[] = ["wardrobe"];

/** The same kinds inside a sentence: "shkaf, TV zona". */
export const orderKinds = ORDER_KINDS.map((kind) => {
  const name = t.engine.kinds[kind];
  return /^\p{Lu}{2}/u.test(name) ? name : name.charAt(0).toLowerCase() + name.slice(1);
}).join(", ");
