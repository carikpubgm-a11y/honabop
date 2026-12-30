import { t } from "@/lib/i18n";

/** 1234567 -> "1 234 567" with non-breaking spaces, the same on server and client. */
export function formatNumber(value: number): string {
  const rounded = Math.round(value);
  const digits = String(Math.abs(rounded)).replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
  return rounded < 0 ? `\u2212${digits}` : digits;
}

export const formatSom = (value: number) => `${formatNumber(value)}\u00A0${t.common.som}`;
export const formatMm = (value: number) => `${formatNumber(value)}\u00A0${t.common.mm}`;

const MONTHS = [
  "yanvar", "fevral", "mart", "aprel", "may", "iyun",
  "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr",
] as const;

/** "2026-12-30" -> "30-dekabr" */
export function formatDate(iso: string): string {
  const [, month, day] = iso.slice(0, 10).split("-").map(Number);
  return `${day}-${MONTHS[(month ?? 1) - 1]}`;
}

/** Today in Tashkent as YYYY-MM-DD. */
export function todayIso(now: Date = new Date()): string {
  return new Date(now.getTime() + 5 * 3_600_000).toISOString().slice(0, 10);
}
