import { KIND_LIMITS, LIMITS, kindOf, type FurnitureBuild, type FurnitureSpec } from "@/lib/contracts";
import { insideHeight, type Target } from "./edit";

const BOARD = 16;
const LEGS = 100;
const STAND = 700;

/** One upright part of the furniture as seen from the front: a section, a column or a kitchen cabinet. */
export interface Bay {
  x: number;
  w: number;
}

export const limitsOf = (spec: FurnitureSpec) => {
  const kind = kindOf(spec);
  if (kind === "wardrobe") return LIMITS;
  const limits = KIND_LIMITS[kind];
  // A stand with nothing over the screen is as high as a stand can be.
  return spec.kind === "tv" && spec.upper === "none" ? { ...limits, height: { ...limits.height, max: STAND } } : limits;
};

export function baysOf({ spec, parts, sectionWidths }: FurnitureBuild): Bay[] {
  if (spec.kind === "kitchen") {
    let x = 0;
    return spec.lower.map(({ width }) => ({ x: (x += width) - width, w: width }));
  }
  const uprights = new Set(parts.filter((part) => part.name === "side" || part.name === "divider").map((part) => part.x));
  let x = BOARD;
  return sectionWidths.map((w) => {
    const bay = { x, w };
    // Two carcasses side by side have a side each.
    const joint = uprights.has(x + w + BOARD);
    x += w + (joint ? 2 : 1) * BOARD;
    return bay;
  });
}

/** Lower and upper end of the bays, mm from the floor. */
export function spanOf(build: FurnitureBuild): { from: number; to: number } {
  const { spec, parts } = build;
  if (spec.kind === "kitchen") return { from: LEGS, to: spec.counterHeight };
  if (spec.kind === "desk") return { from: 0, to: spec.height };
  const bottom = parts.find((part) => part.name === "bottom");
  const from = bottom ? bottom.y + bottom.h : 0;
  return { from, to: from + insideHeight(spec) };
}

/** What moves when the upright after bay `i` is dragged, if it can be moved by hand. */
export function uprightAfter(spec: FurnitureSpec, i: number): Target | null {
  if (kindOf(spec) === "wardrobe") return { type: "section", section: i };
  if (spec.kind === "kitchen") return { type: "module", row: "lower", module: i };
  return null;
}

/** Pieces of the picture that can be chosen by a tap. */
export const hasBays = (spec: FurnitureSpec) => ["wardrobe", "walk-in", "chest", "tv", "kitchen"].includes(kindOf(spec));

/** Heights inside the piece that people ask about, mm from the floor. */
export function levelsOf(spec: FurnitureSpec): number[] {
  if (spec.kind === "kitchen" && spec.upper.length > 0) return [spec.counterHeight];
  if (spec.kind === "tv" && spec.upper !== "none") return [spec.lowHeight];
  return [];
}
