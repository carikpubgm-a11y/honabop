import { describe, expect, it } from "vitest";
import { DEFAULT_SHEET, DRAWER_HANDLE_SPACE_MM, MAX_SECTION_MM, type BuildResult, type Engine, type Part, type WardrobeSpec } from "@/lib/contracts";
import * as engine from "./index";
import { buildWardrobe } from "./index";
import { anySpec, seeded } from "./testing";

const _surface: Engine = engine;

const base: WardrobeSpec = {
  width: 2400,
  height: 2300,
  depth: 600,
  doors: true,
  sections: ["rail", "drawers", "shelves"],
  mount: "freestanding",
};

const overlap = (p: Part, q: Part) =>
  p.x < q.x + q.w && q.x < p.x + p.w && p.y < q.y + q.h && q.y < p.y + p.h && p.z < q.z + q.d && q.z < p.z + p.d;

/** First violated rule, or null. Plain checks: expect() 10 000 times per part is slow. */
function defect({ spec, parts, cutList, sectionWidths }: BuildResult): string | null {
  for (const p of parts) {
    if (![p.x, p.y, p.z, p.w, p.h, p.d].every(Number.isInteger)) return `not integer: ${p.id}`;
    if (p.w <= 0 || p.h <= 0 || p.d <= 0) return `empty: ${p.id}`;
  }
  for (const [from, size, outer] of [["x", "w", spec.width], ["y", "h", spec.height], ["z", "d", spec.depth]] as const) {
    if (Math.min(...parts.map((p) => p[from])) !== 0) return `${from} does not start at 0`;
    if (Math.max(...parts.map((p) => p[from] + p[size])) !== outer) return `${from} is not ${outer}`;
  }
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      if (overlap(parts[i]!, parts[j]!)) return `overlap: ${parts[i]!.id} ${parts[j]!.id}`;
    }
  }
  if (new Set(parts.map((p) => p.id)).size !== parts.length) return "duplicate id";
  const listed = cutList.flatMap((c) => c.partIds).sort();
  const cut = parts.filter((p) => p.role !== "metal").map((p) => p.id).sort();
  if (listed.join() !== cut.join()) return "cut list differs from parts";
  const length = DEFAULT_SHEET.length - 2 * DEFAULT_SHEET.trim;
  const width = DEFAULT_SHEET.width - 2 * DEFAULT_SHEET.trim;
  for (const c of cutList) {
    if (![c.a, c.b, c.cutA, c.cutB].every(Number.isInteger)) return `not integer: ${c.name}`;
    if (c.qty !== c.partIds.length) return `quantity: ${c.name}`;
    const [a, b] = c.role === "back" ? [Math.max(c.cutA, c.cutB), Math.min(c.cutA, c.cutB)] : [c.cutA, c.cutB];
    if (a > length || b > width) return `bigger than a sheet: ${c.name}`;
  }
  if (Math.max(...sectionWidths) > MAX_SECTION_MM) return "section too wide";
  // Two doors on a 1200 mm section between two 16 mm sides.
  if (parts.some((p) => p.name === "door" && p.w > 612)) return "door too wide";
  const panels = (spec.sections.length + 1) * 16;
  if (sectionWidths.reduce((s, w) => s + w, 0) + panels !== spec.width) return "section widths";
  if (Math.max(...sectionWidths) - Math.min(...sectionWidths) > 1) return "uneven sections";
  return null;
}

/** Hinge plate on a side panel or divider: 11 mm thick, up to 70 mm behind the panel's front edge. */
function drawerDefect({ spec, parts }: BuildResult): string | null {
  const doorBack = spec.depth - 16;
  const panels = parts.filter((p) => p.name === "side" || p.name === "divider");
  for (const front of parts.filter((p) => p.name === "drawer-front")) {
    const own = (name: Part["name"]) => parts.filter((p) => p.name === name && p.section === front.section);
    const left = Math.max(...panels.map((p) => p.x + p.w).filter((x) => x <= front.x));
    const right = Math.min(...panels.map((p) => p.x).filter((x) => x >= front.x + front.w));
    const liners = own("drawer-liner");
    const side = spec.doors ? 16 : 0;
    if (front.x - left !== side + 2 || right - front.x - front.w !== side + 2) return `gap beside ${front.id}`;
    const boxes = own("drawer-side").filter((p) => p.drawer === front.drawer);
    if (Math.min(...boxes.map((p) => p.x)) - left !== side + 13) return `slide space ${front.id}`;
    if (right - Math.max(...boxes.map((p) => p.x + p.w)) !== side + 13) return `slide space ${front.id}`;
    if (!spec.doors) {
      if (liners.length > 0) return "liner without doors";
      continue;
    }
    if (doorBack - (front.z + front.d) !== DRAWER_HANDLE_SPACE_MM) return `handle space ${front.id}`;
    if (liners.length !== 2 || liners[0]!.x !== left || liners[1]!.x + 16 !== right) return "liners not on the sides";
    for (const liner of liners) {
      if (panels[0]!.z + panels[0]!.d - (liner.z + liner.d) < 70) return `${liner.id} is in the hinge zone`;
      if (front.y < liner.y || front.y + front.h > liner.y + liner.h) return `${liner.id} is lower than the drawers`;
      if (liner.d < boxes[0]!.d) return `${liner.id} is shorter than the slides`;
    }
  }
  return null;
}

describe("buildWardrobe", () => {
  it("10 000 random orders: no overlaps, exact outer size, no part bigger than a sheet, all integers", () => {
    const random = seeded(7);
    let accepted = 0;
    const defects: unknown[] = [];
    for (let i = 0; i < 10_000; i++) {
      const spec = anySpec(random);
      const build = buildWardrobe(spec);
      if (!build.ok) {
        if (build.errors.length === 0 || build.parts.length > 0) defects.push({ spec, found: "bad rejection" });
        if (build.errors.some((e) => !e.message || !e.fix)) defects.push({ spec, found: "unexplained" });
        continue;
      }
      accepted++;
      const found = defect(build) ?? drawerDefect(build);
      if (found) defects.push({ spec, found });
    }
    expect(defects).toEqual([]);
    expect(accepted).toBeGreaterThan(6000);
  });

  it("spreads leftover millimetres over sections and doors", () => {
    const { parts, sectionWidths } = buildWardrobe(base);
    expect(sectionWidths).toEqual([779, 779, 778]);
    const doors = parts.filter((p) => p.name === "door");
    expect(doors.map((d) => d.w).reduce((s, w) => s + w, 0) + 7 * 3).toBe(2400);
    expect(doors.map((d) => d.hinge)).toEqual(["left", "right", "left", "right", "left", "right"]);
  });

  it("subtracts 2 mm banding from doors and drawer fronts only, grain runs vertically", () => {
    const { cutList } = buildWardrobe(base);
    const door = cutList.find((c) => c.name === "door")!;
    expect(door).toMatchObject({ a: 2216, cutA: 2212, edges: { a1: 2, a2: 2, b1: 2, b2: 2 } });
    expect(door.b - door.cutB).toBe(4);
    expect(cutList.find((c) => c.name === "drawer-front")).toMatchObject({ a: 196, b: 743, cutA: 192, cutB: 739 });
    expect(cutList.find((c) => c.name === "side")).toMatchObject({
      a: 2300, b: 579, cutA: 2300, cutB: 579, edges: { a1: 0.4, a2: 0, b1: 0, b2: 0 },
    });
    expect(cutList.find((c) => c.name === "back")!.edges).toEqual({ a1: 0, a2: 0, b1: 0, b2: 0 });
  });

  it("bands the front edge of a shelf that is deeper than it is wide", () => {
    const { cutList } = buildWardrobe({ ...base, width: 400, sections: ["shelves"] });
    expect(cutList.find((c) => c.name === "shelf")).toMatchObject({
      a: 559, b: 368, edges: { a1: 0, a2: 0, b1: 0.4, b2: 0 },
    });
  });

  it("drawers behind doors run between liners, open wardrobes stay as they were", () => {
    const section = (spec: WardrobeSpec) => {
      const { parts, cutList } = buildWardrobe(spec);
      const get = (name: string) => parts.find((p) => p.name === name);
      return { front: get("drawer-front")!, box: get("drawer-side")!, liner: get("drawer-liner"), cutList };
    };
    const closed = section(base);
    expect(closed.liner).toMatchObject({ x: 811, y: 96, z: 3, w: 16, h: 802, d: 509 });
    expect(closed.front).toMatchObject({ x: 829, w: 743, z: 528 });
    expect(closed.box.d).toBe(500);
    expect(closed.cutList.find((c) => c.name === "drawer-liner")).toMatchObject({
      a: 802, b: 509, qty: 2, edges: { a1: 0.4, a2: 0, b1: 0, b2: 0 },
    });
    const open = section({ ...base, doors: false });
    expect(open.liner).toBeUndefined();
    expect(open.front).toMatchObject({ x: 813, w: 775, z: 564 });
    expect(open.box.d).toBe(500);
  });

  it.each([
    [984, 2],
    [985, 3],
    [1684, 3],
    [1685, 4],
    [2084, 4],
    [2085, 5],
  ])("height %i gives %i hinges per door", (height, hinges) => {
    const build = buildWardrobe({ ...base, height });
    expect(build.hardware.hinges).toBe(hinges * 6);
  });

  it("counts hardware and banding", () => {
    expect(buildWardrobe(base).hardware).toEqual({ hinges: 30, slides: 4, handles: 10, rails: 1 });
    const { cutList, edgeMm } = buildWardrobe(base);
    const fronts = cutList.filter((c) => c.role === "front" || c.role === "door");
    expect(edgeMm.front).toBe(fronts.reduce((s, c) => s + 2 * (c.a + c.b) * c.qty, 0));
    const open = buildWardrobe({ ...base, doors: false });
    expect(open.hardware).toMatchObject({ hinges: 0, slides: 4, handles: 4 });
  });

  it("explains impossible orders instead of throwing", () => {
    const codes = (patch: object) => buildWardrobe({ ...base, ...patch } as WardrobeSpec).errors.map((e) => e.code);
    expect(codes({ width: 399 })).toEqual(["width-range"]);
    expect(codes({ height: 2701 })).toEqual(["height-range"]);
    expect(codes({ depth: 299 })).toEqual(["depth-range"]);
    expect(codes({ width: NaN })).toEqual(["not-integer"]);
    expect(codes({ width: Infinity })).toEqual(["not-integer"]);
    expect(codes({ width: 1800.5 })).toEqual(["not-integer"]);
    expect(codes({ width: "1800" })).toEqual(["not-integer"]);
    expect(codes({ sections: [] })).toEqual(["sections-range"]);
    expect(codes({ sections: ["oven"] })).toEqual(["sections-range"]);
    expect(codes({ sections: undefined, doors: undefined })).toEqual(["sections-range", "not-integer"]);
    expect(codes({ width: 600 })).toEqual(["section-too-narrow"]);
    expect(codes({ width: 1233, sections: ["rail"] })).toEqual(["section-too-wide"]);
    expect(codes({ width: 1233, sections: ["rail"], doors: false })).toEqual(["section-too-wide"]);
    expect(codes({ width: 1232, sections: ["rail"] })).toEqual([]);
    expect(codes({ depth: 348 })).toEqual(["drawer-depth"]);
    expect(codes({ depth: 349 })).toEqual([]);
    expect(codes({ depth: 312, doors: false })).toEqual(["drawer-depth"]);
    expect(codes({ depth: 313, doors: false })).toEqual([]);
    const narrow = { sections: ["rail", "drawers", "drawers"] };
    expect(codes({ ...narrow, width: 759 })).toEqual(["section-too-narrow"]);
    expect(codes({ ...narrow, width: 760 })).toEqual([]);
    expect(codes({ ...narrow, width: 759, doors: false })).toEqual([]);
    expect(buildWardrobe({ ...base, depth: 340 }).errors[0]!.fix).toContain("349");
    expect(buildWardrobe({ ...base, width: 700 }).errors[0]!.fix).toContain("760");
    expect(buildWardrobe(undefined as unknown as WardrobeSpec).ok).toBe(false);
  });

  it("tells how many sections a wide wardrobe needs", () => {
    for (let width = 1233; width <= 2740; width++) {
      const { errors } = buildWardrobe({ ...base, width, sections: ["rail"] });
      const needed = Number(/kamida (\d) ta/.exec(errors[0]!.fix!)![1]);
      const codes = (count: number) =>
        buildWardrobe({ ...base, width, sections: Array(count).fill("rail") }).errors.map((e) => e.code);
      expect(codes(needed)).toEqual([]);
      expect(codes(needed - 1)).toEqual(["section-too-wide"]);
    }
  });

  it("warns about long shelves and shallow rails", () => {
    const { ok, warnings } = buildWardrobe({ ...base, width: 1200, depth: 500, sections: ["rail"] });
    expect(ok).toBe(true);
    expect(warnings.map((w) => w.code)).toEqual(["rail-depth"]);
    expect(buildWardrobe({ ...base, depth: 501 }).warnings).toEqual([]);
    expect(buildWardrobe({ ...base, width: 1200, sections: ["shelves"] }).warnings.map((w) => w.code)).toEqual(["shelf-span"]);
  });
});
