"use client";

import { useCallback, useEffect, useState } from "react";
import { DataError, type Design, type PublicQuote } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { t } from "@/lib/i18n";

/**
 * Prices of several pieces at once, from the same call the constructor makes.
 * A price is kept by the exact piece it is for, so it is never shown for another.
 */
export function usePrices(slug: string, designs: readonly Design[]) {
  const [known, setKnown] = useState<Record<string, PublicQuote[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState(0);
  const keyOf = (design: Design) => `${slug} ${JSON.stringify(design.spec)}`;
  const missing = [...new Set(designs.map(keyOf))].filter((key) => !(key in known));
  const wanted = JSON.stringify(missing);

  useEffect(() => {
    const keys = JSON.parse(wanted) as string[];
    if (keys.length === 0) return;
    let live = true;
    // A piece is dragged and typed at: ask once it has stood still.
    const timer = setTimeout(async () => {
      try {
        const lists = await Promise.all(keys.map((key) => getRepository().getQuotes(slug, JSON.parse(key.slice(slug.length + 1)))));
        if (!live) return;
        setKnown((old) => ({ ...old, ...Object.fromEntries(keys.map((key, i) => [key, lists[i]!])) }));
        setError(null);
      } catch (problem) {
        if (live) setError(problem instanceof DataError ? problem.message : t.configurator.budget.failed);
      }
    }, 60);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [slug, wanted, round]);

  const priceOf = (design: Design): PublicQuote | null =>
    known[keyOf(design)]?.find(({ selection }) => selection.tier === design.selection.tier && selection.variant === design.selection.variant) ?? null;
  const reload = useCallback(() => {
    setError(null);
    setRound((n) => n + 1);
  }, []);
  return { priceOf, error: missing.length > 0 ? error : null, reload };
}
