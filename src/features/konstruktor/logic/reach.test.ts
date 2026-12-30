import { expect, test } from "vitest";
import { FURNITURE_KINDS, type FurnitureSpec, type KitchenSpec } from "@/lib/contracts";
import { defaultSpec } from "@/lib/engine";
import { formatNumber } from "@/lib/format";
import { t } from "@/lib/i18n";
import { clearOf, crowded } from "../Overlay";
import { limitsOf } from "./bays";
import { LEAST, buildOf, place, reachOf, type Axis } from "./edit";
import { removeModule, splitModule } from "./kinds";
import { readSize } from "./number";
import { picturedSample } from "./start";

const AXES: Axis[] = ["width", "height", "depth"];
const VAGUE = [t.engine.issues.invalidModules.message, t.engine.issues.invalidSpec.message];

test.each(FURNITURE_KINDS)("%s: both ends of what is written under a size can be typed, and past them the reason is clear", (kind) => {
  for (const spec of [defaultSpec(kind), picturedSample(kind)!.spec]) {
    for (const axis of AXES) {
      const limits = limitsOf(spec)[axis];
      const reach = reachOf(spec, axis, limits);
      expect(reach.min).toBeLessThanOrEqual(spec[axis]);
      expect(reach.max).toBeGreaterThanOrEqual(spec[axis]);
      for (const end of [reach.min, reach.max]) {
        const { spec: there, reason } = place<FurnitureSpec>(spec, { type: "size", axis }, end);
        expect([there[axis], reason]).toEqual([end, null]);
        expect(buildOf(there).ok).toBe(true);
      }
      for (const past of [limits.min, limits.max]) {
        const { spec: stopped, reason } = place<FurnitureSpec>(spec, { type: "size", axis }, past);
        if (stopped[axis] === past) continue;
        expect(reason?.field).toBe(axis);
        expect(reason?.message).toBeTruthy();
        expect(VAGUE).not.toContain(reason!.message);
      }
    }
  }
});

test("a kitchen that stops gets further the way the words say", () => {
  const spec = defaultSpec("kitchen") as KitchenSpec;
  const limits = limitsOf(spec).width;
  expect(reachOf(spec, "width", limits).max).toBe(limits.max);
  const narrow = place<FurnitureSpec>(spec, { type: "size", axis: "width" }, limits.min);
  expect(narrow.reason?.fix).toContain("olib tashlang");
  const fewer = removeModule(spec, spec.lower.length - 1).spec as KitchenSpec;
  expect(reachOf(fewer, "width", limits).min).toBeLessThan(narrow.spec.width);
  const wide = place<FurnitureSpec>(fewer, { type: "size", axis: "width" }, limits.max);
  expect(wide.spec.width).toBeLessThan(limits.max);
  expect(wide.reason?.fix).toContain("ikkiga boʻling");
  expect(reachOf(splitModule(wide.spec as KitchenSpec, 0).spec, "width", limits).max).toBeGreaterThan(wide.spec.width);
});

test("the least widths of cabinets are the engine's", () => {
  const pictured = picturedSample("kitchen")!.spec as KitchenSpec;
  // Sink, dishwasher, oven, hob, drawers; over the hob either a hood or open shelves.
  const at: Record<string, number> = { drawers: 4, door: 4, sink: 0, hob: 3, hood: 3 };
  const ok = (type: string, width: number) => {
    const i = at[type]!;
    const other = i === 4 ? 0 : 4;
    const fit = <M extends { type: string; width: number }>(row: M[]) =>
      row.map((module, k) => (k === i ? { ...module, width } : k === other ? { ...module, width: module.width + row[i]!.width - width } : module));
    const lower = fit(pictured.lower).map((module, k) => (type === "door" && k === i ? { ...module, type } : module));
    const upper = fit(pictured.upper).map((module, k) => (type !== "hood" && k === i ? { ...module, type: "open" } : module));
    return buildOf({ ...pictured, lower, upper } as KitchenSpec).ok;
  };
  for (const [type, least] of Object.entries(LEAST)) expect([type, ok(type, least!), ok(type, least! - 1)]).toEqual([type, true, false]);
});

test("a size past the end goes to that end, and only that end is named", () => {
  const stand = defaultSpec("tv");
  const { height } = limitsOf(stand);
  expect(height).toEqual({ min: 250, max: 700 });
  // 240 is read as 240 cm only where so high can be made.
  expect(["100", "200", "240"].map((typed) => readSize(typed, height))).toEqual([100, 200, 240]);
  expect([readSize("200 mm", height), readSize("70 mm", height)]).toEqual([200, 70]);
  const low = place<FurnitureSpec>(stand, { type: "size", axis: "height" }, 240);
  expect([low.spec.height, low.reason?.message, low.reason?.fix]).toEqual([250, "Boʻyi 250 mm dan kichik boʻlmaydi", ""]);
  const wide = place<FurnitureSpec>(defaultSpec("kitchen"), { type: "size", axis: "width" }, 4050);
  expect([wide.spec.width, wide.reason?.message]).toEqual([4000, `Eni ${formatNumber(4000)} mm dan katta boʻlmaydi`]);
});

test("numbers under the bays that would touch are left out", () => {
  const bays = (px: number) => [0, 1, 2].map((i) => ({ at: (i + 0.5) * px, px, digits: 3 }));
  expect([crowded(bays(30), false), crowded(bays(45), false), crowded(bays(38), true), crowded(bays(60), true)]).toEqual([true, false, true, false]);
});

test("a number of a height stands clear of the handle of the divider", () => {
  expect(clearOf(null, 300, 100)).toBe(300);
  expect(clearOf(300, 200, 100)).toBe(200);
  expect(clearOf(300, 310, 100)).toBe(254);
  expect(clearOf(300, 310, 250)).toBeNull();
});
