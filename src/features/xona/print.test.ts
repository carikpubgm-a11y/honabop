import { describe, expect, it } from "vitest";
import { bodiesOf } from "./logic/geometry";
import { gapsOf } from "./logic/place";
import { samplePlan } from "./logic/start";
import { placeOf, scaleFor } from "./PrintSheet";
import { solidParts } from "./room-model";

describe("A4", () => {
  it("takes the largest usual scale that fits", () => {
    expect(scaleFor({ width: 4200, length: 3400 }, 6)).toBe(30);
    expect(scaleFor({ width: 2000, length: 1500 }, 2)).toBeLessThan(20.1);
    let before = 0;
    for (let size = 1500; size <= 12_000; size += 500) {
      const scale = scaleFor({ width: size, length: size }, 6);
      expect(scale).toBeGreaterThanOrEqual(before);
      expect(size / scale).toBeLessThan(186);
      before = scale;
    }
  });

  it("measures every piece from the left corner of its own wall", () => {
    const plan = samplePlan("Namuna");
    for (const body of bodiesOf(plan)) {
      const { wall, corner, away } = placeOf(plan, body);
      const gaps = gapsOf({ ...plan, openings: [], items: plan.items.filter(({ id }) => id === body.id), taken: plan.taken.filter(({ id }) => id === body.id) }, body.id);
      expect([corner, away]).toEqual([[gaps.left, gaps.up], [gaps.up, gaps.right], [gaps.right, gaps.down], [gaps.down, gaps.left]][wall]);
    }
  });
});

describe("walls of the 3D room", () => {
  it("are solid around their openings and nowhere else", () => {
    const openings = [
      { offset: 200, width: 800, height: 2000, sill: 0 },
      { offset: 1500, width: 1200, height: 1400, sill: 850 },
    ];
    const parts = solidParts(4000, 2700, openings);
    const area = parts.reduce((sum, { w, h }) => sum + w * h, 0);
    expect(area).toBe(4000 * 2700 - 800 * 2000 - 1200 * 1400);
    for (const { x, y, w, h } of parts) for (const o of openings) expect(x < o.offset + o.width && x + w > o.offset && y < o.sill + o.height && y + h > o.sill).toBe(false);
    expect(solidParts(3000, 2700, [])).toEqual([{ x: 0, y: 0, w: 3000, h: 2700 }]);
  });
});
