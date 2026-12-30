import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import type { Order } from "@/lib/contracts";
import { specForSelection } from "@/lib/engine";
import { SHEET_GAP, sheetsDxf } from "./dxf";
import { partLabels } from "./labels-list";
import { sheetsOf, workOf } from "./order-work";

/** Reads the file back the way a machine does: code, value, code, value. */
function rectangles(dxf: string, layer: string) {
  const lines = dxf.split("\r\n");
  const found: { x: number; y: number; w: number; h: number }[] = [];
  let xs: number[] | null = null;
  let ys: number[] = [];
  let entity = "";
  let on = "";
  for (let i = 0; i + 1 < lines.length; i += 2) {
    const code = Number(lines[i]);
    const value = lines[i + 1]!;
    if (code === 0) {
      entity = value;
      if (value === "POLYLINE") [xs, ys] = [[], []];
      if (value === "SEQEND" && xs && on === layer)
        found.push({ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
    } else if (code === 8) on = value;
    else if (entity === "VERTEX" && code === 10) xs!.push(Number(value));
    else if (entity === "VERTEX" && code === 20) ys.push(Number(value));
  }
  return found;
}

describe.each(samples.map((sample) => [sample.slug, sample] as const))("%s", (_, { spec, selection }) => {
  const order = { spec: specForSelection(spec, selection), selection, siteMeasured: true } as Pick<Order, "spec" | "selection" | "siteMeasured">;
  const work = workOf(order);
  const sheets = sheetsOf(work.plans);
  const dxf = sheetsDxf(sheets, ({ id }) => String(work.numbers.get(id)));

  it("has every sawn piece in its own place and size", () => {
    let left = 0;
    const expected = sheets.flatMap(({ sheet, placements }) => {
      const at = left;
      left += sheet.length + SHEET_GAP;
      return placements.map(({ x, y, w, h }) => ({ x: at + x, y: sheet.width - y - h, w, h }));
    });
    expect(rectangles(dxf, "DETAL")).toEqual(expected);
    expect(rectangles(dxf, "LIST").map(({ w, h }) => [w, h])).toEqual(sheets.map(({ sheet }) => [sheet.length, sheet.width]));
  });

  it("is plain text a machine from the nineties can read", () => {
    expect(dxf).toMatch(/^[\x20-\x7e\r\n]*$/);
    expect(dxf).not.toMatch(/undefined|NaN/);
    expect(dxf.endsWith("  0\r\nEOF\r\n")).toBe(true);
  });

  it("has one label for every board, sheet by sheet", () => {
    const labels = partLabels(work);
    const boards = work.rows.filter(({ material }) => material !== null).flatMap(({ item }) => item.partIds);
    expect(labels.map(({ key }) => key).toSorted()).toEqual(boards.toSorted());
    const sawn = labels.filter(({ sheet }) => sheet);
    expect(sawn.map(({ key }) => key)).toEqual(sheets.flatMap(({ placements }) => placements.map(({ id }) => id)));
    expect(labels.slice(0, sawn.length)).toEqual(sawn);
  });
});
