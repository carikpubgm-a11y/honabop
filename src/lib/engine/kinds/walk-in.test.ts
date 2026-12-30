import { expect, it } from "vitest";
import type { WalkInSpec } from "@/lib/contracts";
import { buildWardrobe } from "./wardrobe";
import { buildWalkIn } from "./walk-in";
import { kindSuite } from "./suite";

kindSuite("walk-in", { accepted: 5000 });

const base: WalkInSpec = {
  kind: "walk-in", width: 2400, height: 2400, depth: 500, sections: ["rail", "drawers", "shelves"], mount: "wall-to-wall",
};

it("one sheet wide it is a wardrobe without doors", () => {
  const { kind: _, ...rest } = base;
  expect(buildWalkIn(base).parts).toEqual(buildWardrobe({ ...rest, doors: false }).parts);
});

it("wider than a sheet it is two units of equal sections", () => {
  const { parts, sectionWidths } = buildWalkIn({ ...base, width: 3600, sections: ["rail", "drawers", "shelves", "rail"] });
  expect(new Set(parts.map((p) => p.unit)).size).toBe(2);
  expect(Math.max(...sectionWidths) - Math.min(...sectionWidths)).toBeLessThanOrEqual(1);
});
