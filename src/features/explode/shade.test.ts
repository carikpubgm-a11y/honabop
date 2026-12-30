import { describe, expect, it } from "vitest";
import { buildFurniture, defaultSpec, readyKinds } from "@/lib/engine";
import { rowsOf } from "./rows";
import { cornersOf, paintFloor, type Block } from "./shade";

const block = (id: string, [x, y, z]: number[], [w, h, d]: number[]): Block => ({ id, x: x!, y: y!, z: z!, w: w!, h: h!, d: d! });
const builds = readyKinds.map((kind) => [kind, buildFurniture(defaultSpec(kind))] as const);

describe("dark of the inner corners", () => {
  it("lies on both boards along the line where they meet, and nowhere else", () => {
    // A shelf that ends in the middle of a side.
    const side = block("side", [0, 0, 0], [16, 1000, 500]);
    const shelf = block("shelf", [16, 400, 0], [600, 16, 500]);
    const corners = cornersOf([side, shelf]);
    expect(corners.map((c) => `${c.on}<${c.by}`).sort()).toEqual(["shelf<side", "shelf<side", "side<shelf", "side<shelf"]);
    for (const { points } of corners) for (const [x, y] of points.slice(0, 2)) expect([Math.round(x), [400, 416].some((edge) => Math.abs(y - edge) < 1)]).toEqual([16, true]);
    expect(cornersOf([side, block("far", [40, 400, 0], [600, 16, 500])])).toEqual([]);
  });

  it.each(builds)("%s: every strip stays on its own board", (_, build) => {
    const parts = new Map(build.parts.map((p) => [p.id, p]));
    const corners = cornersOf(build.parts);
    expect(corners.length).toBeGreaterThan(8);
    for (const { on, points } of corners) {
      const { x, y, z, w, h, d } = parts.get(on)!;
      for (const p of points) [[x, w], [y, h], [z, d]].forEach(([from, size], i) => {
        expect(p[i]).toBeGreaterThan(from! - 5);
        expect(p[i]).toBeLessThan(from! + size! + 5);
      });
    }
  });
});

describe("shadow on the floor", () => {
  it.each(builds)("%s: darkest under the furniture, nothing at the border", (_, build) => {
    const floor = paintFloor(build.parts, 0);
    const [columns, rows] = [512, floor.data.length / 512];
    const at = (x: number, z: number) => floor.data[Math.floor(((z - floor.z) / floor.d) * rows) * columns + Math.floor(((x - floor.x) / floor.w) * columns)]!;
    const { width, depth } = build.spec;
    expect(at(width / 2, depth / 2)).toBeGreaterThan(at(width / 2, depth + 300));
    for (let i = 0; i < columns; i++) expect(floor.data[i]! + floor.data[floor.data.length - 1 - i]!).toBe(0);
  });
});

describe("rows of a kitchen", () => {
  it.each(builds)("%s", (kind, build) => {
    const rows = rowsOf(build);
    if (kind !== "kitchen") return expect(rows).toBeNull();
    const ids = [...build.parts, ...build.hardwareItems.flatMap((item) => item.places)].map((own) => own.id);
    expect([...rows!.keys()].sort()).toEqual(ids.sort());
    // What is in the upper row hangs above the worktop.
    const top = build.parts.find((p) => p.name === "worktop")!;
    for (const part of build.parts) expect(rows!.get(part.id)).toBe(part.y > top.y + top.h + 100 ? "upper" : "lower");
    for (const item of build.hardwareItems) for (const place of item.places) if (rows!.get(place.id) === "upper") expect(place.box.y).toBeGreaterThan(top.y + top.h);
  });
});
