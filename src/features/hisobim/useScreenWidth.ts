"use client";

import { useSyncExternalStore } from "react";

const watch = (changed: () => void) => {
  window.addEventListener("resize", changed);
  return () => window.removeEventListener("resize", changed);
};
/** Width of the page without its scroll bar, px. */
export const useScreenWidth = () => useSyncExternalStore(watch, () => document.documentElement.clientWidth, () => 0);
