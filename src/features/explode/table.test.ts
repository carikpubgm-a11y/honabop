import { describe, expect, it } from "vitest";
import { hardwareGroups } from "@/features/viewer3d/hardware";
import { samples } from "@/content/samples";
import { drawings } from "@/lib/drawing";
import { buildFurniture, planCutting } from "@/lib/engine";
import { explode } from "@/lib/explode";
import { explodeCsv, tableOf } from "./table";

const orders = samples.map((sample) => {
  const build = buildFurniture(sample.spec);
  const plans = planCutting([{ cutList: build.cutList, selection: sample.selection, spec: build.spec }]);
  return { slug: sample.slug, build, selection: sample.selection, plans, table: tableOf(build, sample.selection, plans) };
});
const cells = (csv: string) => csv.replace("\uFEFF", "").trim().split("\r\n").map((line) => line.split(";"));
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0);

describe("one count everywhere", () => {
  it.each(orders)("$slug: every fastener is counted alike in 3D, list, drawing, steps and CSV", ({ build, selection, table }) => {
    const plan = explode(build);
    const drawn = drawings.exploded({ build, selection, parts: table.rows.map((row) => row.item), plan }).svg;
    const csv = cells(explodeCsv(table));
    const groups = hardwareGroups(build, selection, { lite: false });
    for (const { item, name, size, pairs } of table.lines) {
      const ids = new Set(item.places.map((place) => place.id));
      expect(item.qty, item.key).toBe(ids.size);
      expect(new Set(groups.filter((group) => group.key === item.key).flatMap((group) => group.copies.map((copy) => copy.placeId))), item.key).toEqual(ids);
      expect(new Set([...drawn.matchAll(/data-place="([^"]+)" data-key="([^"]+)"/g)].filter((m) => m[2] === item.key).map((m) => m[1])), item.key).toEqual(ids);
      expect(sum(plan.steps.flatMap((step) => step.hardware.filter((line) => line.key === item.key).map((line) => line.qty)))).toBe(item.qty);
      expect(sum(pairs.map((pair) => pair.qty))).toBe(item.qty);
      expect(csv.filter((line) => line[2] === name && line[3] === size).map((line) => Number(line[4]))).toEqual([item.qty]);
    }
    expect(table.fasteners).toBe(sum(build.hardwareItems.map((item) => item.places.length)));
  });

  it.each(orders)("$slug: every board is in the list, on the drawing, in one step and in the CSV", ({ build, selection, table }) => {
    const plan = explode(build);
    const drawn = drawings.exploded({ build, selection, parts: table.rows.map((row) => row.item), plan }).svg;
    const ids = build.parts.map((p) => p.id).sort();
    expect(table.rows.flatMap((row) => row.item.partIds).sort()).toEqual(ids);
    expect([...drawn.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]).sort()).toEqual(ids);
    expect(plan.steps.flatMap((step) => step.partIds).sort()).toEqual(ids);
    const csv = cells(explodeCsv(table));
    const last = csv.findIndex((line) => line.length === 1);
    expect(sum(csv.slice(1, last).map((line) => Number(line[10])))).toBe(ids.length);
  });
});

describe("words of the list", () => {
  it.each(orders)("$slug: rows with one name can be told apart by place or by size", ({ table }) => {
    const seen = table.rows.map((row) => [row.name, row.place, row.cut, row.material].join("/"));
    const twice = seen.filter((word, i) => seen.indexOf(word) !== i);
    expect(twice).toEqual([]);
  });

  it("says on which sheets the boards lie, and only for boards that are nested", () => {
    for (const { table, plans } of orders)
      for (const row of table.rows) {
        const placed = plans.flatMap((plan) => plan.nest.sheets.flatMap((sheet) => sheet.placements.filter((piece) => row.item.partIds.includes(piece.id))));
        expect(row.sheets === null).toBe(placed.length === 0);
      }
  });
});

describe("names of drawer boards", () => {
  it("says which drawer a board is of, by its number from below", () => {
    let seen = 0;
    for (const { build, table } of orders)
      for (const row of table.rows) {
        const own = build.parts.filter((p) => row.item.partIds.includes(p.id));
        if (!/tortma$/.test(row.place) || own.some((p) => p.drawer === undefined)) continue;
        seen++;
        const said = row.place.match(/\d+/g)!.map(Number);
        expect([...new Set(own.map((p) => p.drawer! + 1))].sort(), row.place).toEqual(said);
      }
    expect(seen).toBeGreaterThan(0);
  });
});
