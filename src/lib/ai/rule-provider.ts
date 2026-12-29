import { LIMITS, type AiProvider, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.maker.ai;
const MAX_CHARS = 2000;

type Dimension = "width" | "height" | "depth";
type Reading = { mm: number; confidence: number } | "unclear" | null;

const WORDS: Record<Dimension, string> = {
  width: "eni|kengligi|kenglik|uzunligi|uzunlik",
  height: "bo'yi|boyi|balandligi|balandlik",
  depth: "chuqurligi|chuqurlik|chuqur",
};

const COUNT_WORDS: Record<string, number> = {
  bir: 1, bitta: 1, ikki: 2, ikkita: 2, uch: 3, uchta: 3, "to'rt": 4, tort: 4, "to'rtta": 4, tortta: 4,
  besh: 5, beshta: 5, olti: 6, oltita: 6,
};

/** One spelling for every apostrophe people type in oʻ, gʻ, toʻrt. */
const normalize = (raw: string) =>
  raw
    .slice(0, MAX_CHARS)
    .toLowerCase()
    .replace(/[\u2018\u2019\u201B\u02BB\u02BC\u02B9`\u00B4]/g, "'")
    .replace(/[\s\u00A0]+/g, " ")
    .replace(/(?<![a-z'])(bir|ikki|uch)(?= (?:yarim )?m(?:etr)?\b)/g, (word) => String(COUNT_WORDS[word]));

const NUMBER = "(\\d{1,2} \\d{3}|\\d+(?:[.,]\\d+)?)(?![\\d])";
const UNIT = "(?: ?(mm|sm|santi[a-z]*|metr[a-z]*|m)(?![a-z']))?";
// "40" in "2 metr 40", but not "3" in "2 metr 3 bo'lim".
const REST = "(?: (\\d{1,3})(?!\\d|[.,]\\d| ?(?:ta|bo'?lim|eshik|tortma|tokcha))(?: ?(mm|sm|santi[a-z]*))?)?";

function readDimension(input: string, words: string): Reading {
  const match = input.match(
    new RegExp(`(?<![a-z'])(?:${words})(?:ni|ga|si)?(?: (?:taxminan|esa|ham|kamida))* ?[:=-]? ?${NUMBER}( yarim)?${UNIT}${REST}`),
  );
  if (!match) return null;
  const value = Number(match[1]!.replace(" ", "").replace(",", ".")) + (match[2] ? 0.5 : 0);
  const unit = match[3] ?? "";
  const rest = match[4];
  if (unit.startsWith("m") && unit !== "mm") {
    let extra = 0;
    if (rest) {
      const restUnit = match[5] ?? "";
      // "2 metr 5" may mean 205 or 250 cm.
      if (!restUnit && (rest.length === 1 || !Number.isInteger(value))) return "unclear";
      extra = Number(rest) * (restUnit === "mm" || (!restUnit && rest.length === 3) ? 1 : 10);
    }
    return { mm: Math.round(value * 1000) + extra, confidence: 0.95 };
  }
  if (unit === "mm") return { mm: Math.round(value), confidence: 0.95 };
  if (unit) return { mm: Math.round(value * 10), confidence: 0.95 };
  // No unit: nobody orders a 9 mm or a 390 mm tall wardrobe.
  const scale = value < 10 ? 1000 : value < 400 ? 10 : 1;
  return { mm: Math.round(value * scale), confidence: 0.7 };
}

function readSectionCount(input: string): number | null {
  const before = input.match(/([\w']+)(?: ta)? ?bo'?lim/)?.[1];
  if (before && /^\d+(ta)?$/.test(before)) return parseInt(before, 10);
  if (before && COUNT_WORDS[before]) return COUNT_WORDS[before];
  const after = input.match(/bo'?lim[a-z]* soni ?[:=-]? ?(\d+)/)?.[1];
  return after ? Number(after) : null;
}

function readKinds(input: string): SectionKind[] {
  return [...input.matchAll(/kiyim[a-z]*(?: uchun)? (?:shtanga|ilgich)|shtanga|kiyim|ilgich|tortma|yashik|tokcha|polka/g)].map(
    ([word]) => (/tortma|yashik/.test(word) ? "drawers" : /tokcha|polka/.test(word) ? "shelves" : "rail"),
  );
}

function readDoors(input: string): boolean | null {
  if (/eshiksiz|eshi[kg]i? ?(?:yo'q|kerak emas|kerakmas)|ochiq/.test(input)) return false;
  return /eshi[kg]/.test(input) ? true : null;
}

export const ruleProvider: AiProvider = {
  name: "rule",

  async parseRequest({ text: raw = "", current }) {
    const input = normalize(raw);
    const patch: Partial<WardrobeSpec> = {};
    const questions: string[] = [];
    const confidence: Record<string, number> = {};

    for (const key of ["width", "height", "depth"] as const) {
      const reading = readDimension(input, WORDS[key]);
      const { min, max } = LIMITS[key];
      if (reading === "unclear") questions.push(text.unclear[key]);
      else if (reading && (reading.mm < min || reading.mm > max))
        questions.push(text.outOfRange[key](formatMm(reading.mm), formatMm(min), formatMm(max)));
      else if (reading) {
        patch[key] = reading.mm;
        confidence[key] = reading.confidence;
      } else if (!current) questions.push(text.missing[key]);
    }

    const count = readSectionCount(input);
    const mentioned = readKinds(input);
    const { min, max } = LIMITS.sections;
    if (count !== null && (count < min || count > max)) questions.push(text.sectionsRange(min, max));
    else if (count !== null || mentioned.length) {
      const distinct = mentioned.filter((kind, i) => kind !== mentioned[i - 1]);
      const kinds = count === mentioned.length ? mentioned : distinct;
      const total = count ?? Math.min(max, Math.max(current?.sections.length ?? 0, kinds.length));
      patch.sections = Array.from(
        { length: total },
        (_, i) => kinds[Math.min(i, kinds.length - 1)] ?? current?.sections[i] ?? "shelves",
      );
      confidence.sections = kinds.length === total ? 0.9 : 0.6;
      if (!kinds.length && !current) questions.push(text.missing.kinds);
    } else if (!current) questions.push(text.missing.sections);

    const doors = readDoors(input);
    if (doors !== null) {
      patch.doors = doors;
      confidence.doors = 0.8;
    }
    if (/devordan devorga/.test(input)) {
      patch.mount = "wall-to-wall";
      confidence.mount = 0.9;
    } else if (/alohida tur/.test(input)) {
      patch.mount = "freestanding";
      confidence.mount = 0.9;
    }

    if (current && !questions.length && !Object.keys(patch).length) questions.push(text.nothingFound);
    return { patch, questions, confidence };
  },
};
