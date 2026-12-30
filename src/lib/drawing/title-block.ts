import { t } from "@/lib/i18n";
import { FONT, INK, Sheet, n, textWidth } from "./svg";
import type { Drawing } from "@/lib/contracts";

const text = t.explode.block;
const GREY = "#565b61";

/**
 * What a drawing says about itself, after ISO 7200. What is not known stays an
 * empty field on the paper: nothing is made up.
 */
export interface DocumentInfo {
  /** Workshop the drawing belongs to. */
  owner?: string | undefined;
  /** Number of the document: that of the order. */
  number?: string | undefined;
  /** Name of the furniture. */
  title?: string | undefined;
  /** What kind of drawing it is. */
  type?: string | undefined;
  /** Day it was made, as it is to be printed. */
  date?: string | undefined;
  drawnBy?: string | undefined;
  /** Mostly empty: the maker signs by hand. */
  approvedBy?: string | undefined;
  /** 0 for the first copy, one more after every change. */
  revision?: number | undefined;
  sheet?: { no: number; of?: number | undefined } | undefined;
  scale?: string | undefined;
  status?: string | undefined;
  /** Only `true` takes the note about unconfirmed fastener rules off the drawing. */
  confirmed?: boolean | undefined;
  /** Smallest width and height measured in the customer's room, mm. */
  room?: { width?: number | undefined; height?: number | undefined } | undefined;
}

export const BLOCK = { height: 28.5, least: 138 } as const;
const ROW = BLOCK.height / 3;

/** Shortens words that are longer than their field. */
function fit(words: string, width: number, size: number) {
  if (textWidth(words, size) <= width) return words;
  let short = words;
  while (short.length > 1 && textWidth(`${short}…`, size) > width) short = short.slice(0, -1).trimEnd();
  return `${short}…`;
}

/** Draws the block with its upper left corner at x, y. */
export function drawBlock(sheet: Sheet, info: DocumentInfo, x: number, y: number, width: number) {
  const [a, b, c] = [width * 0.24, width * 0.67, width * 0.85];
  const line = (x1: number, y1: number, x2: number, y2: number, bold = false) => `<path d="M${n(x + x1)} ${n(y + y1)}L${n(x + x2)} ${n(y + y2)}" stroke="${INK}" stroke-width="${bold ? 0.5 : 0.25}"/>`;
  sheet.add(
    `<g data-block="">${`<rect x="${n(x)}" y="${n(y)}" width="${n(width)}" height="${n(BLOCK.height)}" fill="#fff" stroke="${INK}" stroke-width=".5"/>`}` +
      [a, b, c].map((at) => line(at, 0, at, BLOCK.height)).join("") +
      line(0, ROW, a, ROW) + line(b, ROW, width, ROW) + line(0, 2 * ROW, width, 2 * ROW) + "</g>",
  );
  const field = (name: string, value: string | undefined, from: number, to: number, row: number, rows = 1) => {
    const room = to - from - 3;
    sheet.text(fit(name, room, FONT), x + from + 1.5, y + row * ROW + 2.8, { anchor: "start", color: GREY, weight: 480 });
    if (!value) return;
    const size = rows > 1 ? Math.max(FONT, Math.min(7, (FONT * 1.02 * room) / textWidth(value))) : FONT;
    sheet.text(fit(value, room, size), x + from + 1.5, y + (row + rows) * ROW - (rows > 1 ? 5 : 2.6), { anchor: "start", size });
  };
  const { sheet: page } = info;
  field(text.owner, info.owner, 0, a, 0);
  field(text.drawnBy, info.drawnBy, 0, a, 1);
  field(text.approvedBy, info.approvedBy, 0, a, 2);
  field(text.title, info.title, a, b, 0, 2);
  field(text.type, info.type, a, b, 2);
  field(text.number, info.number, b, c, 0);
  field(text.date, info.date, b, c, 1);
  field(text.scale, info.scale, b, c, 2);
  field(text.sheet, page && (page.of === undefined ? String(page.no) : `${page.no} / ${page.of}`), c, width, 0);
  field(text.revision, info.revision === undefined ? undefined : String(info.revision), c, width, 1);
  field(text.status, info.status, c, width, 2);
}

/** The block alone, for pages that are not one drawing. */
export function titleBlock(info: DocumentInfo, width = 186): Drawing {
  const sheet = new Sheet();
  drawBlock(sheet, info, 0.25, 0.25, width - 0.5);
  return sheet.done(width, BLOCK.height + 0.5, 1, [info.number, info.title, info.type].filter(Boolean).join(", "));
}

/** The same in one line for the head of every other page. */
export function titleLine({ number, title, date, revision, sheet }: DocumentInfo): string {
  return [
    number,
    title,
    date,
    revision === undefined ? undefined : `${text.revision.toLowerCase()} ${revision}`,
    sheet && `${sheet.no}${sheet.of === undefined ? "" : ` / ${sheet.of}`}-${text.sheet.toLowerCase()}`,
  ]
    .filter(Boolean)
    .join(" · ");
}
