import { phoneSchema } from "@/lib/contracts";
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
  /** `rounded`: a part of a millimetre was dropped. */
  | { state: "ok"; mm: number; rounded?: true }
  /** Probably another unit or a slipped zero: offer the likely value. */
  | { state: "unit"; suggestion: number }
  | { state: "unreadable" }
  | { state: "impossible" };

const toNumber = (s: string) => Number(s.replace(",", "."));
/** Down to whole millimetres: never more room than was measured. The tiny step undoes 1.005 * 1000 = 1004.99. */
const down = (mm: number) => Math.floor(mm + 1e-6);

/**
 * Understands what people type: "2400", "2 400", "2 metr 40", "2,4 m",
 * "240 sm". A bare number is millimetres, unless that makes no sense.
 */
export function readMeasure(raw: string, kind: MeasureKind): Reading {
  const text = raw.trim().toLowerCase().replace(/[\s\u00a0]+/g, " ");
  if (text === "") return { state: "empty" };
  const [min, max] = PLAUSIBLE[kind];
  const fits = (mm: number) => mm >= min && mm <= max;
  const checked = (exact: number): Reading => {
    const mm = down(exact);
    if (!fits(mm)) return { state: "impossible" };
    return exact - mm > 1e-3 ? { state: "ok", mm, rounded: true } : { state: "ok", mm };
  };

  const metres = text.match(/^(\d+(?:[.,]\d+)?) ?(?:m|metr|metre|м|метр)(?: ?(\d{1,3}) ?(sm|cm|santi\w*|см|mm|мм)?)?$/);
  if (metres) {
    const [, whole, rest = "", unit = ""] = metres;
    const base = toNumber(whole!) * 1000;
    if (!rest) return checked(base);
    const inMm = unit === "mm" || unit === "мм" || (!unit && rest.length === 3);
    // "2 metr 4" is 2 m 40 in speech, but may be 2 m 04 on the tape.
    if (!unit && rest.length === 1) return { state: "unit", suggestion: down(base) + Number(rest) * 100 };
    return checked(base + Number(rest) * (inMm ? 1 : 10));
  }
  const cm = text.match(/^(\d+(?:[.,]\d+)?) ?(?:sm|cm|santi\w*|см)$/);
  if (cm) return checked(toNumber(cm[1]!) * 10);

  const plain = text.replace(/ ?(?:mm|мм)$/, "").replace(/^(\d{1,2}) (\d{3})$/, "$1$2");
  if (!/^\d+(?:[.,]\d+)?$/.test(plain)) return { state: "unreadable" };
  const value = toNumber(plain);
  // "450,5" for a width may be centimetres, "600,5" for a depth can only be millimetres.
  const surelyMm = Number.isInteger(value) || value >= 1000 || !fits(value * 10);
  if (surelyMm && fits(down(value))) return checked(value);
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

/**
 * Three tapes across one place differ by millimetres. When two agree and the
 * third is far off, it is more likely a slip of the finger than the wall.
 */
export function oddOneOut(readings: Reading[]): number | null {
  const known = readings.flatMap((r, index) => (r.state === "ok" ? [{ mm: r.mm, index }] : []));
  if (known.length !== 3) return null;
  const [low, middle, high] = known.sort((a, b) => a.mm - b.mm) as [(typeof known)[0], (typeof known)[0], (typeof known)[0]];
  const below = middle.mm - low.mm;
  const above = high.mm - middle.mm;
  const [near, far, odd] = below > above ? [above, below, low] : [below, above, high];
  return far >= 150 && far >= 3 * near ? odd.index : null;
}

/** An Uzbek number the way people write it, "+998 90 123 45 67", or null when it is not complete. */
export function tidyPhone(raw: string): string | null {
  const phone = phoneSchema.safeParse(raw).data;
  return phone ? phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5") : null;
}
