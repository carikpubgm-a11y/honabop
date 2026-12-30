"use client";
import { useSyncExternalStore } from "react";

/** What this site keeps in this browser. Every key of ours starts with this. */
const OURS = "xonabop.";
const CHANGED = "xonabop:stored";

export type StoredKind = "draft" | "design" | "photos" | "last-order" | "orders" | "maker" | "remnants" | "events" | "site" | "requests" | "other";
const DEMO: StoredKind[] = ["orders", "maker", "remnants", "events", "site", "requests"];
export interface Stored {
  kind: StoredKind;
  keys: string[];
  bytes: number;
}

export function kindOf(key: string): StoredKind {
  const [, first, second] = key.split(".");
  if (first === "draft" || first === "photos" || first === "last-order") return first;
  if (first === "konstruktor" || first === "projects") return "design";
  return first === "demo" && DEMO.includes(second as StoredKind) ? (second as StoredKind) : "other";
}

/** "[[key, value], ...]" of our keys, or null when the browser does not let us look. */
function read(): string | null {
  try {
    const storage = window.localStorage;
    const keys = Array.from({ length: storage.length }, (_, i) => storage.key(i) ?? "").filter((key) => key.startsWith(OURS));
    return JSON.stringify(keys.sort().map((key) => [key, storage.getItem(key) ?? ""]));
  } catch {
    return null;
  }
}

function watch(changed: () => void) {
  const events = ["storage", CHANGED] as const;
  events.forEach((event) => window.addEventListener(event, changed));
  return () => events.forEach((event) => window.removeEventListener(event, changed));
}

/** undefined: on the server, before the browser has looked. */
export function useStoredEntries(): [string, string][] | null | undefined {
  const raw = useSyncExternalStore<string | null | undefined>(watch, read, () => undefined);
  return raw == null ? raw : (JSON.parse(raw) as [string, string][]);
}

export function groupStored(entries: [string, string][]): Stored[] {
  const groups = new Map<StoredKind, Stored>();
  for (const [key, value] of entries) {
    const kind = kindOf(key);
    const group = groups.get(kind) ?? { kind, keys: [], bytes: 0 };
    group.keys.push(key);
    group.bytes += new Blob([value]).size;
    groups.set(kind, group);
  }
  return [...groups.values()];
}

export function forget(keys: string[]) {
  try {
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Nothing could be written either.
  }
  window.dispatchEvent(new Event(CHANGED));
}
