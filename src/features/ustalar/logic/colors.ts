import type { ExampleId } from "./savings";

/** One tone per order, so the eye finds a wardrobe again on every sheet. The letter says the same without colour. */
export const ORDER_TONE: Record<ExampleId, { fill: string; ink: string }> = {
  A: { fill: "#c9785c", ink: "#17191c" },
  B: { fill: "#e8cfa6", ink: "#17191c" },
  C: { fill: "#3e4a52", ink: "#f6f6f3" },
  D: { fill: "#a9b8a4", ink: "#17191c" },
  E: { fill: "#c79a63", ink: "#17191c" },
  F: { fill: "#7e5228", ink: "#f6f6f3" },
  G: { fill: "#c5d0d2", ink: "#17191c" },
  H: { fill: "#edc6b4", ink: "#17191c" },
};
