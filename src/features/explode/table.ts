import type { DrawingInput, FurnitureBuild, HardwareItem, MaterialCutPlan, NumberedPart, Part, TierSelection } from "@/lib/contracts";
import { toCsv } from "@/features/maker/csv";
import { formatDecimal } from "@/features/maker/describe";
import { edgeText, materialName } from "@/features/maker/parts";
import { drillingPlans, mm } from "@/lib/drawing";
import { numberParts } from "@/lib/engine";
import { letterOf } from "@/lib/explode/shapes";
import { t } from "@/lib/i18n";

const text = t.explode;

/** One line of the parts list, in the words that are shown. */
export interface Row {
  no: number;
  item: NumberedPart;
  name: string;
  /** Tells apart rows with the same name: "2-boʻlim", "chap". Empty when the name is enough. */
  place: string;
  /** Size to saw, "712 × 559". Bars have only a length. */
  cut: string;
  finished: string;
  material: string;
  edge: string;
  /** "Oq LDSP, 2-list (3 ta)". null: not sawn from a sheet. */
  sheets: string | null;
  fasteners: { line: Line; count: number }[];
}

/** One line of the fastener list. */
export interface Line {
  letter: string;
  item: HardwareItem;
  name: string;
  /** "3,5×16" */
  size: string;
  /** What it holds together and how many there. */
  pairs: { a: string; b: string; nos: number[]; qty: number }[];
}

export interface Table {
  rows: Row[];
  lines: Line[];
  parts: number;
  fasteners: number;
}

/** Everything the lists, the card, the CSV and the print say. One source, so they cannot differ. */
export function tableOf(build: FurnitureBuild, selection: TierSelection, plans: MaterialCutPlan[]): Table {
  const numbered = numberParts(build, selection, plans);
  const byId = new Map(build.parts.map((p) => [p.id, p]));
  const noOf = new Map(numbered.flatMap((row) => row.partIds.map((id) => [id, row.no] as const)));
  const nameOf = (id: string) => t.engine.parts[byId.get(id)!.name];
  const units = [...new Set(build.parts.flatMap((p) => (p.unit === undefined ? [] : [p.unit])))];

  const lines = build.hardwareItems.flatMap((item, i): Line[] => {
    if (item.places.length === 0) return [];
    const pairs = new Map<string, Line["pairs"][number]>();
    const places = item.places;
    for (const place of places) {
      const ends = place.joins.map((a) =>
        a.kind === "part" ? { name: nameOf(a.id), no: noOf.get(a.id) } : { name: a.kind === "place" ? holderName(build, a.id) : text.ends[a.kind], no: undefined },
      );
      const [a, b] = ends as [(typeof ends)[number], (typeof ends)[number]];
      const key = `${a.name}/${b.name}`;
      const pair = pairs.get(key) ?? { a: a.name, b: b.name, nos: [], qty: 0 };
      pair.qty++;
      pair.nos = [...new Set([...pair.nos, ...ends.flatMap((end) => end.no ?? [])])].sort((x, y) => x - y);
      pairs.set(key, pair);
    }
    return [{ letter: letterOf(i), item, name: t.engine.hardware[item.type], size: item.size.replace(".", ","), pairs: [...pairs.values()].sort((a, b) => b.qty - a.qty) }];
  });

  // Handles of doors and of drawers have screws of their own length.
  for (const line of lines) {
    const twin = lines.some((other) => other !== line && other.item.type === line.item.type);
    const parts = line.item.places.flatMap((place) => place.joins.flatMap((a) => (a.kind === "part" ? [byId.get(a.id)!] : [])));
    if (twin && parts.length > 0 && parts.every((p) => p.name === "door")) line.name = text.forDoor(line.name);
    else if (twin && parts.length > 0 && parts.every((p) => p.drawer !== undefined)) line.name = text.forDrawer(line.name);
  }

  const rows = numbered.map((item): Row => {
    const ids = new Set(item.partIds);
    const size = (a: number, b: number) => (b > 0 ? `${mm(a)} × ${mm(b)}` : mm(a));
    return {
      no: item.no,
      item,
      name: t.engine.parts[item.name],
      place: placeOf(item, numbered, byId, units),
      cut: size(item.cutA, item.cutB),
      finished: size(item.a, item.b),
      material: materialName(item.material),
      edge: edgeText(item.edges),
      sheets: sheetsText(item),
      fasteners: lines.flatMap((line) => {
        const count = line.item.places.filter((place) => place.joins.some((a) => a.kind === "part" && ids.has(a.id))).length;
        return count > 0 ? [{ line, count }] : [];
      }),
    };
  });
  return { rows, lines, parts: build.parts.length, fasteners: lines.reduce((sum, line) => sum + line.item.qty, 0) };
}

const holderName = (build: FurnitureBuild, id: string) => {
  const item = build.hardwareItems.find((own) => own.places.some((place) => place.id === id));
  return item ? t.engine.hardware[item.type] : "";
};

function sheetsText({ material, sheets }: NumberedPart): string | null {
  if (sheets.length === 0) return null;
  const counts = new Map<number, number>();
  for (const { sheet } of sheets) counts.set(sheet, (counts.get(sheet) ?? 0) + 1);
  const list = [...counts].sort(([a], [b]) => a - b).map(([sheet, count]) => (counts.size > 1 ? text.sheetCount(sheet, count) : text.sheet(sheet)));
  return `${materialName(material)}, ${list.join(", ")}`;
}

/** Rows of one name are told apart by their carcass, their section or their side, whichever does it. */
function placeOf(row: NumberedPart, all: NumberedPart[], byId: ReadonlyMap<string, Part>, units: string[]): string {
  const same = all.filter((other) => other.name === row.name);
  if (same.length < 2) return "";
  const own = (item: NumberedPart) => item.partIds.map((id) => byId.get(id)!);
  const range = (values: (number | undefined)[], word: (list: string) => string) => {
    const found = [...new Set(values)].filter((v): v is number => v !== undefined).sort((a, b) => a - b);
    return found.length === 0 || found.length > 3 ? "" : word(found.map((v) => v + 1).join(", "));
  };
  // Counted from the left, all boards of this name together.
  const columns = [...new Set(same.flatMap((item) => own(item).map((p) => p.x)))].sort((a, b) => a - b);
  const fromLeft = (item: NumberedPart) => {
    const found = [...new Set(own(item).map((p) => columns.indexOf(p.x)))].sort((a, b) => a - b);
    const [first, last] = [found[0]!, found.at(-1)!];
    if (last - first !== found.length - 1) return "";
    if (columns.length === 2 && first === last) return first === 0 ? text.ends.left : text.ends.right;
    return columns.length < 2 ? "" : text.fromLeft(first === last ? String(first + 1) : `${first + 1}–${last + 1}`);
  };
  const height = (item: NumberedPart) => Math.min(...own(item).map((p) => p.y + p.h / 2));
  const [low, high] = same.map((item) => own(item).map((p) => p.y + p.h / 2)).sort((a, b) => Math.min(...a) - Math.min(...b)) as [number[], number[]];
  const schemes: ((item: NumberedPart) => string)[] = [
    (item) => range(own(item).map((p) => (p.unit === undefined ? undefined : units.indexOf(p.unit))), text.inUnit),
    (item) => range(own(item).map((p) => p.section), text.inSection),
    fromLeft,
    (item) => range(own(item).map((p) => p.drawer), text.inDrawer),
    ...(same.length === 2 && Math.max(...low) < Math.min(...high) ? [(item: NumberedPart) => (height(item) === Math.min(...same.map(height)) ? text.ends.low : text.ends.high)] : []),
  ];
  for (const scheme of schemes) {
    const words = same.map(scheme);
    if (words.every(Boolean) && new Set(words).size === words.length) return scheme(row);
  }
  // Not all of them, but this one can be told from the others.
  for (const scheme of schemes) {
    const word = scheme(row);
    if (word && same.every((other) => other === row || scheme(other) !== word)) return word;
  }
  return "";
}

/** "old 0,4 mm": the sides by the names they have on the drawing. */
export function bandText(input: DrawingInput, row: Row): string {
  const plan = drillingPlans(input, row.item)[0];
  if (!plan) return row.edge;
  const { ends, bands } = plan;
  const sides = (["top", "bottom", "left", "right"] as const).filter((side) => bands[side] > 0);
  if (sides.length === 0) return text.card.none;
  const sizes = [...new Set(sides.map((side) => bands[side]))];
  const band = (names: string, mm: number) => (mm < 1 ? text.card.thinBand : text.card.band)(names, formatDecimal(mm));
  if (sides.length === 4 && sizes[0]! >= 1 && sizes.length === 1) return text.card.allSides(formatDecimal(sizes[0]!));
  return sizes.map((mm) => band(sides.filter((side) => bands[side] === mm).map((side) => ends[side]).join(", "), mm)).join("; ");
}

/** Parts first, then fasteners: one file for the workshop. */
export function explodeCsv(table: Table, orderRef = ""): string {
  const h = t.maker.parts.csvHeader;
  const f = text.csv;
  return toCsv([
    [h.order, h.no, h.name, f.place, h.material, f.thickness, h.cutA, h.cutB, h.a, h.b, h.qty, h.a1, h.a2, h.b1, h.b2, f.sheets],
    ...table.rows.map(({ no, item, name, place, material, sheets }) => [
      orderRef, no, name, place, material, item.thickness, item.cutA, item.cutB, item.a, item.b, item.qty,
      item.edges.a1, item.edges.a2, item.edges.b1, item.edges.b2, sheets ?? "",
    ]),
    [],
    [h.order, f.letter, f.fastener, f.size, h.qty, f.where, f.note],
    ...table.lines.map(({ letter, item, name, size, pairs }) => [
      orderRef, letter, name, size, item.qty, pairs.map(({ a, b, qty }) => `${a} + ${b}: ${qty}`).join(", "), t.engine.rulesUnconfirmed,
    ]),
  ]);
}
