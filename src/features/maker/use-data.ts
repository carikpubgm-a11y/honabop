import { useCallback, useEffect, useState } from "react";
import { DataError } from "@/lib/contracts";
import { t } from "@/lib/i18n";

export const errorText = (error: unknown) => (error instanceof DataError ? error.message : t.maker.data.network);

/**
 * Loads on mount, and again when another tab changes the browser storage or the
 * person comes back to this tab. `load` must be stable.
 */
export function useData<T>(load: () => Promise<T>) {
  const [state, setState] = useState<{ data?: T; error?: string }>({});

  const reload = useCallback(
    () =>
      load().then(
        (data) => setState({ data }),
        (error: unknown) => setState((old) => ({ ...old, error: errorText(error) })),
      ),
    [load],
  );

  useEffect(() => {
    void reload();
    window.addEventListener("storage", reload);
    window.addEventListener("focus", reload);
    return () => {
      window.removeEventListener("storage", reload);
      window.removeEventListener("focus", reload);
    };
  }, [reload]);

  const setData = useCallback((data: T) => setState({ data }), []);
  return { ...state, reload, setData };
}

/** One button press at a time, with its error as text. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (action: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(errorText(caught));
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

/** A note at the edge of the screen that goes away by itself. */
export function useNote<T>(ms = 10_000) {
  const [note, setNote] = useState<T | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), ms);
    return () => clearTimeout(timer);
  }, [note, ms]);
  return [note, setNote] as const;
}
