import { bandText, tableOf, type Row } from "@/features/explode/table";
import { kindOf, type Drawing, type Maker, type Order } from "@/lib/contracts";
import { drawings, drillingPlans, explodedSheet, generalSheet, partSheets, titleLine, type DocumentInfo } from "@/lib/drawing";
import { INK, LINE, Sheet, n, textWidth } from "@/lib/drawing/svg";
import { explode } from "@/lib/explode";
import { formatNumber, todayIso } from "@/lib/format";
import { t } from "@/lib/i18n";
import { drawingInput, rulesOfOrder, sheetsOf, type OrderWork, type PlanSheet } from "./order-work";
import { materialsOf, pairText, type PartRow } from "./parts";
import { hardwareRows } from "./parts-table";

const text = t.maker.documents;

export type DocumentGroup = "overview" | "lists" | "sheets" | "parts";
/** In the order in which they are printed: what is sawn comes before what is drilled. */
export const GROUPS: DocumentGroup[] = ["overview", "lists", "sheets", "parts"];

/** The fasteners of the set are counted by these rules, so every page asks here whether they are confirmed. */
export const rulesConfirmed = (order: Pick<Order, "cutRules">, { hardwareRules }: Pick<Maker, "hardwareRules">) => rulesOfOrder(order, hardwareRules)?.confirmed === true;

/** What is known about an order, for the title block. The maker signs by hand, so nobody is named there. */
export function documentInfo(order: Pick<Order, "number" | "spec" | "room" | "siteMeasured" | "revision" | "cutRules">, maker: Pick<Maker, "name" | "hardwareRules">): DocumentInfo {
  return {
    owner: maker.name,
    number: order.number,
    // Its field is narrow, and the sizes are on the drawing itself.
    title: t.engine.kinds[kindOf(order.spec)],
    date: todayIso().split("-").reverse().join("."),
    drawnBy: t.explode.block.program,
    // Unknown for an old order: the field stays empty.
    revision: order.revision,
    confirmed: rulesConfirmed(order, maker),
    room: { width: Math.min(...order.room.widths), height: Math.min(...order.room.heights) },
    status: order.siteMeasured ? text.toApprove : t.explode.block.preliminary,
  };
}

/** One line at the head of the other pages: with the sizes, for a page that is alone on the bench. */
export const pageLine = (info: DocumentInfo, { width, height, depth }: Order["spec"]) =>
  titleLine({ ...info, title: `${info.title}, ${[width, height, depth].map(formatNumber).join(" × ")}` });

export const generalDrawing = (work: OrderWork, { selection }: Pick<Order, "selection">, info: DocumentInfo): Drawing =>
  generalSheet(drawingInput(work, selection), info);

/* Millimetres of paper. The same numbers are in documents.css. */

/** Room for pieces on an upright A4 page, under its line. */
export const PAGE_MM = 262;
const HEADING = 7;
/** Air under a piece. */
const AIR = 2.5;
const HEAD = 6;
const ROW = 5.7;
const MATERIAL = 7.5;
const HARDWARE_ROW = 5.8;

export interface PartBlock {
  material: PartRow["material"];
  rows: PartRow[];
}

/** What `bandText` adds to a band that is too thin to be taken off when sawing. */
const THIN = ` (${t.explode.card.thinBand("", "").split(" (")[1]}`;

/** Something that stands on a page as a whole. */
export interface Piece {
  key: string;
  group: DocumentGroup;
  title: string;
  note?: string;
  /** With its heading and the air under it, mm. */
  height: number;
  drawing?: Drawing;
  list?: PartBlock[];
  plain?: { row: Row; edge: string }[];
  hardware?: true;
  /** Parts that are described here. */
  nos?: number[];
}

/** Makes its pieces only when asked: there can be forty of them. */
export interface PieceMaker {
  key: string;
  group: DocumentGroup;
  make: () => Piece[];
}

/** A sheet with its usable rest: on paper too it must not look like waste. */
function withOffcuts(drawing: Drawing, { offcuts }: PlanSheet): Drawing {
  // The board is the first rectangle of the drawing.
  const [, left, top] = drawing.svg.match(/<rect x="([\d.]+)" y="([\d.]+)"/)!.map(Number);
  const paper = new Sheet();
  for (const rest of offcuts) {
    const [x, y, w, h] = [left! + rest.x * drawing.scale, top! + rest.y * drawing.scale, rest.w * drawing.scale, rest.h * drawing.scale];
    paper.add(`<rect data-offcut="${rest.w}x${rest.h}" x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" fill="#fff" stroke="${INK}" stroke-width="${LINE}" stroke-dasharray="2.4 1.2"/>`);
    const turn = h > w;
    const [along, across] = turn ? [h, w] : [w, h];
    const size = pairText(rest.w, rest.h);
    const at = (e: number) => (turn ? ([x + w / 2 + e, y + h / 2] as const) : ([x + w / 2, y + h / 2 + e] as const));
    if (across >= 11 && along >= textWidth(size) + 1.5) {
      paper.text(t.maker.plan.offcut, ...at(-2.4), { turn, weight: 760 });
      paper.text(size, ...at(2.8), { turn });
    } else if (across >= 4 && along >= textWidth(`${t.maker.plan.offcut} ${size}`) + 1.5) paper.text(`${t.maker.plan.offcut} ${size}`, ...at(0), { turn });
  }
  return { ...drawing, svg: drawing.svg.replace("</svg>", `${paper.out.join("")}</svg>`), labels: [...drawing.labels, ...paper.labels] };
}

/** Everything after the cover and the general drawing. */
export function documentPieces(work: OrderWork, { selection }: Pick<Order, "selection">): PieceMaker[] {
  const input = drawingInput(work, selection);
  const { build, plans, rows, fasteners } = work;
  const drawn = (key: string, group: DocumentGroup, title: string, own: Drawing[], more: Partial<Piece> = {}): Piece[] =>
    own.map((drawing, i) => ({
      key: i ? `${key}-${i + 1}` : key,
      group,
      title: own.length > 1 ? text.partOf(title, i + 1, own.length) : title,
      height: HEADING + drawing.height + AIR,
      drawing,
      ...more,
    }));
  const described = tableOf(build, selection, plans).rows.filter(({ item }) => item.material !== null);
  const [drilled, plain] = [described.filter((row) => holed(input, row)), described.filter((row) => !holed(input, row))];
  // Said once at the head of the table, not in each of its rows.
  const edges = plain.map((row) => bandText(input, row));
  const short = (edge: string) => edge.replaceAll(THIN, "");
  const plainNote = edges.some((edge) => edge.includes(THIN)) ? `${text.plainNote} ${text.thinNote}` : text.plainNote;
  return [
    { key: "exploded", group: "overview", make: () => drawn("exploded", "overview", text.names.exploded, [explodedSheet({ ...input, plan: explode(build) })], { note: text.sameNumbers }) },
    {
      key: "hardware",
      group: "overview",
      make: () => [{ key: "hardware", group: "overview", title: text.names.hardware, note: t.maker.hardware.total(fasteners), height: HEADING + Math.ceil(hardwareRows(build, selection).length / 2) * HARDWARE_ROW + AIR, hardware: true }],
    },
    {
      key: "list",
      group: "lists",
      make: () =>
        partPages(rows).map((list, i, all) => ({
          key: `list-${i}`,
          group: "lists",
          title: all.length > 1 ? text.partOf(text.names.parts, i + 1, all.length) : text.names.parts,
          height: listHeight(list) + AIR,
          ...(list.some(({ rows }) => rows.some(({ item: { edges } }) => Object.values(edges).some((mm) => mm > 0 && mm < 1))) && { note: text.thinNote }),
          list,
        })),
    },
    ...sheetsOf(plans).map(
      (sheet): PieceMaker => ({
        key: sheet.key,
        group: "sheets",
        make: () => {
          const { key, material, index, total } = sheet;
          const drawing = drawings.sheet({ ...input, plan: plans.find((plan) => plan.material === material)! }, index);
          return drawn(key, "sheets", text.names.sheet(t.engine.materials[material], index, total), [withOffcuts(drawing, sheet)]);
        },
      }),
    ),
    ...(plain.length
      ? [
          {
            key: "plain",
            group: "parts" as const,
            make: (): Piece[] => [
              {
                key: "plain",
                group: "parts",
                title: text.names.plain,
                note: plainNote,
                height: HEADING + HEAD + plain.length * ROW + AIR,
                plain: plain.map((row, i) => ({ row, edge: short(edges[i]!) })),
                nos: plain.map(({ no }) => no),
              },
            ],
          },
        ]
      : []),
    ...drilled.map(
      ({ no, name, place, material, item }): PieceMaker => ({
        key: `part-${no}`,
        group: "parts",
        make: () => {
          const sheets = drawn(`part-${no}`, "parts", text.names.part(no, name, item.qty), partSheets(input, no), { note: [place, material].filter(Boolean).join(", "), nos: [no] });
          // Of one height, so that packPages can put them in their order wherever they landed.
          const height = Math.max(...sheets.map((sheet) => sheet.height));
          return sheets.map((sheet) => ({ ...sheet, height }));
        },
      }),
    ),
  ];
}

/** Boards that are only sawn and banded say everything in one line of a table. */
const holed = (input: ReturnType<typeof drawingInput>, { item }: Row) => drillingPlans(input, item).some(({ marks }) => marks.length > 0);

type Packed = Pick<Piece, "key" | "group" | "height" | "nos">;

/**
 * As few pages as possible, without half empty ones. What is looked at, then what
 * is sawn, stay in their order. Drawings of single parts go where they fit: the
 * parts list says on which page each of them is. On a page they stand by number.
 */
export function packPages<T extends Packed>(items: T[]): T[][] {
  const order = new Map(items.map((item, i) => [item, i]));
  const byOrder = (a: T, b: T) => order.get(a)! - order.get(b)!;
  const used = (page: T[]) => page.reduce((sum, { height }) => sum + height, 0);
  const fits = (page: T[], item: T) => used(page) + item.height <= PAGE_MM;

  const first: T[][] = [];
  for (const groups of [["overview"], ["lists", "sheets"]] as DocumentGroup[][]) {
    const own: T[][] = [];
    for (const item of items.filter(({ group }) => groups.includes(group))) {
      // Two pages of a list stay behind each other.
      const page = item.group === "lists" ? undefined : own.find((page) => fits(page, item));
      if (page) page.push(item);
      else own.push([item]);
    }
    first.push(...own);
  }
  const parts = items.filter(({ group }) => group === "parts").sort((a, b) => b.height - a.height || byOrder(a, b));
  const fill = (start: T[][]) => {
    const pages = start.map((page) => [...page]);
    for (const item of parts) {
      const page = pages.filter((page) => fits(page, item)).sort((a, b) => used(b) - used(a))[0];
      if (page) page.push(item);
      else pages.push([item]);
    }
    return pages;
  };
  // Drilling goes on the pages of the saw only when that saves paper.
  const [apart, together] = [[...first, ...fill([])], fill(first)];
  const pages = (together.length < apart.length ? together : apart).map((page) => page.sort(byOrder));
  // A page with room left is the last one, where a set may simply end.
  const roomy = (page: T[]) => used(page) < PAGE_MM * 0.6;
  // Pages of a part that takes several follow each other, whatever else is on them.
  const several = new Set(items.filter((item, i) => items.some((other, k) => k !== i && sameNo(item, other))));
  const lead = (page: T[]) => page.find((item) => several.has(item)) ?? page[0]!;
  const sorted = [...pages.slice(0, first.length), ...pages.slice(first.length).sort((a, b) => Number(roomy(a)) - Number(roomy(b)) || byOrder(lead(a), lead(b)))];
  // Its first sheet comes first: they are of one height, so they may change places.
  const queue = [...several].sort(byOrder);
  return sorted.map((page) =>
    page.map((item) => {
      if (!several.has(item)) return item;
      const [next] = queue.splice(queue.findIndex((other) => sameNo(item, other)), 1);
      return next!;
    }),
  );
}

const sameNo = (a: Packed, b: Packed) => a.nos?.length === 1 && b.nos?.length === 1 && a.nos[0] === b.nos[0];

/** Part number to the pages where it is drawn: "8", "14–16", "9, 12". `before`: pages that stand before these. */
export function pagesOf(pages: Packed[][], before: number): Map<number, string> {
  const found = new Map<number, Set<number>>();
  pages.forEach((page, i) => page.forEach(({ nos = [] }) => nos.forEach((no) => found.set(no, (found.get(no) ?? new Set()).add(before + i + 1)))));
  return new Map(
    [...found].map(([no, set]) => {
      const runs: [number, number][] = [];
      for (const at of set) {
        const last = runs.at(-1);
        if (last && at === last[1] + 1) last[1] = at;
        else runs.push([at, at]);
      }
      return [no, runs.map(([from, to]) => (from === to ? `${from}` : `${from}–${to}`)).join(", ")];
    }),
  );
}

const listHeight = (blocks: PartBlock[]) => HEADING + HEAD + blocks.reduce((sum, { rows }) => sum + MATERIAL + rows.length * ROW, 0);

/** The parts list cut into pages, by material as on the screen. */
export function partPages(rows: PartRow[]): PartBlock[][] {
  const pages: PartBlock[][] = [[]];
  for (const material of materialsOf(rows)) {
    let block: PartBlock | null = null;
    for (const row of rows.filter((item) => item.material === material)) {
      const need: number = ROW + (block ? 0 : MATERIAL);
      if (listHeight(pages.at(-1)!) + need + AIR > PAGE_MM) {
        pages.push([]);
        block = null;
      }
      if (!block) {
        block = { material, rows: [] };
        pages.at(-1)!.push(block);
      }
      block.rows.push(row);
    }
  }
  return pages.filter((page) => page.length);
}
