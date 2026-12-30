import { LIMITS, type AiProvider, type SectionKind, type WardrobeSpec } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";

const text = t.maker.ai;
const MAX_CHARS = 2000;

type Dimension = "width" | "height" | "depth";
type Range = { min: number; max: number };
export type SizeLimits = Record<Dimension, Range>;
type Reading = { mm: number; confidence: number } | "unclear" | null;

const WORDS: Record<Dimension, string> = {
  width: "eni|kengligi|kenglik|uzunligi|uzunlik",
  height: "bo'yi|boyi|balandligi|balandlik",
  depth: "chuqurligi|chuqurlik|chuqur",
};

const COUNT_WORDS: Record<string, number> = {
  bir: 1, bitta: 1, ikki: 2, ikkita: 2, uch: 3, uchta: 3, "to'rt": 4, tort: 4, "to'rtta": 4, tortta: 4,
  besh: 5, beshta: 5, olti: 6, oltita: 6, yetti: 7, yettita: 7, sakkiz: 8, sakkizta: 8,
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

function readDimension(input: string, words: string, { min, max }: Range): Reading {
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
  // No unit: nobody orders a 9 mm or a 180 mm wide piece.
  const scale = value >= min && value <= max ? 1 : value < 10 ? 1000 : value < 400 ? 10 : 1;
  return { mm: Math.round(value * scale), confidence: 0.7 };
}

/** Outer sizes named in a text, as far as they are inside the limits, and what to say about the others. */
export function readSizes(raw: string, limits: SizeLimits) {
  const input = normalize(raw);
  const patch: Partial<Record<Dimension, number>> = {};
  const questions: string[] = [];
  const confidence: Record<string, number> = {};
  const missing: Dimension[] = [];
  for (const key of ["width", "height", "depth"] as const) {
    const { min, max } = limits[key];
    const reading = readDimension(input, WORDS[key], limits[key]);
    if (reading === "unclear") questions.push(text.unclear[key]);
    else if (reading && (reading.mm < min || reading.mm > max)) questions.push(text.outOfRange[key](formatMm(reading.mm), formatMm(min), formatMm(max)));
    else if (reading) {
      patch[key] = reading.mm;
      confidence[key] = reading.confidence;
    } else missing.push(key);
  }
  return { patch, questions, confidence, missing };
}

function readSectionCount(input: string): number | null {
  const before = input.match(/([\w']+)(?: ta)? ?bo'?lim/)?.[1];
  if (before && /^\d+(ta)?$/.test(before)) return parseInt(before, 10);
  if (before && COUNT_WORDS[before]) return COUNT_WORDS[before];
  const after = input.match(/bo'?lim[a-z]* soni ?[:=-]? ?(\d+)/)?.[1];
  return after ? Number(after) : null;
}

const NOT_WANTED = "(?:kerak emas|kerakmas|kerak bo'lmaydi|shart emas|bo'lmasin|qo'ymang|yo'q|emas|o'rniga)";

/** Also in a list: "tortma va polka kerak emas". */
const NEGATED = new RegExp(`^(?:[a-z']*siz(?![a-z'])|[a-z']*(?:,? (?:va|yoki|ham)(?: [a-z']+)?)* ${NOT_WANTED})`);

function readKinds(input: string): { wanted: SectionKind[]; rejected: Set<SectionKind> } {
  const wanted: SectionKind[] = [];
  const rejected = new Set<SectionKind>();
  const words = /kiyim[a-z]*(?: uchun)? (?:shtanga|ilgich)|shtanga|kiyim|ilgich|tortma|yashik|tokcha|polka/g;
  for (const match of input.matchAll(words)) {
    const [word] = match;
    const kind = /tortma|yashik/.test(word) ? "drawers" : /tokcha|polka/.test(word) ? "shelves" : "rail";
    if (NEGATED.test(input.slice(match.index + word.length))) rejected.add(kind);
    else wanted.push(kind);
  }
  return { wanted: wanted.filter((kind) => !rejected.has(kind)), rejected };
}

function readDoors(input: string): boolean | null {
  if (new RegExp(`eshi[kg](?:siz|[a-z']*(?: ham)? ${NOT_WANTED})`).test(input)) return false;
  // "eshik ochiq turmasin" is about a door that exists.
  if (/eshi[kg]/.test(input)) return true;
  // "ochiq kulrang" is a colour, not a wardrobe without doors.
  const open = input.match(/(?<![a-z'])ochiq(?![a-z'])(?! [a-z']*(?:rang|ko'k|yashil|sariq))( [a-z']+)?/);
  return open ? /m(?:asin|ang)$|emas/.test(open[1] ?? "") : null;
}

export const ruleProvider: AiProvider = {
  name: "rule",

  async parseRequest({ text: raw = "", current }) {
    const input = normalize(raw);
    const sizes = readSizes(raw, LIMITS);
    const patch: Partial<WardrobeSpec> = { ...sizes.patch };
    const questions = [...sizes.questions, ...(current ? [] : sizes.missing.map((key) => text.missing[key]))];
    const { confidence } = sizes;

    const count = readSectionCount(input);
    const { wanted, rejected } = readKinds(input);
    const { min, max } = LIMITS.sections;
    const filler = (["shelves", "rail", "drawers"] as const).find((kind) => !rejected.has(kind));
    const removes = current?.sections.some((kind) => rejected.has(kind)) ?? false;
    if (count !== null && count > max) questions.push(text.tooManySections(count, max));
    else if (count !== null && count < min) questions.push(text.noSections);
    else if (filler && (count !== null || wanted.length || removes)) {
      const distinct = wanted.filter((kind, i) => kind !== wanted[i - 1]);
      const kinds = count === wanted.length ? wanted : distinct;
      const total = count ?? Math.min(max, Math.max(current?.sections.length ?? 0, kinds.length));
      patch.sections = Array.from({ length: total }, (_, i) => {
        const kind = kinds[Math.min(i, kinds.length - 1)] ?? current?.sections[i] ?? filler;
        return rejected.has(kind) ? filler : kind;
      });
      confidence.sections = kinds.length === total ? 0.9 : 0.6;
      if (!kinds.length && removes) questions.push(text.replace);
      else if (!kinds.length && !current) questions.push(text.missing.kinds);
    } else if (!current || removes) questions.push(text.missing.sections);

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

    if (current && !questions.length && !Object.keys(patch).length && !rejected.size) questions.push(text.nothingFound);
    return { patch, questions, confidence };
  },
};
