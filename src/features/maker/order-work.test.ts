import { describe, expect, it } from "vitest";
import { samples } from "@/content/samples";
import type { Order } from "@/lib/contracts";
import { specForSelection } from "@/lib/engine";
import { explode } from "@/lib/explode";
import { documentDrawings, packPages, partPages } from "./documents-list";
import { sheetsOf, workOf } from "./order-work";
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

  it("puts every drawing on a page once, in order, and never over the edge of the paper", () => {
    const drawn = documentDrawings(work, order).filter(({ group }) => group !== "overview");
    const pages = packPages(drawn.map((drawing, i) => ({ ...drawing, height: 40 + ((i * 37) % 200) })));
    expect(pages.flat().map(({ key }) => key)).toEqual(drawn.map(({ key }) => key));
    for (const page of pages) expect(page.length === 1 || page.reduce((sum, { height }) => sum + height + 12, 0) <= 256).toBe(true);
  });
});
