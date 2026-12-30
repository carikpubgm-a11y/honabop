import { selectionKey, type Quotes } from "@/features/configurator/logic/quotes";
import { TIERS, variantSchema, type Tier } from "@/lib/contracts";

/** The least price of a level, in any of its materials. */
export const leastOf = (quotes: Quotes, tier: Tier): number => Math.min(...variantSchema.options.map(({ value }) => quotes[selectionKey({ tier, variant: value })]!.total));

/** A mirror may save a whole sheet of board, so the first level is not always the least. */
export const isLeast = (quotes: Quotes, tier: Tier): boolean => TIERS.every((other) => leastOf(quotes, tier) <= leastOf(quotes, other));
