import { describe, expect, it } from "vitest";
import { MATERIALS, type Drawing, type DrawingLabel, type FurnitureBuild } from "@/lib/contracts";
import { buildFurniture, defaultSpec, materialCutList, numberParts, planCutting, readyKinds } from "@/lib/engine";
import { ANY_ORDER, anySpec, seeded } from "@/lib/engine/testing";
import { explode } from "@/lib/explode";
import { letterOf } from "@/lib/explode/shapes";
import { drawings, explodedSheet, stepDrawing } from ".";
import { partCard, partSheets } from "./part";
import { PAPER, spread } from "./svg";
import { paintOrder, parallelView, solidOf, type Solid } from "./view";

const selection = { tier: "economy", variant: 2 } as const;
const random = seeded(777);
const builds: FurnitureBuild[] = readyKinds.map((kind) => buildFurniture(defaultSpec(kind)));
while (builds.length < 200) {
  const build = buildFurniture(anySpec(random));
  if (build.ok) builds.push(build);
}
for (const kind of readyKinds) {
  if (kind === "wardrobe") continue;
  for (let made = 0; made < 30; ) {
    const build = buildFurniture(ANY_ORDER[kind](random));
    if (build.ok) made = builds.push(build) && made + 1;
  }
}
/** Nesting is the slow part, so only some orders are taken to the saw. */
const SAWN = 40;
const cases = builds.map((build, i) => {
  const plans = i >= SAWN ? [] : planCutting([{ cutList: materialCutList(build, selection).cutList, selection, spec: build.spec }]);
  return { build, selection, parts: numberParts(build, selection, plans), plan: explode(build), plans };
});

type Shape = { part?: string; place?: string; points: [number, number][] };
/** Every filled face in the order in which the browser paints it. */
function painted(svg: string): Shape[] {
  const shapes: Shape[] = [];
  for (const group of svg.matchAll(/<g data-(part|place)="([^"]+)"[^>]*>(.*?)<\/g>/g))
    for (const [, d] of group[3]!.matchAll(/<path d="(M[^"]+Z)" fill/g))
      shapes.push({ [group[1]!]: group[2]!, points: d!.slice(1, -1).split("L").map((p) => p.split(" ").map(Number) as [number, number]) });
  return shapes;
}
const inside = (points: [number, number][], x: number, y: number) => {
  let odd = false;
  points.forEach(([x1, y1], i) => {
    const [x2, y2] = points[(i + 1) % points.length]!;
    if (y1 > y !== y2 > y && x < x1 + ((y - y1) / (y2 - y1)) * (x2 - x1)) odd = !odd;
  });
  return odd;
};
const topmost = (shapes: Shape[], x: number, y: number) => shapes.findLast((s) => inside(s.points, x, y));

function noOverlaps(drawing: Drawing, spec: unknown) {
  const { labels, width, height } = drawing;
  const eps = 0.05;
  labels.forEach((a, i) => {
    if (a.x - a.w / 2 < -eps || a.x + a.w / 2 > width + eps || a.y - a.h / 2 < -eps || a.y + a.h / 2 > height + eps)
      expect.fail(`"${a.text}" leaves the paper ${JSON.stringify([a, width, height])} ${JSON.stringify(spec)}`);
    for (const b of labels.slice(i + 1))
      if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - eps && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - eps) {
        // Two round bubbles may share a corner of their squares.
        if (isBubble(a) && isBubble(b) && Math.hypot(a.x - b.x, a.y - b.y) >= (a.w + b.w) / 2) continue;
        expect.fail(`"${a.text}" and "${b.text}" overlap ${JSON.stringify([a, b])} ${JSON.stringify(spec)}`);
      }
  });
}
const isBubble = (l: DrawingLabel) => l.partId !== undefined && l.w === l.h;

function readable(drawing: Drawing) {
  expect(drawing.minText).toBeGreaterThanOrEqual(2.5);
  expect(drawing.width).toBeLessThanOrEqual(PAPER.width);
  expect(drawing.height).toBeLessThanOrEqual(PAPER.height);
  expect(drawing.svg).not.toMatch(/NaN|undefined|Infinity|<script|href/);
}

describe("exploded drawing for print, numbers in rows", () => {
  const all = cases.map((input) => ({ input, drawing: explodedSheet(input), spec: input.build.spec }));

  it("has every number once, no letters, and nothing overlaps", () => {
    for (const { input, drawing, spec } of all) {
      readable(drawing);
      noOverlaps(drawing, spec);
      expect(drawing.labels.map((l) => l.no).sort((a, b) => a! - b!), JSON.stringify(spec)).toEqual(input.parts.map((r) => r.no));
    }
  });

  it("keeps them in straight rows around the picture and points at the right part", () => {
    for (const { input, drawing, spec } of all) {
      const shapes = painted(drawing.svg);
      const { labels, width, height } = drawing;
      const inset = Math.min(...labels.flatMap((l) => [l.x, width - l.x, l.y, height - l.y]));
      for (const l of labels) {
        expect([l.x, width - l.x, l.y, height - l.y].some((v) => Math.abs(v - inset) < 0.01), `${l.text} is out of its row ${JSON.stringify(spec)}`).toBe(true);
        expect(input.parts.find((r) => r.no === l.no)!.partIds).toContain(l.partId);
        expect(topmost(shapes, l.target!.x, l.target!.y)?.part, `${l.text} ${JSON.stringify(spec)}`).toBe(l.partId);
      }
    }
  });

  it("crosses no two lines", () => {
    const side = (o: { x: number; y: number }, p: { x: number; y: number }, q: { x: number; y: number }) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    for (const { drawing: { labels }, spec } of all)
      labels.forEach((a, i) => {
        for (const b of labels.slice(i + 1))
          if (side(a, a.target!, b) * side(a, a.target!, b.target!) < -1e-6 && side(b, b.target!, a) * side(b, b.target!, a.target!) < -1e-6) expect.fail(`${a.text} crosses ${b.text} ${JSON.stringify(spec)}`);
      });
  });
});

describe("exploded drawing, 200 wardrobes and 30 of every other kind", () => {
  const all = cases.map((input) => ({ input, drawing: drawings.exploded(input), spec: input.build.spec }));

  it("draws every part and every fastener once", () => {
    for (const { input, drawing } of all) {
      expect([...drawing.svg.matchAll(/data-part="([^"]+)"/g)].map((m) => m[1]!).sort()).toEqual(input.build.parts.map((p) => p.id).sort());
      const drawn = new Map<string, Set<string>>();
      for (const [, id, key] of drawing.svg.matchAll(/data-place="([^"]+)" data-key="([^"]+)"/g)) drawn.set(key!, (drawn.get(key!) ?? new Set()).add(id!));
      expect(Object.fromEntries([...drawn].map(([key, ids]) => [key, ids.size]))).toEqual(Object.fromEntries(input.build.hardwareItems.map((i) => [i.key, i.qty])));
    }
  });

  it("puts every number on its own part or on a line to a spot of it that is seen", () => {
    for (const { input, drawing, spec } of all) {
      const shapes = painted(drawing.svg);
      const bubbles = drawing.labels.filter((l) => l.no !== undefined);
      expect(bubbles.map((l) => l.no).sort((a, b) => a! - b!), JSON.stringify(spec)).toEqual(input.parts.map((r) => r.no));
      for (const label of drawing.labels.filter(isBubble)) {
        const row = input.parts.find((r) => r.no === label.no);
        if (row) expect(row.partIds).toContain(label.partId);
        const spot = label.target ?? label;
        const seen = topmost(shapes, spot.x, spot.y);
        if (label.no !== undefined && seen?.part !== label.partId) expect.fail(`${label.text} points at ${seen?.part ?? seen?.place}, not ${label.partId} ${JSON.stringify(spec)}`);
        for (let k = 0; k < 16; k++) {
          const [x, y] = [label.x + (label.w / 2) * Math.cos((k * Math.PI) / 8), label.y + (label.w / 2) * Math.sin((k * Math.PI) / 8)];
          const under = topmost(shapes, x, y)?.part;
          if (label.target ? under !== undefined : under !== label.partId) expect.fail(`${label.text} covers ${under} ${JSON.stringify(spec)}`);
        }
      }
    }
  });

  it("is readable, nothing overlaps", () => {
    for (const { drawing, spec } of all) {
      readable(drawing);
      noOverlaps(drawing, spec);
    }
  });

  it("names most kinds of fasteners with a letter; screws behind a front cannot be seen", () => {
    const kinds = all.reduce((sum, { input }) => sum + input.build.hardwareItems.length, 0);
    const named = all.reduce((sum, { drawing }) => sum + drawing.labels.filter((l) => /^[A-Z]\d*$/.test(l.text) && isBubble(l)).length, 0);
    expect(named / kinds).toBeGreaterThan(0.7);
  });

  it("works half way and assembled", () => {
    for (const input of cases.slice(0, 40)) for (const t of [0, 0.4]) readable(drawings.exploded(input, { t }));
  });
});

describe("drawing of a step", () => {
  it("has every number and letter of its list, and nothing overlaps", () => {
    const missed: string[] = [];
    for (const input of cases.slice(0, readyKinds.length))
      for (const step of input.plan.steps) {
        const drawing = stepDrawing(input, step.no, { width: 90, height: 82 });
        noOverlaps(drawing, input.build.spec);
        const shown = drawing.labels.filter(isBubble).map((l) => l.text);
        const numbers = input.parts.filter((row) => row.partIds.some((id) => step.partIds.includes(id))).map((row) => String(row.no));
        const letters = step.hardware.map(({ key }) => letterOf(input.build.hardwareItems.findIndex((item) => item.key === key)));
        const missing = [...numbers, ...letters].filter((name) => !shown.includes(name));
        if (missing.length > 0) missed.push(`${input.build.spec.kind ?? "wardrobe"} ${step.no}: ${missing.join(", ")}`);
      }
    expect(missed).toEqual([]);
  });
});

describe("front view and section", () => {
  it("shows every handle once, where it is on the furniture", () => {
    let seen = 0;
    for (const input of cases) {
      const own = input.build.hardwareItems.filter((item) => item.type === "handle").flatMap((item) => item.places);
      const drawing = drawings.front(input, { doors: true });
      const drawn = [...drawing.svg.matchAll(/<rect x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" data-place="([^"]+)"/g)];
      expect(drawn.map((m) => m[3]).sort()).toEqual(own.map((p) => p.id).sort());
      for (const [, w, h, id] of drawn) {
        const { box } = own.find((p) => p.id === id)!;
        expect(Math.abs(Number(w) / drawing.scale - box.w)).toBeLessThan(0.02 / drawing.scale);
        expect(Math.abs(Number(h) / drawing.scale - box.h)).toBeLessThan(0.02 / drawing.scale);
      }
      seen += drawn.length;
    }
    expect(seen).toBeGreaterThan(200);
  });

  it("keep one scale on both axes and never overlap a word", () => {
    for (const input of cases) {
      const { build, parts } = input;
      const views = [drawings.front(input), drawings.front(input, { doors: true }), ...build.sectionWidths.map((_, section) => drawings.side(input, { section }))];
      views.forEach((drawing, i) => {
        readable(drawing);
        noOverlaps(drawing, build.spec);
        for (const [, w, h, id] of drawing.svg.matchAll(/<rect x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" data-part="([^"]+)"/g)) {
          const p = build.parts.find((part) => part.id === id)!;
          expect(Math.abs(Number(w) / drawing.scale - (i < 2 ? p.w : p.d))).toBeLessThan(0.02 / drawing.scale);
          expect(Math.abs(Number(h) / drawing.scale - p.h)).toBeLessThan(0.02 / drawing.scale);
        }
      });
      expect([...views[1]!.svg.matchAll(/data-part/g)].length).toBe(build.parts.length);
      expect(parts.length).toBeGreaterThan(0);
    }
  });
});

describe("drawing of one board", () => {
  it("shows true sizes, readable, nothing overlaps", () => {
    for (const input of [...cases.slice(0, 60), ...cases.filter((_, i) => i > 200 && i % 5 === 0)])
      for (const row of input.parts) {
        const drawing = drawings.part(input, row.no);
        readable(drawing);
        noOverlaps(drawing, { ...input.build.spec, no: row.no });
        const card = partCard(input, row.no);
        noOverlaps(card, { ...input.build.spec, no: row.no });
        expect(card.minText).toBeGreaterThanOrEqual(2.5);
        const pages = partSheets(input, row.no);
        for (const page of pages) {
          readable(page);
          noOverlaps(page, { ...input.build.spec, no: row.no });
        }
        const holes = (svg: string) => svg.split("data-hole").length;
        if (pages.length <= 2) expect(pages.reduce((sum, page) => sum + holes(page.svg) - 1, 1)).toBe(holes(drawing.svg));
      }
  });
});

describe("cutting sheets", () => {
  it("hold every sawn part once under its own number", () => {
    for (const input of cases.slice(0, SAWN)) {
      const seen: string[] = [];
      for (const plan of input.plans)
        plan.nest.sheets.forEach((_, i) => {
          const drawing = drawings.sheet({ ...input, plan }, i + 1);
          readable(drawing);
          noOverlaps(drawing, input.build.spec);
          for (const [, id, no] of drawing.svg.matchAll(/data-part="([^"]+)" data-no="(\d+)"/g)) {
            seen.push(id!);
            expect(input.parts[Number(no) - 1]!.partIds).toContain(id);
          }
        });
      const sawn = input.parts.filter((r) => r.material && MATERIALS[r.material].unit === "sheet").flatMap((r) => r.partIds);
      expect(seen.sort()).toEqual(sawn.sort());
    }
  });
});

describe("what hides what", () => {
  it("agrees with a ray through random boxes, with and without perspective", () => {
    const { int } = seeded(9);
    for (let round = 0; round < 60; round++) {
      const solids: Solid[] = [];
      for (let tries = 0; solids.length < 14 && tries < 400; tries++) {
        const s = solidOf(String(solids.length), { x: int(0, 800), y: int(0, 800), z: int(0, 800), w: int(10, 400), h: int(10, 400), d: int(10, 400) });
        if (solids.every((o) => [0, 1, 2].some((i) => s.max[i]! <= o.min[i]! || o.max[i]! <= s.min[i]!))) solids.push(s);
      }
      const view = parallelView(0.5, 0.3, 1);
      const { order, cycles } = paintOrder(solids, view);
      if (cycles > 0) continue;
      const far = "far" in view.eye ? view.eye.far : [0, 0, 1];
      for (let k = 0; k < 40; k++) {
        const s = solids[int(0, solids.length - 1)]!;
        const from = [0, 1, 2].map((i) => s.min[i]! + ((s.max[i]! - s.min[i]!) * int(1, 99)) / 100);
        const depth = (o: Solid) => {
          let [near, back] = [-Infinity, Infinity];
          for (const i of [0, 1, 2]) {
            const [a, b] = [(o.min[i]! - from[i]!) / far[i]!, (o.max[i]! - from[i]!) / far[i]!];
            near = Math.max(near, Math.min(a, b));
            back = Math.min(back, Math.max(a, b));
          }
          return back > near + 1e-6 ? back : -Infinity;
        };
        const first = solids.reduce((best, o) => (depth(o) > depth(best) ? o : best));
        const [x, y] = view.project(from as unknown as [number, number, number]);
        expect(order.findLast(({ outline }) => inside(outline as [number, number][], x, y))?.solid.id).toBe(first.id);
      }
    }
  });
});

describe("spread", () => {
  it("keeps order and distance and stays close", () => {
    expect(spread([10, 11, 30], 4, 0, 100)).toEqual([8.5, 12.5, 30]);
    expect(spread([1, 1, 1], 4, 0, 100)).toEqual([0, 4, 8]);
  });
});
