"use client";

import { useCallback, useEffect, useState } from "react";
import { DataError, type FurnitureSpec, type PublicQuote, type TierSelection } from "@/lib/contracts";
import { getRepository } from "@/lib/data";
import { t } from "@/lib/i18n";

export type Quotes = Record<string, PublicQuote>;
export const selectionKey = ({ tier, variant }: TierSelection) => `${tier}-${variant}`;

interface Answer {
  /** The wardrobe these prices are for. */
  key: string;
  quotes: Quotes | null;
  fresh: boolean;
  error: string | null;
}

/** The maker's prices for one wardrobe. Prices of another wardrobe are never returned. null: nothing to ask yet. */
export function useQuotes(slug: string, spec: FurnitureSpec | null) {
  const key = spec && JSON.stringify(spec);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (key === null) return;
    let live = true;
    const ask = async () => {
      let next: Answer;
      try {
        const list = await getRepository().getQuotes(slug, JSON.parse(key) as FurnitureSpec);
        next = { key, quotes: Object.fromEntries(list.map((q) => [selectionKey(q.selection), q])), fresh: true, error: null };
      } catch (error) {
        next = { key, quotes: null, fresh: false, error: error instanceof DataError ? error.message : t.configurator.budget.failed };
      }
      // After a failure the last known answer still tells the delivery days.
      if (live) setAnswer((old) => (next.quotes === null && old?.key === key ? { ...next, quotes: old.quotes } : next));
    };
    void ask();
    return () => {
      live = false;
    };
  }, [slug, key, round]);

  const reload = useCallback(() => {
    setAnswer((old) => old && { ...old, fresh: false, error: null });
    setRound((n) => n + 1);
  }, []);

  const current = answer?.key === key ? answer : null;
  return {
    /** Safe to show and to order by. */
    quotes: current?.fresh ? current.quotes : null,
    /** May be out of date: for dates only, never shown as a price. */
    last: current?.quotes ?? null,
    error: current?.error ?? null,
    reload,
  };
}
