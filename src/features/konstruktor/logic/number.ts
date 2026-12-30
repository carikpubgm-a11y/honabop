import { readMeasure } from "@/features/configurator/logic/measure";

/**
 * What was typed as whole millimetres, or null. "2,4 m", "240 sm" and "2400"
 * are all the same width. A number that is too large or too small is passed
 * on: the engine explains it better than "write a number".
 */
export function readSize(raw: string, { min, max }: { min: number; max: number }): number | null {
  const plain = readMm(raw);
  if (plain !== null && plain >= min && plain < 10_000) return plain;
  const text = raw.trim().toLowerCase().replace(",", ".");
  if (plain !== null && /(?:mm|мм)$/.test(text)) return plain;
  const cm = text.match(/^(\d+(?:\.\d+)?) ?(?:sm|cm|santi\w*|см)$/);
  if (cm) return Math.floor(Number(cm[1]) * 10 + 1e-6);
  if (/[a-zа-я]/.test(text) && plain === null) {
    const metres = readMeasure(raw, "width");
    return metres.state === "ok" ? metres.mm : metres.state === "unit" ? metres.suggestion : null;
  }
  // Without a unit: metres, centimetres or one zero too many.
  const value = Number(text.replace(/\s+/g, ""));
  if (text === "" || !Number.isFinite(value)) return null;
  for (const factor of value >= 10_000 ? [0.1] : [1000, 10]) {
    const guess = Math.round(value * factor);
    if (guess >= min && guess <= max) return guess;
  }
  return plain ?? Math.round(value);
}

/** Inside the furniture everything is in millimetres. */
export function readMm(raw: string): number | null {
  const text = raw.trim().replace(/[\s\u00a0]+/g, "").replace(/(?:mm|мм)$/i, "");
  return /^\d{1,5}$/.test(text) ? Number(text) : null;
}
