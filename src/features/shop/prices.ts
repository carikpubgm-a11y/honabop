"use client";

import { useCallback, useEffect, useState } from "react";
import { DataError, type PublicQuote } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { t } from "@/lib/i18n";
import type { Piece } from "./shop";

/** The maker's own price for a sample as it stands, or why there is none, in Uzbek. */
export type Price = PublicQuote | string;

/** Prices by sample. One that fails does not take the others with it. `pieces` must be stable. */
export function usePrices(slug: string, pieces: Piece[]) {
  const [prices, setPrices] = useState<Record<string, Price>>({});
  const ask = useCallback(
    async ({ sample: { slug: name, spec, selection } }: Piece) => {
      let price: Price;
      try {
        const quotes = await getRepository().getQuotes(slug, spec);
        price = quotes.find((q) => q.selection.tier === selection.tier && q.selection.variant === selection.variant) ?? t.configurator.budget.failed;
      } catch (error) {
        price = error instanceof DataError ? error.message : t.configurator.budget.failed;
      }
      setPrices((old) => ({ ...old, [name]: price }));
    },
    [slug],
  );
  useEffect(() => {
    void Promise.resolve().then(() => Promise.all(pieces.map(ask)));
  }, [ask, pieces]);
  return { prices, ask };
}
