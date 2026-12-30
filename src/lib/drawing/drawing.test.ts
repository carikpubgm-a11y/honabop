import { describe, expect, it } from "vitest";
import { MATERIALS, type Drawing, type DrawingLabel, type FurnitureBuild, type NumberedPart } from "@/lib/contracts";
import { buildFurniture, defaultSpec, materialCutList, numberParts, planCutting, readyKinds } from "@/lib/engine";
import { ANY_ORDER, anySpec, seeded } from "@/lib/engine/testing";
import { rowsOf } from "@/features/explode/rows";
import { explode } from "@/lib/explode";
import { letterOf } from "@/lib/explode/shapes";
import { drawings, explodedSheet, stepDrawing, zonesNote } from ".";
import { drillingPlans, partCard, partPatterns, partSheets, SIGNS, variantsOf } from "./part";
import { MEASURE, mm, PAPER, spread } from "./svg";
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
/** Without the face of the site (a file opened at the workshop) every line is drawn as long as it says: so it must say it, and not more than its place. */
function holdsWidths({ svg, labels }: Drawing) {
  const texts = [...svg.matchAll(/<text ([^>]*)>/g)].map((m) => m[1]!);
  expect(texts).toHaveLength(labels.length);
  texts.forEach((own, i) => {
    const label = labels[i]!;
    const length = Number(own.match(/textLength="([\d.]+)"/)?.[1]);
    expect(own).toContain('lengthAdjust="spacingAndGlyphs"');
    expect(length, label.text).toBeGreaterThan(0);
    expect(length, label.text).toBeLessThanOrEqual(Math.max(label.w, label.h) + 0.01);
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

  /** Bubbles. The dark squares are numbers of cabinets and sections: they have no line and lie on the picture. */
  const numbersOf = ({ labels }: Drawing) => labels.filter((l) => l.no !== undefined);

  it("has every number once, no letters, and nothing overlaps", () => {
    for (const { input, drawing, spec } of all) {
      readable(drawing);
      noOverlaps(drawing, spec);
      holdsWidths(drawing);
      expect(numbersOf(drawing).map((l) => l.no).sort((a, b) => a! - b!), JSON.stringify(spec)).toEqual(input.parts.map((r) => r.no));
      const squares = [...drawing.svg.matchAll(/data-(?:zone|inner)="(\d+)"/g)].map((m) => m[1]);
      const note = zonesNote(input.build);
      // Under the picture it says what the squares are, where there are any.
      expect(drawing.labels.filter((l) => l.no === undefined).map((l) => l.text)).toEqual(note ? [...squares, note] : []);
      expect(note !== "").toBe(squares.length > 0);
    }
  });

  it("keeps them in straight rows around the picture and points at the right part", () => {
    for (const { input, drawing, spec } of all) {
      const shapes = painted(drawing.svg);
      const { width } = drawing;
      // Below the picture is the line about the squares.
      const height = drawing.height - (zonesNote(input.build) ? 6 : 0);
      const labels = numbersOf(drawing);
      const inset = Math.min(...labels.flatMap((l) => [l.x, width - l.x, l.y, height - l.y]));
      for (const l of labels) {
        expect([l.x, width - l.x, l.y, height - l.y].some((v) => Math.abs(v - inset) < 0.01), `${l.text} is out of its row ${JSON.stringify(spec)}`).toBe(true);
        expect(input.parts.find((r) => r.no === l.no)!.partIds).toContain(l.partId);
        expect(topmost(shapes, l.target!.x, l.target!.y)?.part, `${l.text} ${JSON.stringify(spec)}`).toBe(l.partId);
      }
    }
  });

  it("shows a kitchen in two pictures that together have every number", () => {
    for (const { build, ...input } of cases.filter((c) => c.build.spec.kind === "kitchen")) {
      const rows = rowsOf(build);
      if (!rows) continue;
      const pages = (["upper", "lower"] as const).map((row) => explodedSheet({ build, ...input }, { only: (id) => rows.get(id) === row, height: 112 }));
      for (const page of pages) {
        readable(page);
        noOverlaps(page, build.spec);
        holdsWidths(page);
        expect(page.height).toBeLessThanOrEqual(112);
      }
      expect([...new Set(pages.flatMap((page) => numbersOf(page).map((l) => l.no!)))].sort((a, b) => a - b)).toEqual(input.parts.map((r) => r.no));
    }
  });

  it("crosses no two lines", () => {
    const side = (o: { x: number; y: number }, p: { x: number; y: number }, q: { x: number; y: number }) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    for (const { drawing, spec } of all)
      numbersOf(drawing).forEach((a, i, labels) => {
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

  it("draw one box of several alike, and keep the legs a cabinet stands on", () => {
    const [wardrobe, kitchen] = (["wardrobe", "kitchen"] as const).map((kind) => cases[readyKinds.indexOf(kind)]!);
    const boxes = wardrobe!.plan.steps.find((step) => step.partIds.some((id) => id.includes("drawer")) && step.hardware.some((line) => line.type === "slide-pair"))!;
    const drawing = stepDrawing(wardrobe!, boxes.no, { width: 90, height: 80 });
    expect(drawing.svg.match(/data-part=/g)!.length).toBeLessThan(boxes.partIds.length);
    expect(drawing.labels.map((l) => l.text)).toContain("4 tasi bir xil");
    const legs = kitchen!.build.hardwareItems.find((item) => item.type === "leg")!;
    const cover = kitchen!.plan.steps.find((step) => step.partIds.some((id) => kitchen!.build.parts.find((p) => p.id === id)?.name === "worktop"))!;
    for (const { id } of legs.places) expect(stepDrawing(kitchen!, cover.no, { width: 90, height: 80 }).svg).toContain(`data-place="${id}"`);
  });

  it("name only the panels that are there", () => {
    for (const { build, plan } of cases) {
      const names = new Map(build.parts.map((p) => [p.id, p.name]));
      for (const step of plan.steps) if (/devor paneli/.test(step.title)) expect(step.partIds.some((id) => names.get(id) === "backsplash")).toBe(true);
    }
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
        for (const own of [drawing, card]) {
          holdsWidths(own);
          // A sign of the legend and the words after it stay apart.
          for (const [, x, w, start] of own.svg.matchAll(/data-sign="" x="([\d.]+)" y="[\d.]+" width="([\d.]+)"[^>]*\/><text x="([\d.]+)"/g)) expect(Number(start) - Number(x) - Number(w)).toBeGreaterThan(1);
        }
        const pages = partSheets(input, row.no);
        for (const page of pages) {
          readable(page);
          noOverlaps(page, { ...input.build.spec, no: row.no });
        }
        const holes = (svg: string) => svg.split("data-hole").length;
        const plans = row.role === "metal" ? [] : drillingPlans(input, row);
        const all = (own: typeof plans) => own.reduce((sum, plan) => sum + plan.marks.length, 1);
        expect(pages.reduce((sum, page) => sum + holes(page.svg) - 1, 1)).toBe(all(plans));
        // What one page has no room for is said on it.
        const left = Number(drawing.labels.map((l) => l.text.match(/yana (\d+) xili/)?.[1]).find(Boolean) ?? 0);
        expect(holes(drawing.svg)).toBe(all(plans.slice(0, plans.length - left)));
      }
  });
});

describe("boards of one number that are drilled differently", () => {
  const some = [...cases.slice(0, 40), ...cases.filter((_, i) => i > 200 && i % 5 === 0)];
  it("have a letter each, together all boards, and words that tell them apart", () => {
    let lettered = 0;
    for (const input of some)
      for (const row of input.parts.filter((r) => r.role !== "metal")) {
        const variants = variantsOf(input, row);
        expect(variants.flatMap((v) => v.partIds).sort()).toEqual([...row.partIds].sort());
        expect(new Set(variants.map((v) => v.name)).size).toBe(variants.length);
        if (variants.length === 1) expect(variants[0]).toMatchObject({ name: String(row.no), where: "" });
        else {
          lettered++;
          variants.forEach((v, i) => expect(v.name).toBe(`${row.no}${String.fromCharCode(97 + i)}`));
          const words = variants.map((v) => v.where);
          expect(new Set(words).size, `${row.no} ${words.join(" | ")} ${JSON.stringify(input.build.spec)}`).toBe(words.length);
        }
      }
    expect(lettered).toBeGreaterThan(50);
  });

  it("are drawn once each, readable, on the whole or on half of the page", () => {
    for (const input of some)
      for (const row of input.parts.filter((r) => r.role !== "metal")) {
        const patterns = partPatterns(input, row.no);
        expect(patterns.flatMap((p) => p.variants.map((v) => v.name))).toEqual(variantsOf(input, row).map((v) => v.name));
        for (const { half, drawing } of patterns) {
          readable(drawing);
          noOverlaps(drawing, { ...input.build.spec, no: row.no });
          holdsWidths(drawing);
          expect(drawing.width).toBe(half ? 90 : PAPER.width);
        }
      }
  });
});

type Line = [number, number, number, number];
/** All straight pieces of the blue lines. */
function blueLines(svg: string): Line[] {
  const out: Line[] = [];
  for (const [, d] of [...svg.matchAll(/<path [^>]*>/g)].filter(([tag]) => tag.includes(`stroke="${MEASURE}"`)).map(([tag]) => tag.match(/ d="([^"]*)"/)!)) {
    let [x, y] = [0, 0];
    const go = (a: number, b: number) => {
      out.push([x, y, a, b]);
      [x, y] = [a, b];
    };
    for (const [, name, list] of d!.matchAll(/([MLHVhvl])([^MLHVhvlZ]*)/g)) {
      const v = (list!.match(/-?[\d.]+/g) ?? []).map(Number);
      if (name === "M") [x, y] = [v[0]!, v[1]!];
      else if (name === "H") go(v[0]!, y);
      else if (name === "V") go(x, v[0]!);
      else if (name === "h") go(x + v[0]!, y);
      else if (name === "v") go(x, y + v[0]!);
      else for (let i = 0; i < v.length; i += 2) go(v[i]! + (name === "l" ? x : 0), v[i + 1]! + (name === "l" ? y : 0));
    }
  }
  return out;
}
/** The line goes through the box of the words, not only along its side. */
function crosses([x1, y1, x2, y2]: Line, { x, y, w, h }: DrawingLabel): boolean {
  let [a, b] = [0, 1];
  for (const [from, to, middle, half] of [[x1, x2, x, w / 2 - 0.1], [y1, y2, y, h / 2 - 0.1]] as const) {
    const [low, high, d] = [middle - half, middle + half, to - from];
    if (Math.abs(d) < 1e-9) {
      if (from < low || from > high) return false;
    } else {
      a = Math.max(a, Math.min((low - from) / d, (high - from) / d));
      b = Math.min(b, Math.max((low - from) / d, (high - from) / d));
    }
  }
  return a < b;
}

describe("a drilling plan cannot be misread", () => {
  const some = [...cases.slice(0, 40), ...cases.filter((_, i) => i > 200 && i % 5 === 0)];
  const boards = some.flatMap((input) => input.parts.filter((r) => r.role !== "metal").flatMap((row) => partPatterns(input, row.no).map((pattern, i) => ({ input, row, pattern, plan: drillingPlans(input, row)[i]! }))));
  const half = (v: number) => mm(Math.floor(Math.round(v * 2) / 2)) + (Math.round(v * 2) % 2 ? ",5" : "");
  /** The board itself: the first rectangle. */
  const boardOf = (svg: string) => svg.match(/<rect x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/)!.slice(1).map(Number) as [number, number, number, number];
  const blue = (drawing: Drawing) => drawing.labels.filter((l) => /^[\d\u00a0\u202f ]+(,5)?$/.test(l.text));

  it("one sign is one diameter, in the board, the legend and the large picture", () => {
    const signs = new Map<string, Set<string>>();
    for (const [diameter, shape] of Object.entries(SIGNS)) {
      const drawn = shape((x, y) => `${x} ${y}`, "circle");
      signs.set(drawn, (signs.get(drawn) ?? new Set()).add(diameter));
    }
    for (const own of signs.values()) expect([...own]).toHaveLength(1);
    const used = new Set(boards.flatMap(({ plan }) => plan.marks.filter((m) => m.from === "near" || m.from === "far").map((m) => m.diameter)));
    for (const diameter of used) expect(SIGNS[diameter], `Ø${diameter}`).toBeDefined();
    // Edges are drilled for dowels, filled with the colour of a dowel, and for screws, which are left empty.
    expect(new Set(boards.flatMap(({ plan }) => plan.marks.filter((m) => m.from !== "near" && m.from !== "far").map((m) => m.diameter)))).toEqual(new Set([5, 8]));
  });

  it("fills a hole for a dowel in the edge, and draws it longer than wide at every scale", () => {
    for (const { pattern } of boards)
      for (const [, diameter, w, h, fill] of pattern.drawing.svg.matchAll(/<rect data-(?:hole|sign)="" data-diameter="(\d+)" x="[^"]+" y="[^"]+" width="([^"]+)" height="([^"]+)" fill="([^"]+)"/g)) {
        expect(fill === "#fff").toBe(diameter !== "8");
        if (diameter === "8") expect(Math.max(Number(w), Number(h))).toBeGreaterThan(Math.min(Number(w), Number(h)) * 1.2);
      }
  });

  it("no sign hides another: the face lies over the edges, and small drawings keep them apart", () => {
    let seen = 0;
    for (const { pattern, row, plan } of boards) {
      const tags = [...pattern.drawing.svg.split("data-detail")[0]!.matchAll(/<(path|rect) data-hole=""[^>]*>/g)].map(([tag, name]) => ({ tag, edge: name === "rect" }));
      const last = tags.findLastIndex((own) => own.edge);
      const first = tags.findIndex((own) => !own.edge);
      if (first >= 0 && last >= 0) (seen++, expect(last, String(row.no)).toBeLessThan(first));
      if (!pattern.half) continue;
      const boxes = tags.filter((own) => own.edge).map(({ tag }) => ["x", "y", "width", "height"].map((name) => Number(tag.match(new RegExp(` ${name}="([^"]+)"`))![1])) as [number, number, number, number]);
      boxes.forEach(([x, y, w, h], i) => {
        for (const [p, q, a, b] of boxes.slice(i + 1)) expect(x < p + a && p < x + w && y < q + b && q < y + h, `edges of ${row.no}`).toBe(false);
      });
      // A cam meets the end of the hole for its bolt; nothing else may.
      if (plan.marks.some((m) => m.diameter === 15)) continue;
      const [ox, oy, , height] = boardOf(pattern.drawing.svg);
      for (const m of plan.marks.filter((own) => own.from === "near" || own.from === "far")) {
        const [cx, cy] = [ox + m.u * pattern.drawing.scale, oy + height - m.v * pattern.drawing.scale];
        for (const [x, y, w, h] of boxes) expect(Math.hypot(Math.max(0, x - cx, cx - x - w), Math.max(0, y - cy, cy - y - h)), `Ø${m.diameter} of ${row.no}`).toBeGreaterThan(0.6);
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("boards of one number are drawn alike: one scale, in one line, with their words at one place", () => {
    let seen = 0;
    const groups = new Map<NumberedPart, typeof boards>();
    for (const own of boards) groups.set(own.row, [...(groups.get(own.row) ?? []), own]);
    for (const own of groups.values()) {
      if (own.length < 2) continue;
      seen++;
      expect(new Set(own.map(({ pattern }) => pattern.drawing.scale)).size).toBe(1);
      expect(new Set(own.map(({ pattern }) => boardOf(pattern.drawing.svg)[0])).size).toBe(1);
      const words = own.map(({ pattern }) => pattern.drawing.labels.find((l) => l.text.startsWith("A "))!).map((l) => (l.x - l.w / 2).toFixed(1));
      expect(new Set(words).size, String(own[0]!.row.no)).toBe(1);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("the size of the whole board is written larger than the places of its holes", () => {
    for (const { pattern, plan } of boards) {
      const numbers = blue(pattern.drawing);
      const size = (l: DrawingLabel) => Math.min(l.w, l.h);
      const [whole] = numbers.filter((l) => l.text === mm(plan.U)).sort((a, b) => a.y - b.y);
      const places = numbers.filter((l) => l !== whole && l.text !== mm(plan.V));
      for (const own of places) expect(size(whole!)).toBeGreaterThan(size(own) * 1.2);
    }
  });

  it("no blue line runs over a number", () => {
    for (const { row, pattern, input } of boards)
      for (const drawing of [pattern.drawing, drawings.part(input, row.no)]) {
        const lines = blueLines(drawing.svg);
        for (const label of drawing.labels) if (lines.some((line) => crosses(line, label))) expect.fail(`a line over "${label.text}" of part ${row.no} ${JSON.stringify(input.build.spec)}`);
      }
  });

  it("a long list of places becomes all but the others", () => {
    let seen = 0;
    for (const { pattern, input, row } of boards)
      for (const own of pattern.variants) {
        const but = own.where.match(/^(.+) dan boshqa hammasi$/)?.[1];
        if (!but) continue;
        seen++;
        const others = variantsOf(input, row).filter(({ name }) => name !== own.name);
        expect(but).toBe(others.map(({ name }) => name).join(", "));
        expect(own.partIds.length + others.reduce((sum, { partIds }) => sum + partIds.length, 0)).toBe(row.qty);
      }
    expect(seen).toBeGreaterThan(0);
  });

  it("numbers of an edge drilled at places of its own stand at that edge", () => {
    let seen = 0;
    for (const { plan, pattern } of boards) {
      const at = (from: string, axis: "u" | "v") => new Set(plan.marks.filter((m) => m.from === from).map((m) => half(m[axis])));
      const [x, y] = boardOf(pattern.drawing.svg);
      const [left, right, up, down] = [at("u-", "v"), at("u+", "v"), at("v+", "u"), at("v-", "u")];
      if (left.size > 0 && right.size > 0)
        for (const v of left) if (!right.has(v)) (seen++, expect(blue(pattern.drawing).some((l) => l.text === v && l.x < x), v).toBe(true));
      if (up.size > 0 && down.size > 0) for (const u of up) if (!down.has(u)) (seen++, expect(blue(pattern.drawing).some((l) => l.text === u && l.y < y), u).toBe(true));
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("holes of the other face have rows of their own, under its name", () => {
    let seen = 0;
    for (const { plan, pattern, row } of boards) {
      const far = plan.marks.filter((m) => m.from === "far" && !m.through);
      if (far.length === 0) continue;
      seen++;
      const [x, y, w, h] = boardOf(pattern.drawing.svg);
      const words = pattern.drawing.labels.map((l) => l.text);
      expect(words, String(row.no)).toContain(plan.behind);
      expect(words.some((own) => own.startsWith(plan.seen)), String(row.no)).toBe(true);
      const rest = plan.marks.filter((m) => !far.includes(m));
      for (const m of far) {
        expect(blue(pattern.drawing).some((l) => l.text === half(m.u) && l.y < y)).toBe(true);
        expect(blue(pattern.drawing).some((l) => l.text === half(m.v) && l.x < x)).toBe(true);
      }
      // And none of them among those of the face that is shown.
      const below = blue(pattern.drawing).filter((l) => l.y > y + h && l.y < y + h + 22 && l.h > l.w && l.x < x + w).map((l) => l.text);
      const own = new Set(rest.map((m) => half(m.u)));
      if (!pattern.drawing.svg.includes("data-detail")) for (const u of below) expect(own.has(u), `${row.no} ${u}`).toBe(true);
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("holes that run together are drawn once more, large, with their distances", () => {
    let seen = 0;
    for (const { plan, pattern, row } of boards) {
      const s = pattern.drawing.scale;
      const r = (d: number) => Math.max(0.64, (d * s) / 2);
      const flat = plan.marks.filter((m) => m.from === "near" || m.from === "far");
      const tight = flat.some((a, i) => flat.slice(i + 1).some((b) => Math.hypot(a.u - b.u, a.v - b.v) * s < r(a.diameter) + r(b.diameter) - 0.01));
      if (!tight) continue;
      seen++;
      expect(pattern.half, String(row.no)).toBe(false);
      expect(pattern.drawing.svg, String(row.no)).toContain('data-detail="I"');
      expect(pattern.drawing.labels.filter((l) => l.text === "I").length).toBeGreaterThan(0);
      for (const [, values] of pattern.drawing.svg.matchAll(/data-chain="([^"]+)"/g)) {
        const own = values!.split(" ").map(Number);
        for (let i = 1; i < own.length; i++) expect(blue(pattern.drawing).map((l) => l.text)).toContain(half(own[i]! - own[i - 1]!));
      }
    }
    expect(seen).toBeGreaterThan(20);
  });

  it("says which of the boards it is of", () => {
    for (const { pattern, row } of boards)
      for (const own of pattern.variants) if (own.partIds.length < row.qty) expect(own.where, own.name).not.toBe("");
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
          expect(drawing.labels.some((l) => l.text.includes(`${mm(plan.nest.sheet.kerf)} mm`) && l.text.includes(`${mm(plan.nest.sheet.trim)} mm`))).toBe(true);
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
