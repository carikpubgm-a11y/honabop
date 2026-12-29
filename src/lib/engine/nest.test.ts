import { describe, expect, it, vi } from "vitest";
import {
  DEFAULT_SHEET,
  MATERIALS,
  TIERS,
  VARIANTS,
  type CutItem,
  type NestPiece,
  type NestResult,
  type Sheet,
  type TierSelection,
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

const bodyPieces = (cutList: CutItem[]): NestPiece[] =>
  cutList
    .filter((c) => c.role === "body")
    .flatMap((c) => c.partIds.map((id) => ({ id, label: c.name, a: c.cutA, b: c.cutB })));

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

  it("gives the same layout for the same input, also after a restart", async () => {
    const pieces = bodyPieces(typicalBuild(seeded(9)).cutList);
    const first = nestSheets(pieces, DEFAULT_SHEET);
    expect(nestSheets(structuredClone(pieces), DEFAULT_SHEET)).toEqual(first);
    vi.resetModules();
    const fresh = await import("./index");
    expect(fresh.nestSheets).not.toBe(nestSheets);
    expect(fresh.nestSheets(pieces, DEFAULT_SHEET)).toEqual(first);
  });
});

describe("planCutting", () => {
  const areaOf = (pieces: { a: number; b: number }[]) => pieces.reduce((sum, p) => sum + p.a * p.b, 0);

  it("5 same-colour wardrobes cut together waste less than 20 % on average", { timeout: 120_000 }, () => {
    // Generator and seed of reference/nest.js.
    const random = seeded(11);
    const builds = Array.from({ length: 300 }, () => typicalBuild(random));
    const averageWaste = (selection: TierSelection) => {
      let sheets = 0;
      let area = 0;
      for (let i = 0; i < builds.length; i += 5) {
        const items = builds.slice(i, i + 5).map(({ cutList }, j) => ({ orderRef: `X-${j}`, cutList, selection }));
        for (const { nest } of planCutting(items)) {
          expect(nest.unplaced).toEqual([]);
          sheets += nest.sheets.length;
          area += areaOf(nest.sheets.flatMap((s) => s.placements));
        }
      }
      return 1 - area / (sheets * DEFAULT_SHEET.length * DEFAULT_SHEET.width);
    };
    // Plain body and plain fronts, then wood grain on both.
    const rotated = averageWaste({ tier: "medium", variant: 1 });
    const grain = averageWaste({ tier: "premium", variant: 2 });
    console.warn(
      `Average waste of 5 wardrobes cut together: rotation allowed ${(rotated * 100).toFixed(1)} %, grain kept ${(grain * 100).toFixed(1)} %`,
    );
    expect(rotated).toBeLessThan(0.2);
    expect(grain).toBeLessThan(0.2);
  });

  it("puts every sheet part of every order on the plan of its own material", () => {
    const random = seeded(23);
    for (let round = 0; round < 20; round++) {
      const items = Array.from({ length: random.int(2, 6) }, (_, i) => ({
        orderRef: `X-${i}`,
        cutList: typicalBuild(random).cutList,
        selection: { tier: TIERS[random.int(0, 2)]!, variant: ([1, 2, 3] as const)[random.int(0, 2)]! },
      }));
      const expected = items.flatMap(({ orderRef, cutList, selection }) => {
        const variant = VARIANTS[selection.tier][selection.variant];
        return cutList.flatMap(({ role, cutA, cutB, qty }) => {
          const material = role === "back" ? "hdf" : role === "door" ? (variant.door ?? variant.front) : variant[role];
          return MATERIALS[material].unit === "sheet" ? Array(qty).fill(`${orderRef} ${material} ${cutA}x${cutB}`) : [];
        });
      });
      const plans = planCutting(items);
      const placed = plans.flatMap(({ material, nest }) =>
        nest.sheets.flatMap((s) => s.placements.map((p) => `${p.orderRef} ${material} ${p.a}x${p.b}`)),
      );
      expect(placed.sort()).toEqual(expected.sort());
      const ids = plans.flatMap(({ nest }) => nest.sheets.flatMap((s) => s.placements.map((p) => p.id)));
      expect(new Set(ids).size).toBe(ids.length);
    }
  });

  it("cutting together never takes more sheets than cutting one by one", () => {
    const random = seeded(29);
    const sheets = (items: Parameters<typeof planCutting>[0]) =>
      planCutting(items).reduce((sum, { nest }) => sum + nest.sheets.length, 0);
    for (let round = 0; round < 60; round++) {
      const selection: TierSelection = round % 2 ? { tier: "economy", variant: 1 } : { tier: "premium", variant: 2 };
      const items = Array.from({ length: random.int(2, 4) }, () => ({ cutList: typicalBuild(random).cutList, selection }));
      expect(sheets(items)).toBeLessThanOrEqual(items.reduce((sum, item) => sum + sheets([item]), 0));
    }
  });
});
