import { bandText, tableOf, type Row } from "@/features/explode/table";
import { kindOf, type Drawing, type Maker, type Order } from "@/lib/contracts";
import { drawings, drillingPlans, explodedSheet, generalSheet, partPatterns, titleLine, variantsOf, type DocumentInfo } from "@/lib/drawing";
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
/** Air between a list and the words under it. */
const FOOT = 3;
const HARDWARE_ROW = 5.8;
/** Over a pattern of holes: a rule, its name, and as many lines of words as it needs. */
const PATTERN = 8.4;
const WORDS = 4.6;
/** Width of half a page, and of a letter of those words, on average and on the safe side. */
export const HALF_MM = 90;
const LETTER = 1.86;

export interface PartBlock {
  material: PartRow["material"];
  rows: PartRow[];
}

/** What `bandText` adds to a band that is too thin to be taken off when sawing. */
const THIN = ` (${t.explode.card.thinBand("", "").split(" (")[1]}`;

/** One way in which boards of a number are drilled. */
export interface Pattern {
  /** "part-2", "part-2-2": where the parts list sends its reader. */
  key: string;
  no: number;
  /** "2a, 2b": the same as on the drawings. */
  names: string;
  name: string;
  qty: number;
  /** Where they stand and what they are made of. */
  note: string;
  drawing: Drawing;
  /** Small enough to have another one beside it. Alone it is drawn on all of the page. */
  half: boolean;
  whole: () => Drawing;
}

/** Not worth a table of their own, which would only repeat the parts list. */
const FEW = 2;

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
  /** One, or two beside each other. */
  patterns?: Pattern[];
  /** Under a parts list: numbers that come with letters, "a–h". */
  letters?: ReadonlyMap<number, string>;
  /** So few boards without holes that a line under the parts list says it all. */
  inList?: boolean;
  /** Lines under the last of them: how the drawings are read. */
  foot?: string[];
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
  const letters = new Map(
    drilled.flatMap(({ no, item }) => {
      const all = variantsOf(input, item).map(({ name }) => name.slice(String(no).length));
      return all.length > 1 ? [[no, `${all[0]}–${all.at(-1)}`] as const] : [];
    }),
  );
  const few = plain.length > 0 && plain.length <= FEW;
  const foot = [
    ...(few ? [text.undrilled(plain.map(({ no }) => no).join(", "))] : []),
    ...[...letters].slice(0, 1).map((own) => text.lettersNote(own.join(""))), ...(drilled.length > 0 ? [t.explode.paper.thickLine] : [])];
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
          height: listHeight(list) + (i === all.length - 1 ? FOOT + foot.length * ROW : 0) + AIR,
          letters,
          foot: i === all.length - 1 ? foot : [],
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
                inList: few,
              },
            ],
          },
        ]
      : []),
    ...drilled.map(
      ({ no, name, place, material }): PieceMaker => ({
        key: `part-${no}`,
        group: "parts",
        make: () =>
          partPatterns(input, no).map(({ variants, half, drawing, whole }, i) => {
            // Left and right on one drawing: how many of each.
            const where = variants.map((own) => [variants.length > 1 ? `${own.name}: ${text.pieces(own.partIds.length)}` : "", own.where || place, own.mirrored ? t.explode.paper.mirrored : ""].filter(Boolean).join(", ")).filter(Boolean);
            const qty = variants.reduce((sum, own) => sum + own.partIds.length, 0);
            const names = variants.map((own) => own.name).join(", ");
            const key = i ? `part-${no}-${i + 1}` : `part-${no}`;
            return rowOf([{ key, no, names, name, qty, note: capital([...where, ...(drawing.svg.includes("data-hole") ? [] : [text.noHoles]), material].join(" · ")), drawing, half, whole }]);
          }),
      }),
    ),
  ];
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Patterns that share a line of the page. */
function rowOf(patterns: Pattern[]): Piece {
  const [first] = patterns;
  const lines = Math.max(...patterns.map(({ note, drawing }) => Math.ceil((note.length * LETTER) / drawing.width)));
  return {
    key: `row-${first!.key}`,
    group: "parts",
    title: `${first!.names} ${first!.name}`,
    height: PATTERN + lines * WORDS + Math.max(...patterns.map(({ drawing }) => drawing.height)) + AIR,
    drawing: first!.drawing,
    patterns,
    nos: [...new Set(patterns.map(({ no }) => no))],
  };
}

/** What is printed when only some kinds are wanted. */
export const chosenPieces = (pieces: Piece[], chosen: ReadonlySet<DocumentGroup>) => inPairs(pieces.filter(({ group, inList }) => chosen.has(group) && !(inList && chosen.has("lists"))));

/** Small patterns two by two, by number. Left and right of one board are not torn apart when they can be compared. */
export function inPairs(pieces: Piece[]): Piece[] {
  const all = pieces.flatMap(({ patterns = [] }) => patterns);
  const out: Piece[] = [];
  for (let i = 0; i < all.length; i++) {
    const [own, next, after] = [all[i]!, all[i + 1], all[i + 2]];
    const torn = after?.half && next?.no === after.no && own.no !== after.no && all.filter(({ no }) => no === after.no).length % 2 === 0;
    if (own.half && next?.half && !torn) {
      out.push(rowOf([own, next]));
      i++;
    } else out.push(rowOf([own.half ? { ...own, half: false, drawing: own.whole() } : own]));
  }
  return [...pieces.filter(({ patterns }) => !patterns), ...out];
}

/** Boards that are only sawn and banded say everything in one line of a table. */
const holed = (input: ReturnType<typeof drawingInput>, { item }: Row) => drillingPlans(input, item).some(({ marks }) => marks.length > 0);

type Packed = Pick<Piece, "key" | "group" | "height" | "nos" | "plain">;

/** Air between drawings, up to so much more of it, when a page has some left: it ends even and has room for a pencil. */
const SPREAD = 14;
export function spreadOf(page: Pick<Piece, "height" | "patterns">[]): number {
  if (page.length < 2 || !page.some(({ patterns }) => patterns)) return 0;
  return Math.max(0, Math.min(SPREAD, (PAGE_MM - page.reduce((sum, { height }) => sum + height, 0)) / (page.length - 1)));
}

/** Rows of a list grow by so much at most when its page has room: easier to follow with a finger and to tick off. */
const TALLER = 2;
export function tallerOf(page: Pick<Piece, "height" | "list" | "plain">[]): number {
  const rows = page.reduce((sum, piece) => sum + rowsOf(piece), 0);
  if (rows === 0 || !page.some(({ list }) => list)) return 0;
  return Math.max(0, Math.min(TALLER, (PAGE_MM - page.reduce((sum, { height }) => sum + height, 0)) / rows));
}
export const rowsOf = ({ list = [], plain = [] }: Pick<Piece, "list" | "plain">) => list.reduce((sum, { rows }) => sum + rows.length, 0) + plain.length;

/** So many lines further may be looked for something that fills a page. */
const AHEAD = 6;

/**
 * Everything in its order, so that a page is found without looking it up. Only a
 * page that would stay half empty takes something small from a little further.
 */
export function packPages<T extends Packed>(items: T[]): T[][] {
  const pages: T[][] = [];
  const order = new Map(items.map((item, i) => [item, i]));
  const used = (page: T[]) => page.reduce((sum, { height }) => sum + height, 0);
  const fits = (page: T[], item: T) => used(page) + item.height <= PAGE_MM;

  for (const groups of [["overview"], ["lists", "sheets"]] as DocumentGroup[][]) {
    const from = pages.length;
    for (const item of items.filter(({ group }) => groups.includes(group))) {
      // Two pages of a list stay behind each other.
      const page = item.group === "lists" ? undefined : pages.slice(from).find((own) => fits(own, item));
      if (page) page.push(item);
      else pages.push([item]);
    }
  }
  const rest = items.filter(({ group }) => group === "parts");
  // The table of boards without holes belongs to the parts list, where there is room under it.
  const table = rest[0]?.plain ? pages.find((page) => page[0]!.group !== "overview" && fits(page, rest[0]!)) : undefined;
  if (table) table.push(...rest.splice(0, 1));
  /** Lines of one part stay together: only what is alone may be moved. */
  const alone = (item: T) => !items.some((other) => other !== item && other.nos?.some((no) => item.nos?.includes(no)));
  while (rest.length > 0) {
    // Drilling may begin under the last sheet of the saw.
    const page = pages.at(-1);
    let next = page && page[0]!.group !== "overview" && fits(page, rest[0]!) ? 0 : -1;
    if (page && next < 0 && page[0]!.group !== "overview" && used(page) < PAGE_MM * 0.8) next = rest.findIndex((item, i) => i > 0 && i <= AHEAD && alone(item) && fits(page, item));
    if (next < 0) pages.push(rest.splice(0, 1));
    else page!.push(...rest.splice(next, 1));
  }
  return pages.map((page) => page.sort((a, b) => order.get(a)! - order.get(b)!));
}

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
      if (listHeight(pages.at(-1)!) + need + FOOT + 2 * ROW + AIR > PAGE_MM) {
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
