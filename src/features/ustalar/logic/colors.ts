import type { ExampleId } from "./savings";

/** One tone per order, so the eye finds a wardrobe again on every sheet. The letter says the same without colour. */
export const ORDER_TONE: Record<ExampleId, { fill: string; ink: string }> = {
  A: { fill: "#c9785c", ink: "#17191c" },
  B: { fill: "#dcae45", ink: "#17191c" },
  C: { fill: "#3e4a52", ink: "#f6f6f3" },
  D: { fill: "#a9b8a4", ink: "#17191c" },
  E: { fill: "#86a3ad", ink: "#17191c" },
  F: { fill: "#7e5228", ink: "#f6f6f3" },
  G: { fill: "#84566a", ink: "#f6f6f3" },
  H: { fill: "#edc6b4", ink: "#17191c" },
};
