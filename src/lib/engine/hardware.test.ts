import { describe, expect, it } from "vitest";
import { DEFAULT_HARDWARE_RULES, type FurnitureBuild, type HardwareRules, type HardwareType, type WardrobeSpec } from "@/lib/contracts";
import { hardwareDefect, partsDefect } from "./checks";
import { buildWardrobe, drillGroups, drillHoles, interiorOf, numberParts } from "./index";
import { anyInterior, anyRules, anySpec, seeded } from "./testing";

const reference: WardrobeSpec = {
  width: 2200, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding",
};
const qty = (build: FurnitureBuild, type: HardwareType) =>
  build.hardwareItems.reduce((sum, item) => sum + (item.type === type ? item.qty : 0), 0);
const withRules = (patch: Partial<HardwareRules>): HardwareRules => ({ ...DEFAULT_HARDWARE_RULES, ...patch });

describe("fasteners of a wardrobe", () => {
  it("holds under any rules a maker can set, or says what has no room", () => {
    const random = seeded(1002);
    const defects: unknown[] = [];
    let [accepted, refused] = [0, 0];
    for (let i = 0; i < 1_500; i++) {
      const [spec, rules] = [anySpec(random), anyRules(random)];
      const build = buildWardrobe(spec, rules);
      if (build.errors.some((e) => e.code === "interior")) refused++;
      if (!build.ok) continue;
      accepted++;
      const found = hardwareDefect(build);
      if (found) defects.push({ spec, rules, found });
    }
    expect(defects).toEqual([]);
    expect(refused).toBeLessThan(accepted / 100);
  });

  it("the checks themselves notice every kind of mistake", () => {
    const broken = (type: HardwareType, change: (build: FurnitureBuild) => void) => {
      const build = structuredClone(buildWardrobe(reference)) as FurnitureBuild;
      expect(build.hardwareItems.some((i) => i.type === type)).toBe(true);
      change(build);
      return hardwareDefect(build);
    };
    const first = (build: FurnitureBuild, type: HardwareType) => build.hardwareItems.find((i) => i.type === type)!.places[0]!;
    expect(broken("confirmat", (b) => first(b, "confirmat").box.x += 400)).toMatch(/does not touch/);
    expect(broken("confirmat", (b) => first(b, "confirmat").box.y += 6)).toMatch(/sideways/);
    expect(broken("hinge", (b) => first(b, "hinge").box.d -= 45)).toMatch(/does not touch/);
    expect(broken("handle", (b) => first(b, "handle").box.z -= 4)).toMatch(/hits/);
    expect(broken("shelf-pin", (b) => first(b, "shelf-pin").box.x -= 9)).toMatch(/comes out/);
    expect(broken("back-nail", (b) => b.hardwareItems.find((i) => i.type === "back-nail")!.qty++)).toMatch(/quantity/);
    expect(broken("board-screw", (b) => (b.hardwareItems = b.hardwareItems.filter((i) => i.type !== "board-screw" && i.type !== "handle" && i.type !== "handle-screw")))).toMatch(/counts|held by nothing/);
    expect(broken("dowel", (b) => Object.assign(first(b, "dowel"), { joins: [first(b, "dowel").joins[0], first(b, "dowel").joins[0]] }))).toMatch(/itself/);
  });

  it("counts follow the rules", () => {
    const base = buildWardrobe(reference);
    // Rail section 1 shelf, shelves 5, drawers 3 free ones (the fourth is screwed to the liners): 4 pins each.
    expect(qty(base, "shelf-pin")).toBe(4 * 9);
    expect(qty(base, "hinge")).toBe(30);
    expect(qty(base, "hinge-screw")).toBe(4 * 30);
    expect(qty(base, "slide-screw")).toBe(12 * 4);
    expect(qty(base, "wall-bracket")).toBe(4);
    expect(base.hardware).toEqual({ hinges: 30, slides: 4, handles: 10, rails: 1 });

    const more = (patch: Partial<HardwareRules>, type: HardwareType) => qty(buildWardrobe(reference, withRules(patch)), type);
    expect(more({ shelfPins: { perShelf: 6, extraFromMm: 900 } }, "shelf-pin")).toBe(6 * 9);
    expect(more({ shelfPins: { perShelf: 4, extraFromMm: 700 } }, "shelf-pin")).toBe(6 * 9);
    expect(more({ slides: { screwsPerPair: 8 } }, "slide-screw")).toBe(8 * 4);
    expect(more({ handles: { screwsPerHandle: 1 } }, "handle-screw")).toBe(10);
    expect(more({ nails: { stepMm: 75, endMm: 20 } }, "back-nail")).toBeGreaterThan(1.6 * qty(base, "back-nail"));
    expect(more({ carcassJoint: { ...DEFAULT_HARDWARE_RULES.carcassJoint, maxStepMm: 120 } }, "confirmat")).toBeGreaterThan(qty(base, "confirmat"));
    const cams = buildWardrobe(reference, withRules({ carcassJoint: { ...DEFAULT_HARDWARE_RULES.carcassJoint, outerSides: "cam" } }));
    expect(qty(cams, "cam")).toBeGreaterThan(0);
    expect(qty(cams, "confirmat") + qty(cams, "cam")).toBe(qty(base, "confirmat"));
    const { hinges } = DEFAULT_HARDWARE_RULES;
    const heavy = buildWardrobe(reference, withRules({ hinges: { ...hinges, heavyKg: 5 } }));
    expect(heavy.hardware.hinges).toBe(6 * 6);
    expect(qty(buildWardrobe({ ...reference, height: 1199 }), "wall-bracket")).toBe(0);
  });

  it("equal doors are drilled alike: one pattern for the left ones, one for the right ones", () => {
    const random = seeded(1003);
    let [builds, alike] = [0, 0];
    while (builds < 200) {
      const build = buildWardrobe({ ...anySpec(random), doors: true });
      if (!build.ok) continue;
      builds++;
      const groups = numberParts(build, { tier: "medium", variant: 1 })
        .filter((row) => row.name === "door")
        .map((row) => drillGroups(build, row.partIds).length);
      if (Math.max(...groups) <= 2) alike++;
    }
    // The rest have shelves so placed that no common heights exist.
    expect(alike).toBeGreaterThan(190);
  });

  it("drills nothing without a fastener and gives the holes of one board", () => {
    const build = buildWardrobe(reference);
    const [side] = build.parts;
    const all = drillHoles(build);
    expect(drillHoles(build, side!.id)).toEqual(all.filter((hole) => hole.partId === side!.id));
    const door = drillHoles(build, "door-1");
    expect(door.filter((h) => h.type === "hinge")).toHaveLength(5);
    expect(door.filter((h) => h.type === "hinge").every((h) => h.diameter === 35 && h.depth === 12 && !h.through && h.face === "z-")).toBe(true);
    expect(door.filter((h) => h.type === "handle-screw").every((h) => h.through)).toBe(true);
    const confirmat = all.filter((h) => h.placeId === "confirmat-1");
    expect(confirmat.map(({ diameter, depth, through }) => [diameter, depth, through])).toEqual([[7, 16, true], [5, 34, false]]);
  });

  it("counts one order in less than 20 ms", () => {
    const big: WardrobeSpec = { ...reference, width: 2740, height: 2700, sections: ["drawers", "drawers", "shelves", "drawers", "rail", "drawers"] };
    buildWardrobe(big);
    const start = performance.now();
    for (let i = 0; i < 20; i++) buildWardrobe(big);
    expect((performance.now() - start) / 20).toBeLessThan(20);
  });
});

describe("interior set by hand", () => {
  it("random: exactly what was asked, or a reason", () => {
    const random = seeded(1004);
    const defects: unknown[] = [];
    let accepted = 0;
    for (let i = 0; i < 4_000; i++) {
      const base = anySpec(random);
      const interior = anyInterior(random, base);
      const spec = { ...base, interior };
      const build = buildWardrobe(spec);
      if (!build.ok) {
        if (build.errors.some((e) => !e.message || !e.fix)) defects.push({ spec, found: "unexplained" });
        continue;
      }
      accepted++;
      let found = partsDefect(build) ?? hardwareDefect(build);
      const now = interiorOf(build)!;
      if (interior.widths && interior.widths.join() !== now.widths.join()) found ??= "widths differ";
      interior.shelves?.forEach((own, s) => {
        if (own && own.join() !== now.shelves[s]!.join()) found ??= "shelves differ";
      });
      interior.drawers?.forEach((own, s) => {
        if (own !== null && spec.sections[s] === "drawers" && own !== now.drawers[s]) found ??= "drawers differ";
      });
      if (found) defects.push({ spec, found });
    }
    expect(defects).toEqual([]);
    expect(accepted).toBeGreaterThan(1200);
  });

  it("interiorOf written back gives the same wardrobe", () => {
    const random = seeded(1005);
    for (let i = 0; i < 300; i++) {
      const spec = anySpec(random);
      const build = buildWardrobe(spec);
      const interior = interiorOf(build);
      if (!interior) continue;
      const again = buildWardrobe({ ...spec, interior });
      expect(again.errors).toEqual([]);
      expect(again.parts).toEqual(build.parts);
    }
  });

  it("explains what does not fit, in the right section", () => {
    const why = (interior: object, patch: Partial<WardrobeSpec> = {}) =>
      buildWardrobe({ ...reference, ...patch, interior } as WardrobeSpec).errors.map((e) => [e.code, e.section]);
    expect(why({ widths: [712, 712, 712] })).toEqual([]);
    expect(why({ widths: [712, 712, 711] })).toEqual([["interior", undefined]]);
    expect(why({ widths: [712, 712] })).toEqual([["interior", undefined]]);
    expect(why({ widths: [1168, 736, 231] })).toEqual([["interior", 2]]);
    expect(why({ widths: [1168, 736, 231.5] })).toEqual([["interior", undefined]]);
    expect(why({ shelves: [null, [500, 580], null] })).toEqual([["interior", 1]]);
    expect(why({ shelves: [null, [500, 616], null] })).toEqual([]);
    expect(why({ shelves: [null, [99], null] })).toEqual([["interior", 1]]);
    expect(why({ shelves: [null, [], []] })).toEqual([]);
    expect(why({ shelves: [null, null, [500]] })).toEqual([["interior", 2]]);
    expect(why({ drawers: [null, null, 9] })).toEqual([["interior", undefined]]);
    expect(why({ drawers: [null, null, 8] })).toEqual([]);
    expect(why({ drawers: [null, null, 8] }, { height: 1500 })).toEqual([["interior", 2]]);
    expect(why({ shelves: [[300, 600, 900, 1200, 1500, 1800], null, null] })).toEqual([["interior", 0]]);
  });

  it("the rail hangs in the tallest gap, doors end on the dividers", () => {
    const { parts } = buildWardrobe({ ...reference, interior: { widths: [500, 900, 736], shelves: [[200, 1900], null, null] } });
    expect(parts.find((p) => p.name === "rail")!.y).toBe(96 + 1900 - 65);
    const doors = parts.filter((p) => p.name === "door");
    expect(doors.map((d) => d.w)).toEqual([519, 455, 455, 377, 376]);
    const dividers = parts.filter((p) => p.name === "divider").map((p) => p.x + 8);
    for (const x of dividers) expect(doors.some((d) => d.x + d.w === x - 2) && doors.some((d) => d.x === x + 1)).toBe(true);
    expect(Math.max(...doors.map((d) => d.x + d.w))).toBe(2197);
  });
});
