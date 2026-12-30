"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { weakDevice } from "@/features/configurator/Stage";

const WIDE = "(min-width: 1024px)";
const listen = (changed: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener("change", changed);
  return () => query.removeEventListener("change", changed);
};
/** The same border as `lg:`. */
export const useWide = () => useSyncExternalStore(listen, () => window.matchMedia(WIDE).matches, () => false);

/** Known before the 3D view is made, so that it is not made twice. */
export const useWeakDevice = () => useSyncExternalStore(() => () => {}, weakDevice, () => false);

/** The value once it has stood still, so a drag doesn't ask for a price at every millimetre. */
export function useSettled<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}
