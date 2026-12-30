import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import { DEFAULT_HARDWARE_RULES, type Order } from "@/lib/contracts";
import { specForSelection } from "@/lib/engine";
import { explode } from "@/lib/explode";
import { titleLine } from "@/lib/drawing";
import { GROUPS, PAGE_MM, documentInfo, documentPieces, generalDrawing, packPages, pagesOf, partPages, rulesConfirmed } from "./documents-list";
import { rulesOfOrder, sheetsOf, workOf } from "./order-work";
import { partsCsv } from "./parts";
import { hardwareRows } from "./parts-table";
import { buildForSelection } from "@/lib/engine/material";

const count = (list: string[]) => [...list.reduce((map, id) => map.set(id, (map.get(id) ?? 0) + 1), new Map<string, number>())];
const number = (text: string) => Number(text.replace(/\u00A0/g, "").replace(",", "."));

describe.each(samples.map((sample) => [sample.slug, sample] as const))("%s", (_, { spec, selection }) => {
  const order = { spec: specForSelection(spec, selection), selection, siteMeasured: true } as Pick<Order, "spec" | "selection" | "siteMeasured">;
  const work = workOf(order);

  it("has the same pieces in 3D, in the table, in the CSV and on the printed pages", () => {
    const solid = buildForSelection(work.build, selection).parts.map(({ id }) => id).toSorted();
    const table = work.rows.flatMap(({ item }) => item.partIds).toSorted();
    expect(table).toEqual(solid);
    expect(work.pieces).toBe(solid.length);
    expect(work.rows.map(({ no }) => no)).toEqual(work.rows.map((_row, i) => i + 1));

    const [header, ...lines] = partsCsv([{ number: "X-1", rows: work.rows }]).trim().split("\r\n").map((line) => line.split(";"));
    const qty = header!.indexOf("Soni");
    expect(qty).toBeGreaterThan(0);
    expect(lines.reduce((sum, line) => sum + Number(line[qty]), 0)).toBe(solid.length);

    const printed = partPages(work.rows).flatMap((page) => page.flatMap(({ rows }) => rows));
    expect(printed.map(({ no }) => no).toSorted((a, b) => a - b)).toEqual(work.rows.map(({ no }) => no));
  });

  it("saws every sheet part exactly once", () => {
    const sawn = sheetsOf(work.plans).flatMap(({ placements }) => placements.map(({ id }) => id));
    expect(count(sawn).filter(([, times]) => times !== 1)).toEqual([]);
    expect(sawn.toSorted()).toEqual(work.rows.filter((row) => row.onPlan).flatMap(({ item }) => item.partIds).toSorted());
  });

  it("has the same fasteners in 3D and in the list", () => {
    const { hardwareItems } = work.build;
    expect(hardwareItems.reduce((sum, { places }) => sum + places.length, 0)).toBe(work.fasteners);
    const listed = hardwareRows(work.build, selection).filter(({ key }) => key !== "body" && key !== "front");
    expect(listed.reduce((sum, { qty }) => sum + number(qty), 0)).toBe(work.fasteners);
    // The exploded view moves every piece and every fastener, each one once.
    expect(Object.keys(explode(work.build).moves)).toHaveLength(work.build.parts.length + work.fasteners);
  });

  const pieces = documentPieces(work, order).flatMap(({ make }) => make());

  it("puts every drawing on a page once, by number, and never over the edge of the paper", () => {
    const pages = packPages(pieces);
    const place = new Map(pieces.map(({ key }, i) => [key, i]));
    expect(pages.flat().map(({ key }) => key).toSorted()).toEqual([...place.keys()].toSorted());
    for (const page of pages) {
      expect(page.reduce((sum, { height }) => sum + height, 0)).toBeLessThanOrEqual(PAGE_MM);
      expect(page.map(({ key }) => place.get(key)!)).toEqual(page.map(({ key }) => place.get(key)!).toSorted((a, b) => a - b));
    }
    // The same when only some kinds are printed.
    for (const group of GROUPS) expect(packPages(pieces.filter((piece) => piece.group === group)).flat()).toHaveLength(pieces.filter((piece) => piece.group === group).length);
  });

  it("keeps the sheets of one part together and in their order, and lists every page of it", () => {
    const pages = packPages(pieces);
    const where = pagesOf(pages, 2);
    const byNo = new Map<number, { index: number; page: number }[]>();
    pages.forEach((page, i) => page.forEach(({ key, group, drawing, nos }) => {
      if (group === "parts" && drawing) byNo.set(nos![0]!, [...(byNo.get(nos![0]!) ?? []), { index: Number(key.split("-")[2] ?? 1), page: i + 3 }]);
    }));
    for (const [no, sheets] of byNo) {
      expect(sheets.map(({ index }) => index), `${no}`).toEqual(sheets.map((_, i) => i + 1));
      const [from, to] = [sheets[0]!.page, sheets.at(-1)!.page];
      expect(where.get(no), `${no}`).toBe(from === to ? `${from}` : `${from}–${to}`);
    }
  });

  it("wastes no paper: no two pages of the set fit on one", () => {
    const used = packPages(pieces).map((page) => page.reduce((sum, { height }) => sum + height, 0)).toSorted((a, b) => a - b);
    expect(used[0]! + (used[1] ?? Infinity)).toBeGreaterThan(PAGE_MM);
  });

  it("describes every board once: drawn when it is drilled, one line of a table when not", () => {
    const boards = work.rows.filter(({ material }) => material !== null).map(({ no }) => no);
    const plain = pieces.flatMap((piece) => piece.plain?.map(({ row }) => row.no) ?? []);
    const drawn = [...new Set(pieces.filter(({ drawing, group }) => drawing && group === "parts").flatMap(({ nos }) => nos!))];
    expect([...plain, ...drawn].toSorted((a, b) => a - b)).toEqual(boards);
    for (const { key, drawing } of pieces.filter(({ group }) => group === "parts")) if (drawing) expect(drawing.svg, key).toContain("data-hole");
    for (const { row, edge } of pieces.flatMap((piece) => piece.plain ?? [])) {
      const own = work.rows[row.no - 1]!.item;
      expect([row.item.a, row.item.b, row.item.qty]).toEqual([own.a, own.b, own.qty]);
      expect(edge === "yoʻq").toBe(Object.values(own.edges).every((mm) => mm === 0));
    }
  });

  it("shows on the general sheet the boards of the table, the ordered size and only what is known", () => {
    const info = { number: "X-1", sheet: { no: 2, of: 9 } };
    const { svg, width, height } = generalDrawing(work, order, info);
    expect([width, height]).toEqual([273, 186]);
    const inside = svg.slice(svg.indexOf('data-view="inside"'));
    const numbers = new Set(work.build.parts.filter(({ name }) => name !== "door").map(({ id }) => id));
    for (const [, id] of inside.slice(0, inside.indexOf("</g>")).matchAll(/data-part="([^"]+)"/g)) expect(numbers.has(id!)).toBe(true);
    const spans = [...svg.matchAll(/data-dim="([xyz])" data-from="([-\d.]+)" data-to="([-\d.]+)"/g)].map(([, axis, from, to]) => [axis, Math.round(Number(to) - Number(from))]);
    expect(spans).toContainEqual(["x", order.spec.width]);
    expect(spans).toContainEqual(["y", order.spec.height]);
    expect(svg).toContain("2 / 9");
  });
});

describe("the title block", () => {
  const order = { number: "X-1004", spec: samples[0]!.spec, room: { widths: [1810, 1805, 1820], heights: [2500, 2490, 2495] }, siteMeasured: true } as unknown as Parameters<typeof documentInfo>[0];

  it("says whose drawing it is, how often it changed and the smallest size of the place", () => {
    const info = documentInfo({ ...order, revision: 2 }, { name: "Akmal usta" });
    expect(info).toMatchObject({ owner: "Akmal usta", number: "X-1004", revision: 2, room: { width: 1805, height: 2490 } });
    expect(titleLine({ ...info, sheet: { no: 3, of: 12 } })).toMatch(/^X-1004 · .+ · \d\d\.\d\d\.\d{4} · oʻzgarish 2 · 3 \/ 12-varaq$/);
  });

  it("asks the same confirmation as the fastener list", () => {
    const rules = DEFAULT_HARDWARE_RULES;
    for (const maker of [{}, { hardwareRules: { ...rules, confirmed: false } }, { hardwareRules: { ...rules, confirmed: true } }])
      expect(documentInfo(order, { name: "Akmal usta", ...maker }).confirmed).toBe(rulesConfirmed(order, maker));
    expect(rulesConfirmed({}, { hardwareRules: { ...rules, confirmed: true } })).toBe(true);
    expect(rulesConfirmed({}, {})).toBe(false);
  });

  it("asks the rules the order was cut by, not those of today", () => {
    const [yes, no] = [true, false].map((confirmed) => ({ ...DEFAULT_HARDWARE_RULES, confirmed }));
    expect(documentInfo({ ...order, cutRules: no }, { name: "Akmal usta", hardwareRules: yes }).confirmed).toBe(false);
    expect(documentInfo({ ...order, cutRules: yes }, { name: "Akmal usta", hardwareRules: no }).confirmed).toBe(true);
  });

  it("leaves empty what nobody knows, and never signs for the maker", () => {
    const info = documentInfo(order, { name: "Akmal usta" });
    expect(info.revision).toBeUndefined();
    expect(info.approvedBy).toBeUndefined();
    expect(titleLine(info)).not.toContain("oʻzgarish");
  });
});

describe("the rules an order was cut by", () => {
  const { spec, selection } = samples[0]!;
  const order = { id: "a", number: "X-1", spec: specForSelection(spec, selection), selection, siteMeasured: true };
  const changed = { ...DEFAULT_HARDWARE_RULES, nails: { stepMm: 60, endMm: 20 }, carcassJoint: { ...DEFAULT_HARDWARE_RULES.carcassJoint, maxStepMm: 120 } };
  const printed = (cutRules: typeof changed | undefined, today: typeof changed) => {
    const work = workOf({ ...order, cutRules }, today);
    return JSON.stringify([work.fasteners, hardwareRows(work.build, selection), documentPieces(work, order).flatMap((maker) => maker.make()).map(({ drawing }) => drawing?.svg)]);
  };

  it("hold every number and every hole when the maker changes the rules later", () => {
    expect(printed(DEFAULT_HARDWARE_RULES, changed)).toBe(printed(undefined, DEFAULT_HARDWARE_RULES));
    expect(printed(undefined, changed)).not.toBe(printed(undefined, DEFAULT_HARDWARE_RULES));
  });

  it("belong to one order: today's rules are only for one that has none", () => {
    expect(rulesOfOrder({ cutRules: changed }, DEFAULT_HARDWARE_RULES)).toBe(changed);
    expect(rulesOfOrder({}, DEFAULT_HARDWARE_RULES)).toBe(DEFAULT_HARDWARE_RULES);
  });
});
