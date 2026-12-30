import { describe, expect, it } from "vitest";
import { KIND_LIMITS, LIMITS, type FurnitureBuild } from "@/lib/contracts";
import { appliancesOf, buildFurniture, defaultSpec, numberParts, readyKinds } from "@/lib/engine";
import { ANY_ORDER, seeded } from "@/lib/engine/testing";
import { rowsOf } from "@/features/explode/rows";
import { explode } from "@/lib/explode";
import { explodedSheet, generalSheet, titleBlock, titleLine, variantsOf, zonesOf, type DocumentInfo } from ".";
import { LYING } from "./general";
import { mm } from "./svg";

const selection = { tier: "economy", variant: 2 } as const;
const random = seeded(4242);
const info: DocumentInfo = {
  owner: "Juda uzun nomli mebel ustaxonasi va hamkorlari",
  number: "XB-2026-001204",
  title: "Yotoqxona uchun uch eshikli katta shkaf, tortmalari bilan",
  date: "30.12.2026",
  drawnBy: "Xonabop dasturi",
  revision: 12,
  sheet: { no: 2, of: 117 },
  status: "Dastlabki",
  room: { width: 2712, height: 2655 },
};

/** Every kind as it comes, 40 of any order, and as small and as large as may be asked for. */
const cases: { name: string; build: FurnitureBuild }[] = readyKinds.flatMap((kind) => {
  const own = [{ name: kind as string, build: buildFurniture(defaultSpec(kind)) }];
  if (kind === "kitchen") own.push(...kitchens());
  const limits = kind === "wardrobe" ? LIMITS : KIND_LIMITS[kind];
  for (const [w, h] of [["min", "min"], ["min", "max"], ["max", "min"], ["max", "max"]] as const)
    for (const d of ["min", "max"] as const) {
      // Not every order can be made at its limits: the first one that can.
      for (let tries = 0; tries < 400; tries++) {
        const spec = { ...ANY_ORDER[kind](random), width: limits.width[w], height: limits.height[h], depth: limits.depth[d] };
        const build = buildFurniture(spec as Parameters<typeof buildFurniture>[0]);
        if (!build.ok) continue;
        own.push({ name: `${kind} ${w} ${h} ${d}`, build });
        break;
      }
    }
  while (own.length < 40) {
    const build = buildFurniture(ANY_ORDER[kind](random));
    if (build.ok) own.push({ name: `${kind} ${JSON.stringify(build.spec)}`, build });
  }
  return own;
});
/** Its modules must add up to the width, so chance never meets the limits. */
function kitchens() {
  const { width, height, depth } = KIND_LIMITS.kitchen;
  const row = <T extends string>(types: readonly T[], w: number, count: number) => Array.from({ length: count }, (_, i) => ({ type: types[i % types.length]!, width: w / count }));
  return [width.min, width.max].flatMap((w) =>
    [height.min, height.max].flatMap((h) =>
      [depth.min, depth.max].map((d) => {
        const count = w === width.min ? 2 : 10;
        const low = h === height.min;
        const build = buildFurniture({ ...defaultSpec("kitchen"), width: w, height: h, depth: d, counterHeight: low ? h : 950, lower: row(["drawers", "door", "door"], w, count), upper: low ? [] : row(["door", "open"], w, count) } as Parameters<typeof buildFurniture>[0]);
        expect(build.ok, `kitchen ${w} ${h} ${d}`).toBe(true);
        return { name: `kitchen ${w === width.min ? "min" : "max"} ${low ? "min" : "max"} ${d}`, build };
      }),
    ),
  );
}
const sheets = cases.map(({ name, build }) => {
  const input = { build, selection, parts: numberParts(build, selection) };
  return { name, build, drawing: generalSheet(input, info) };
});

describe("general sheet, 40 of every kind and the limits of size", () => {
  it("covers the limits of every kind", () => {
    for (const kind of readyKinds) expect(cases.filter(({ name }) => new RegExp(`^${kind} (min|max) `).test(name)).length, kind).toBeGreaterThanOrEqual(4);
  });

  it("says how far upper cabinets come out of the wall, doors and all, and names what is bought elsewhere", () => {
    let seen = 0;
    for (const { name, build, drawing } of sheets) {
      if (build.spec.kind !== "kitchen" || build.spec.upper.length === 0) continue;
      const upper = build.parts.filter((p) => p.y > (build.spec as { counterHeight: number }).counterHeight + 100);
      const [from, to] = [Math.min(...upper.map((p) => p.z)), Math.max(...upper.map((p) => p.z + p.d))];
      expect(drawing.svg, name).toContain(`data-dim="z" data-from="${from}" data-to="${to}"`);
      seen++;
      for (const { type } of appliancesOf(build)) expect(drawing.svg, name).toContain(`data-appliance="${type}"`);
    }
    expect(seen).toBeGreaterThan(5);
  });

  it("shows every cabinet and section the lists speak of, on the sheet and on the exploded picture", () => {
    for (const { name, build, drawing } of sheets) {
      const zones = zonesOf(build).filter((own) => !own.inner).map(({ no }) => no);
      const inner = zonesOf(build).filter((own) => own.inner).map(({ no }) => no).sort((a, b) => a - b);
      const drawn = (svg: string) => [...svg.matchAll(/data-zone="(\d+)"/g)].map((m) => Number(m[1])).sort((a, b) => a - b);
      expect(drawn(drawing.svg), name).toEqual(zones);
      expect([...drawing.svg.matchAll(/data-inner="(\d+)"/g)].map((m) => Number(m[1])).sort((a, b) => a - b), name).toEqual(inner);
      const input = { build, selection, parts: numberParts(build, selection), plan: explode(build) };
      const words = input.parts.filter((row) => row.role !== "metal").flatMap((row) => variantsOf(input, row).map((own) => own.where)).join("; ");
      for (const [, list, what] of words.matchAll(/(\d[\d, ]*)-(korpus|boʻlim)/g))
        for (const no of list!.split(",").map(Number)) expect(what === "boʻlim" && inner.length > 0 ? inner : zones, `${name}: ${words}`).toContain(no);
      const rows = rowsOf(build);
      const pictures = rows ? (["upper", "lower"] as const).map((own) => explodedSheet(input, { only: (id) => rows.get(id) === own, height: 115 })) : [explodedSheet(input)];
      // One that is hidden behind the others on the picture still stands on the sheet.
      const seen = pictures.flatMap((own) => drawn(own.svg));
      expect(new Set(seen).size, name).toBe(seen.length);
      if (name.length < 12) expect(seen.sort((a, b) => a - b), name).toEqual(zones);
    }
  });

  it("does not call a door with a mirror a mirror of 16 mm", () => {
    const build = buildFurniture(defaultSpec("wardrobe"));
    const looks = [{ tier: "medium", variant: 3 }, { tier: "premium", variant: 3 }] as const;
    for (const selection of looks) {
      const parts = numberParts(build, selection);
      const words = generalSheet({ build, selection, parts }, info).labels.map((l) => l.text).join(" ");
      expect(words).toContain("tayyor panel, umumiy qalinligi 16\u00a0mm");
      expect(words).not.toMatch(/(Koʻzgu|alyumin) 16 mm/);
    }
  });

  it("measures the furniture of the engine and nothing else", () => {
    for (const { name, build, drawing } of sheets) {
      const edges = { x: new Set<number>(), y: new Set<number>([0]), z: new Set<number>() };
      for (const p of build.parts) {
        for (const [axis, at, size] of [["x", p.x, p.w], ["y", p.y, p.h], ["z", p.z, p.d]] as const) edges[axis].add(at).add(at + size);
      }
      const front = Math.max(...build.parts.map((p) => p.z + p.d));
      const reach = new Set(build.parts.flatMap((p) => (p.name === "door" ? [p.w] : p.name === "drawer-side" ? [p.d] : [])));
      const dims = [...drawing.svg.matchAll(/data-dim="(.)" data-from="([^"]+)" data-to="([^"]+)" data-paper="([^"]+)"/g)];
      expect(dims.length, name).toBeGreaterThan(4);
      // The number in a dark square names a cabinet or a section, it measures nothing.
      const squares = [...drawing.svg.matchAll(/<rect data-(?:zone|inner)="(\d+)" x="([^"]+)" y="([^"]+)" width="([^"]+)" height="([^"]+)"/g)].map((m) => ({ no: m[1], x: Number(m[2]) + Number(m[4]) / 2, y: Number(m[3]) + Number(m[5]) / 2 }));
      const inSquare = (l: (typeof drawing.labels)[number]) => squares.some((c) => c.no === l.text && Math.hypot(c.x - l.x, c.y - l.y) < 0.02);
      const written = drawing.labels.filter((l) => !inSquare(l)).map((l) => l.text).filter((words) => /^[\d\s\u00a0,]+$/.test(words) && words !== String(info.revision));
      for (const [, axis, a, b, paper] of dims) {
        const [from, to] = [Number(a), Number(b)];
        const known = edges[axis as "x"];
        const swing = axis === "z" && reach.has(to - from) && from <= front;
        if (!swing && !(known.has(from) && known.has(to))) expect.fail(`${axis} ${from}–${to} is no edge of ${name}`);
        expect(Math.abs(Number(paper) - (to - from) * drawing.scale), `${name} ${axis} ${from}–${to}`).toBeLessThan(0.02);
        const at = written.indexOf(mm(to - from));
        expect(at, `${mm(to - from)} on ${name}`).toBeGreaterThanOrEqual(0);
        written.splice(at, 1);
      }
      // No number stands on the paper without its line.
      expect(written, name).toEqual([]);
      const [w, h, d] = (["x", "y", "z"] as const).map((axis) => Math.max(...edges[axis]) - Math.min(...edges[axis]));
      for (const size of [w!, h!, d!]) expect(drawing.labels.some((l) => l.text === mm(size)), `${size} of ${name}`).toBe(true);
    }
  });

  it("lies on one A4, is readable, and no words touch", () => {
    const eps = 0.05;
    for (const { name, drawing } of sheets) {
      expect([drawing.width, drawing.height]).toEqual([LYING.width, LYING.height]);
      expect(drawing.minText).toBeGreaterThanOrEqual(2.5);
      expect(drawing.svg).not.toMatch(/NaN|undefined|Infinity|<script|href/);
      drawing.labels.forEach((a, i) => {
        if (a.x - a.w / 2 < 0 || a.x + a.w / 2 > LYING.width || a.y - a.h / 2 < 0 || a.y + a.h / 2 > LYING.height) expect.fail(`"${a.text}" leaves the paper: ${name}`);
        for (const b of drawing.labels.slice(i + 1))
          if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 - eps && Math.abs(a.y - b.y) < (a.h + b.h) / 2 - eps) expect.fail(`"${a.text}" and "${b.text}" overlap: ${name}`);
      });
      // Every drawn board stays inside the frame and off the title block.
      const block = drawing.svg.match(/data-block=""><rect x="([\d.]+)" y="([\d.]+)"/)!;
      for (const [, x, y, w, h] of drawing.svg.matchAll(/<rect x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)" data-(?:part|cut)/g)) {
        const [right, low] = [Number(x) + Number(w), Number(y) + Number(h)];
        if (Number(x) < 1 || Number(y) < 1 || right > LYING.width - 1 || low > LYING.height - 1 || (right > Number(block[1]) && low > Number(block[2]))) expect.fail(`a board leaves its place: ${name}`);
      }
      for (const [, x, y, r] of drawing.svg.matchAll(/data-swing="[^"]+" d="M([\d.]+) ([\d.]+)V([\d.]+)"/g))
        if (Number(r) > LYING.height - 1 || (Number(x) > Number(block[1]) && Number(r) > Number(block[2]))) expect.fail(`a door opens over the block: ${name} ${y}`);
    }
  });

  it("shows every door with the side of its hinges, and says where it is cut", () => {
    for (const { name, build, drawing } of sheets) {
      const doors = build.parts.filter((p) => p.name === "door" && p.hinge).map((p) => p.id);
      expect([...drawing.svg.matchAll(/data-hinge="([^"]+)"/g)].map((m) => m[1]!).sort(), name).toEqual(doors.sort());
      expect(drawing.svg.match(/data-mark/g), name).toHaveLength(2);
      expect(drawing.svg.match(/data-cut/g)?.length, name).toBeGreaterThan(1);
      const all = [...drawing.svg.matchAll(/data-view="([^"]+)"/g)].map((m) => m[1]);
      // The view in space comes only where the paper is free.
      const views = all.filter((view) => view !== "space");
      expect(views).toEqual(build.parts.some((p) => p.name === "door") ? ["front", "inside", "cut", "above"] : ["inside", "cut", "above"]);
    }
  });

  it("shows how it stands, on free paper only", () => {
    let shown = 0;
    for (const { name, drawing } of sheets) {
      const [, x, y, w, h] = drawing.svg.match(/data-view="space"><svg x="([-\d.]+)" y="([-\d.]+)" width="([-\d.]+)" height="([-\d.]+)"/) ?? [];
      if (!x) continue;
      shown++;
      const box = { l: Number(x), t: Number(y), r: Number(x) + Number(w), b: Number(y) + Number(h) };
      expect(box.l > 0 && box.t > 0 && box.r < LYING.width && box.b < LYING.height, name).toBe(true);
      const under = drawing.labels.filter((l) => l.x + l.w / 2 > box.l && l.x - l.w / 2 < box.r && l.y + l.h / 2 > box.t && l.y - l.h / 2 < box.b);
      expect(under.map((l) => l.text), name).toEqual([]);
    }
    expect(shown).toBeGreaterThan(20);
  });

  it("lets the inside be seen through glass doors", () => {
    const build = buildFurniture(defaultSpec("wardrobe"));
    const glass = { tier: "premium", variant: 3 } as const;
    const { svg } = generalSheet({ build, selection: glass, parts: numberParts(build, glass) });
    const door = build.parts.find((p) => p.name === "door")!.id;
    expect(svg).toMatch(new RegExp(`data-part="${door}"[^>]*fill-opacity`));
  });
});

describe("general sheet of a kitchen", () => {
  it("names the place of every appliance, and only of those in the order", () => {
    for (const { name, build, drawing } of sheets) {
      const own = appliancesOf(build).map((a) => a.type as string).sort();
      const drawn = new Set([...drawing.svg.matchAll(/data-appliance="([^"]+)"/g)].map((m) => m[1]!));
      for (const kind of drawn) expect(own, name).toContain(kind);
      if (build.spec.kind === "kitchen") expect([...drawn].sort(), name).toEqual([...new Set(own)]);
    }
  });
});

describe("general sheet without the face of the site", () => {
  it("keeps every line as long as its place", () => {
    for (const { name, drawing } of sheets) {
      const texts = [...drawing.svg.matchAll(/<text [^>]*textLength="([\d.]+)" lengthAdjust="spacingAndGlyphs"/g)].map((m) => Number(m[1]));
      expect(texts, name).toHaveLength(drawing.labels.length);
      drawing.labels.forEach((l, i) => expect(texts[i], `${l.text} on ${name}`).toBeLessThanOrEqual(Math.max(l.w, l.h) + 0.01));
    }
  });
});

describe("the note about unconfirmed fastener rules", () => {
  const { build } = cases[0]!;
  const says = (confirmed?: boolean) =>
    generalSheet({ build, selection, parts: numberParts(build, selection) }, { ...info, confirmed }).labels.some(({ text }) => text.includes("tasdiqlamagan"));
  it("goes only when the maker confirmed them", () => {
    expect([says(), says(false), says(true)]).toEqual([true, true, false]);
  });
});

describe("title block", () => {
  it("leaves what is not known empty", () => {
    const names = titleBlock({}).labels.map((l) => l.text);
    expect(names).toHaveLength(11);
    expect(titleBlock({ number: "X-1" }).labels.map((l) => l.text).filter((words) => !names.includes(words))).toEqual(["X-1"]);
  });
  it("keeps long words in their fields and escapes them", () => {
    const { svg, labels, width } = titleBlock({ ...info, title: `<b>"${"uzun ".repeat(60)}` });
    expect(svg).not.toContain("<b>");
    for (const l of labels) expect(l.x + l.w / 2).toBeLessThanOrEqual(width);
  });
  it("is one line at the head of other pages", () => {
    expect(titleLine({ number: "X-1", title: "Shkaf", revision: 0, sheet: { no: 3, of: 9 } })).toBe("X-1 · Shkaf · oʻzgarish 0 · 3 / 9-varaq");
    expect(titleLine({})).toBe("");
  });
});
