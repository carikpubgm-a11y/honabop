import { describe, expect, it } from "vitest";
import type { FurnitureBuild, FurnitureSpec, Part, PartName } from "@/lib/contracts";
import { furnish, screenSize } from "./furnish";
import { random } from "./random";

const part = (name: PartName, x: number, y: number, z: number, w: number, h: number, d: number): Part => ({
  id: `${name}-${x}-${y}`,
  name,
  role: "body",
  x,
  y,
  z,
  w,
  h,
  d,
  grain: "x",
});
const made = (spec: FurnitureSpec, parts: Part[]) => ({ spec, parts }) as unknown as FurnitureBuild;

describe("things with one right place", () => {
  it("gives a 16:9 screen of the asked diagonal", () => {
    const { w, h } = screenSize(65);
    expect(Math.hypot(w - 10, h - 14) / 25.4).toBeCloseTo(65, 0);
    expect(w / h).toBeCloseTo(16 / 9, 1);
  });

  it("hangs the screen in the middle, clear of the shelf above it", () => {
    const spec: FurnitureSpec = { kind: "tv", width: 2600, height: 2000, lowHeight: 480, depth: 420, columns: ["drawer", "open"], upper: "shelf", base: "plinth", screen: 55, mount: "freestanding" };
    const [screen] = furnish(made(spec, [part("top", 0, 464, 0, 2600, 16, 420), part("shelf", 0, 1700, 0, 2600, 16, 220)]), random(3));
    expect(screen!.kind).toBe("screen");
    expect(screen!.x + screen!.w / 2).toBeCloseTo(1300, -1);
    expect(screen!.y).toBeGreaterThan(480);
    expect(screen!.y + screen!.h).toBeLessThan(1700);
  });

  it("keeps every thing of a kitchen on the worktop and out of the sink and hob", () => {
    const spec: FurnitureSpec = {
      kind: "kitchen", width: 2800, height: 2250, depth: 600, counterHeight: 870, upperDepth: 320, mount: "wall-to-wall",
      lower: [{ type: "drawers", width: 600 }, { type: "sink", width: 800 }, { type: "dishwasher", width: 600 }, { type: "oven", width: 600 }, { type: "door", width: 200 }],
      upper: [{ type: "door", width: 2200 }, { type: "hood", width: 600 }],
    };
    const parts = [part("worktop", 0, 832, 0, 2800, 38, 600), part("plinth", 0, 0, 500, 2800, 100, 16), part("door", 1402, 102, 560, 596, 726, 18), part("bottom", 2200, 1700, 0, 600, 16, 320)];
    for (let seed = 1; seed <= 20; seed++) {
      const things = furnish(made(spec, parts), random(seed));
      const kinds = things.map((thing) => thing.kind);
      for (const kind of ["sink", "hob", "oven", "hood"] as const) expect(kinds.filter((k) => k === kind)).toHaveLength(1);
      // Its front is a door of the kitchen: no second face behind it.
      expect(kinds).not.toContain("dishwasher");
      const standing = things.filter((thing) => thing.y >= 870 && thing.y < 900);
      for (const [i, a] of standing.entries()) {
        expect(a.x).toBeGreaterThanOrEqual(0);
        expect(a.x + a.w).toBeLessThanOrEqual(2800);
        for (const b of standing.slice(i + 1)) expect(a.x + a.w <= b.x || b.x + b.w <= a.x, `${a.kind} and ${b.kind}`).toBe(true);
      }
      const sink = things.find((thing) => thing.kind === "sink")!;
      for (const thing of standing) expect(thing.x + thing.w <= sink.x || thing.x >= sink.x + sink.w).toBe(true);
    }
  });
});
