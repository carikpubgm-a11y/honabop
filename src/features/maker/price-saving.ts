import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { DataError, type Maker, type PriceList, type Repository } from "@/lib/contracts";
import { todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { applyDraft, EMPTY_DRAFT, isEmptyDraft, withoutSaved, type PriceDraft } from "./price-fields";
import { errorText } from "./use-data";

export interface PriceSaving {
  /** Typed but not saved. Lives above the pages, so changing the page does not lose it. */
  draft: PriceDraft;
  edit: (change: Partial<PriceDraft>) => void;
  /** Saves every valid value of the draft, then `finish` may change the list once more. */
  save: (finish?: (list: PriceList) => PriceList) => void;
  state: "idle" | "saving" | "saved";
  error: string | null;
}

export function usePriceSaving(repo: Repository, setMaker: (maker: Maker) => void): PriceSaving {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [state, setState] = useState<PriceSaving["state"]>("idle");
  const [error, setError] = useState<string | null>(null);
  const latest = useRef(EMPTY_DRAFT);
  const queue = useRef(Promise.resolve());

  const replace = useCallback((next: PriceDraft) => {
    latest.current = next;
    setDraft(next);
  }, []);

  const edit = useCallback(
    (change: Partial<PriceDraft>) => {
      replace({ ...latest.current, ...change });
      setState("idle");
    },
    [replace],
  );

  // One after another, each time on top of what is really stored: another tab may have changed it.
  const save = useCallback(
    (finish: (list: PriceList) => PriceList = (list) => list) => {
      queue.current = queue.current.then(async () => {
        setState("saving");
        setError(null);
        try {
          const stored = await repo.getCurrentMaker();
          if (!stored) throw new DataError("unauthorized", t.maker.data.signInAgain);
          const sent = latest.current;
          const { priceList, queueDays, errors } = applyDraft(stored, sent, todayIso());
          setMaker(await repo.saveMaker({ priceList: finish(priceList), queueDays }));
          replace(withoutSaved(latest.current, sent, errors));
          setState("saved");
        } catch (caught) {
          setError(errorText(caught));
          setState("idle");
        }
      });
    },
    [repo, setMaker, replace],
  );

  const unsaved = !isEmptyDraft(draft);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  return useMemo(() => ({ draft, edit, save, state, error }), [draft, edit, save, state, error]);
}
