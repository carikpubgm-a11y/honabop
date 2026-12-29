import { describe, expect, it } from "vitest";
import {
  DEFAULT_SHEET,
  MATERIALS,
  type CutItem,
  type NestPiece,
  type NestResult,
  type Sheet,
} from "@/lib/contracts";
import { buildWardrobe, nestSheets, planCutting } from "./index";
import { seeded, typicalSpec, type Random } from "./testing";

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Can the pieces be separated with straight through cuts, each `kerf` wide? */
function sawable(rects: Rect[], kerf: number): boolean {
  if (rects.length <= 1) return true;
  for (const [at, size] of [["x", "w"], ["y", "h"]] as const) {
    const sorted = [...rects].sort((p, q) => p[at] - q[at]);
    let end = -Infinity;
    for (let i = 0; i < sorted.length; i++) {
      if (i > 0 && sorted[i]![at] >= end + kerf) return sawable(sorted.slice(0, i), kerf) && sawable(sorted.slice(i), kerf);
      end = Math.max(end, sorted[i]![at] + sorted[i]![size]);
    }
  }
  return false;
}

/** First violated rule, or null. */
function defect(pieces: NestPiece[], nest: NestResult, allowRotation: boolean): string | null {
  const { sheet, sheets, unplaced } = nest;
  for (const { placements } of sheets) {
    if (placements.length === 0) return "empty sheet";
    for (const p of placements) {
      if (![p.x, p.y, p.w, p.h].every(Number.isInteger)) return `not integer: ${p.id}`;
      if (p.x < sheet.trim || p.y < sheet.trim) return `on the trim: ${p.id}`;
      if (p.x + p.w > sheet.length - sheet.trim || p.y + p.h > sheet.width - sheet.trim) return `off the sheet: ${p.id}`;
      if (p.rotated ? !allowRotation || p.w !== p.b || p.h !== p.a : p.w !== p.a || p.h !== p.b) return `size: ${p.id}`;
    }
    for (let i = 0; i < placements.length; i++) {
      for (let j = i + 1; j < placements.length; j++) {
        const [p, q] = [placements[i]!, placements[j]!];
        const apart =
          p.x + p.w + sheet.kerf <= q.x || q.x + q.w + sheet.kerf <= p.x ||
          p.y + p.h + sheet.kerf <= q.y || q.y + q.h + sheet.kerf <= p.y;
        if (!apart) return `overlap: ${p.id} ${q.id}`;
      }
    }
    if (!sawable(placements, sheet.kerf)) return "needs a cut that stops inside the sheet";
  }
  const row = ({ id, label, a, b, orderRef }: NestPiece) => [id, label, a, b, orderRef].join("|");
  const got = [...sheets.flatMap((s) => s.placements), ...unplaced].map(row).sort();
  if (got.join("\n") !== pieces.map(row).sort().join("\n")) return "pieces differ from the input";
  return null;
}

const toPieces = (cutList: CutItem[], roles: string[], prefix = ""): NestPiece[] =>
  cutList
    .filter((c) => roles.includes(c.role))
    .flatMap((c) => c.partIds.map((id) => ({ id: prefix + id, label: c.name, a: c.cutA, b: c.cutB })));

/** Same filter as reference/nest.js: valid and no section wider than 1 m. */
function typicalBuild(random: Random) {
  for (;;) {
    const build = buildWardrobe(typicalSpec(random));
    if (build.ok && Math.max(...build.sectionWidths) <= 1000) return build;
  }
}

describe("nestSheets", () => {
  it("places every piece exactly once, without overlaps, sawable with through cuts", () => {
    const random = seeded(3);
    const defects: unknown[] = [];
    for (let i = 0; i < 600; i++) {
      const sheet: Sheet =
        i % 3 === 0
          ? { length: random.int(1000, 2800), width: random.int(600, 2100), trim: random.int(0, 20), kerf: random.int(0, 6) }
          : DEFAULT_SHEET;
      const allowRotation = i % 2 === 0;
      const pieces = Array.from({ length: random.int(1, 40) }, (_, id) => ({
        id: String(id),
        label: "x",
        a: random.int(30, 2300),
        b: random.int(30, 900),
        ...(id % 2 === 0 && { orderRef: "X-1" }),
      }));
      const found = defect(pieces, nestSheets(pieces, sheet, { allowRotation }), allowRotation);
      if (found) defects.push({ i, found });
    }
    expect(defects).toEqual([]);
  });

  it("lists pieces that are bigger than a sheet as unplaced", () => {
    const pieces = [
      { id: "long", label: "x", a: 2731, b: 100 },
      { id: "wide", label: "x", a: 100, b: 1811 },
      { id: "exact", label: "x", a: 2730, b: 1810 },
      { id: "broken", label: "x", a: NaN, b: 100 },
    ];
    expect(nestSheets(pieces, DEFAULT_SHEET).unplaced.map((p) => p.id)).toEqual(["long", "wide", "broken"]);
    expect(nestSheets(pieces, DEFAULT_SHEET, { allowRotation: true }).unplaced.map((p) => p.id)).toEqual(["long", "broken"]);
    expect(nestSheets([], DEFAULT_SHEET)).toMatchObject({ sheets: [], unplaced: [], waste: 0 });
  });

  it("wood-grain parts are never rotated", () => {
    const random = seeded(5);
    let grained = 0;
    let rotated = 0;
    for (let i = 0; i < 60; i++) {
      const { cutList } = typicalBuild(random);
      for (const tier of ["economy", "medium", "premium"] as const) {
        for (const variant of [1, 2, 3] as const) {
          for (const { material, nest } of planCutting([{ cutList, selection: { tier, variant } }])) {
            const placements = nest.sheets.flatMap((s) => s.placements);
            if (MATERIALS[material].grain) {
              grained += placements.length;
              expect(placements.filter((p) => p.rotated || p.w !== p.a || p.h !== p.b)).toEqual([]);
            } else {
              rotated += placements.filter((p) => p.rotated).length;
            }
          }
        }
      }
    }
    expect(grained).toBeGreaterThan(1000);
    expect(rotated).toBeGreaterThan(0);
  });

  it("gives the same layout for the same input", () => {
    const { cutList } = typicalBuild(seeded(9));
    const pieces = toPieces(cutList, ["body"]);
    expect(nestSheets(structuredClone(pieces), DEFAULT_SHEET)).toEqual(nestSheets(pieces, DEFAULT_SHEET));
  });

  it("5 same-colour wardrobes cut together waste less than 20 % on average", () => {
    const random = seeded(11);
    const builds = Array.from({ length: 600 }, () => typicalBuild(random));
    const measure = (allowRotation: boolean) => {
      let sheets = 0;
      let area = 0;
      for (let i = 0; i < builds.length; i += 5) {
        for (const roles of [["body"], ["front", "door"]]) {
          const pieces = builds.slice(i, i + 5).flatMap((b, j) => toPieces(b.cutList, roles, `${j}/`));
          const nest = nestSheets(pieces, DEFAULT_SHEET, { allowRotation });
          expect(defect(pieces, nest, allowRotation)).toBeNull();
          sheets += nest.sheets.length;
          area += pieces.reduce((s, p) => s + p.a * p.b, 0);
        }
      }
      return 1 - area / (sheets * DEFAULT_SHEET.length * DEFAULT_SHEET.width);
    };
    const free = measure(true);
    const grain = measure(false);
    console.warn(`Average waste, 5 wardrobes together: rotation allowed ${(free * 100).toFixed(1)} %, grain kept ${(grain * 100).toFixed(1)} %`);
    expect(free).toBeLessThan(0.2);
  });
});
