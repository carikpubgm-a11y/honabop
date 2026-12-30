import { readMeasure } from "@/features/configurator/logic/measure";
import type { Axis } from "./edit";

/** What was typed as whole millimetres, or null. "2,4 m", "240 sm" and "2400" are all the same width. */
export function readSize(raw: string, axis: Axis): number | null {
  const reading = readMeasure(raw, axis);
  if (reading.state === "ok") return reading.mm;
  if (reading.state === "unit") return reading.suggestion;
  // Too large or too small: the engine says so better than "write a number".
  return readMm(raw);
}

/** Inside the furniture everything is in millimetres. */
export function readMm(raw: string): number | null {
  const text = raw.trim().replace(/[\s\u00a0]+/g, "").replace(/(?:mm|мм)$/i, "");
  return /^\d{1,5}$/.test(text) ? Number(text) : null;
}
