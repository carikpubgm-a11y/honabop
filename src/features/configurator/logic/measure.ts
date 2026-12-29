import { t } from "@/lib/i18n";

export type MeasureKind = "width" | "height" | "depth" | "ceiling";

/** What a tape can plausibly show for a wardrobe place, mm. Outside of it we ask. */
const PLAUSIBLE: Record<MeasureKind, [number, number]> = {
  width: [400, 10_000],
  height: [600, 10_000],
  depth: [300, 3_000],
  ceiling: [1_800, 10_000],
};

export type Reading =
  | { state: "empty" }
  | { state: "ok"; mm: number }
  /** Probably another unit or a slipped zero: offer the likely value. */
  | { state: "unit"; suggestion: number }
  | { state: "unreadable" }
  | { state: "impossible" };

const toNumber = (s: string) => Number(s.replace(",", "."));

/**
 * Understands what people type: "2400", "2 400", "2 metr 40", "2,4 m",
 * "240 sm". A bare number is millimetres, unless that makes no sense.
 */
export function readMeasure(raw: string, kind: MeasureKind): Reading {
  const text = raw.trim().toLowerCase().replace(/[\s\u00a0]+/g, " ");
  if (text === "") return { state: "empty" };
  const [min, max] = PLAUSIBLE[kind];
  const fits = (mm: number) => mm >= min && mm <= max;
  const checked = (mm: number): Reading => (fits(mm) ? { state: "ok", mm } : { state: "impossible" });

  const metres = text.match(/^(\d+(?:[.,]\d+)?) ?(?:m|metr|metre|м|метр)(?: ?(\d{1,3}) ?(sm|cm|santi\w*|см|mm|мм)?)?$/);
  if (metres) {
    const [, whole, rest = "", unit = ""] = metres;
    const base = Math.round(toNumber(whole!) * 1000);
    if (!rest) return checked(base);
    const inMm = unit === "mm" || unit === "мм" || (!unit && rest.length === 3);
    // "2 metr 4" is 2 m 40 in speech, but may be 2 m 04 on the tape.
    if (!unit && rest.length === 1) return { state: "unit", suggestion: base + Number(rest) * 100 };
    return checked(base + Number(rest) * (inMm ? 1 : 10));
  }
  const cm = text.match(/^(\d+(?:[.,]\d+)?) ?(?:sm|cm|santi\w*|см)$/);
  if (cm) return checked(Math.round(toNumber(cm[1]!) * 10));

  const plain = text.replace(/ ?(?:mm|мм)$/, "").replace(/^(\d{1,2}) (\d{3})$/, "$1$2");
  if (!/^\d+(?:[.,]\d+)?$/.test(plain)) return { state: "unreadable" };
  const value = toNumber(plain);
  if (Number.isInteger(value) && fits(value)) return { state: "ok", mm: value };
  if (value >= 1000 && fits(Math.floor(value))) return { state: "ok", mm: Math.floor(value) };
  // Metres, centimetres, one zero too many.
  for (const factor of [1000, 10, 0.1]) {
    const guess = Math.round(value * factor);
    if (fits(guess)) return { state: "unit", suggestion: guess };
  }
  return { state: "impossible" };
}

/** 2405 -> "2 metr 40,5 sm", the way people say it. */
export function sayMeasure(mm: number): string {
  const metres = Math.floor(mm / 1000);
  const cm = String((mm % 1000) / 10).replace(".", ",");
  const { metre, cm: unit } = t.configurator.reading;
  return [metres > 0 ? `${metres} ${metre}` : "", cm === "0" && metres > 0 ? "" : `${cm} ${unit}`].filter(Boolean).join(" ");
}

/** Any way of typing an Uzbek number to "+998 90 123 45 67", or null. */
export function normalizePhone(raw: string): string | null {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("998")) digits = digits.slice(3);
  if (digits.length !== 9) return null;
  return `+998 ${digits.slice(0, 2)} ${digits.slice(2, 5)} ${digits.slice(5, 7)} ${digits.slice(7)}`;
}
