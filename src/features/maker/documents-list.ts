import type { Drawing, Order } from "@/lib/contracts";
import { drawings, partSheets } from "@/lib/drawing";
import { explode } from "@/lib/explode";
import { t } from "@/lib/i18n";
import { drawingInput, sheetsOf, type OrderWork } from "./order-work";
import { materialsOf, type PartRow } from "./parts";

const text = t.maker.documents;

export type DocumentGroup = "overview" | "parts" | "sheets";

/** One drawing, or a few pages of it. Made only when asked for: there can be forty of them. */
export interface DocumentDrawing {
  key: string;
  group: DocumentGroup;
  title: string;
  draw: () => Drawing[];
}

export function documentDrawings(work: OrderWork, { selection }: Pick<Order, "selection">): DocumentDrawing[] {
  const input = drawingInput(work, selection);
  const { build, plans, rows } = work;
  return [
    { key: "front", group: "overview", title: text.names.front, draw: () => [drawings.front(input)] },
    { key: "side", group: "overview", title: text.names.side, draw: () => [drawings.side(input)] },
    { key: "exploded", group: "overview", title: text.names.exploded, draw: () => [drawings.exploded({ ...input, plan: explode(build) })] },
    ...rows
      // Bought metal is only cut to length: its row in the table says it all.
      .filter(({ material }) => material !== null)
      .map(({ no, name, item }): DocumentDrawing => ({ key: `part-${no}`, group: "parts", title: text.names.part(no, name, item.qty), draw: () => partSheets(input, no) })),
    ...sheetsOf(plans).map(
      ({ key, material, index, total }): DocumentDrawing => ({
        key,
        group: "sheets",
        title: text.names.sheet(t.engine.materials[material], index, total),
        draw: () => [drawings.sheet({ ...input, plan: plans.find((plan) => plan.material === material)! }, index)],
      }),
    ),
  ];
}

/** Room under the header of an A4 page, mm. */
const PAGE_MM = 256;
/** A name over a drawing and the air under it. */
const CAPTION_MM = 12;

/** Puts drawings under each other as long as they fit at their real size. The order never changes. */
export function packPages<T extends { height: number; group: DocumentGroup }>(items: T[]): T[][] {
  const pages: T[][] = [];
  let used = Infinity;
  for (const item of items) {
    const need = item.height + CAPTION_MM;
    // An overview has the page for itself.
    if (used + need > PAGE_MM || item.group === "overview") {
      pages.push([]);
      used = 0;
    }
    pages.at(-1)!.push(item);
    used += need;
  }
  return pages;
}

/** Lines of a table that fit on one A4 page under its header. */
const LINES = 34;
/** A material name takes the room of so many rows. */
const HEADING_LINES = 1.6;

/** The parts list cut into pages, by material as on the screen. */
export function partPages(rows: PartRow[]): { material: PartRow["material"]; rows: PartRow[] }[][] {
  const pages: { material: PartRow["material"]; rows: PartRow[] }[][] = [[]];
  let used = 0;
  for (const material of materialsOf(rows)) {
    let block: { material: PartRow["material"]; rows: PartRow[] } | null = null;
    for (const row of rows.filter((item) => item.material === material)) {
      const need = 1 + (block ? 0 : HEADING_LINES);
      if (used + need > LINES) {
        pages.push([]);
        used = 0;
        block = null;
      }
      if (!block) {
        block = { material, rows: [] };
        pages.at(-1)!.push(block);
        used += HEADING_LINES;
      }
      block.rows.push(row);
      used += 1;
    }
  }
  return pages.filter((page) => page.length);
}
