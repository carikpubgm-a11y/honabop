import { Color, SRGBColorSpace, Vector3 } from "three";

/** Same values as the tokens in globals.css. */
export const PAPER = "#f6f6f3";
export const INK = "#23262a";
export const MEASURE = "#2b59e0";
export const CLAY = "#c9785c";
export const OAK = "#c79a63";

/** Order of appearance; the last one stays in the finished room. */
export const FABRICS = ["#5f6d57", "#a4553b", "#d8cbb4"] as const;

/** Raw sRGB numbers, for colours written after tone mapping. */
export function srgb(hex: string): Vector3 {
  const { r, g, b } = new Color(hex).getRGB({ r: 0, g: 0, b: 0 }, SRGBColorSpace);
  return new Vector3(r, g, b);
}
