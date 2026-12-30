import { useSearchParams } from "next/navigation";
import { useMemo, useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

function change(query: string, how: "push" | "replace" = "push") {
  // Before the router has patched `history`, the entry needs the router's own state, or a step back to it is ignored.
  const state: unknown = Object.hasOwn(window.history, "pushState") ? null : window.history.state;
  window.history[`${how}State`](state, "", `${window.location.pathname}${query}`);
  listeners.forEach((listener) => listener());
}

/**
 * The query of the address, read from the address itself. The router hears of
 * a change only once it has patched `history`: on a slow phone the first tap,
 * or a step back right after a reload, can come before that, and the address
 * would then say one thing and the page another.
 */
export function useAddress(): [URLSearchParams, typeof change] {
  const params = useSearchParams();
  const query = useSyncExternalStore(subscribe, () => window.location.search, () => params.toString());
  return [useMemo(() => new URLSearchParams(query), [query]), change];
}
