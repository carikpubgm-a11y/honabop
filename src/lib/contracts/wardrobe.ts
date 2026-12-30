import type { FurnitureSpec } from "./furniture";
import type { HardwareItem } from "./hardware";
import { z } from "zod";

/** Every length in the project is an integer number of millimetres. */
export const LIMITS = {
  width: { min: 400, max: 2740 },
  height: { min: 600, max: 2700 },
  depth: { min: 300, max: 800 },
  sections: { min: 1, max: 6 },
} as const;

/**
 * Wall to wall the wardrobe is made this much narrower than the smallest
 * reading, both sides together: at the exact width it cannot be pushed in.
 */
export const WALL_FIT_GAP_MM = 10;

/** Space between a closed door and the drawer front behind it, for the handle. */
export const DRAWER_HANDLE_SPACE_MM = 40;

/** Widest inner section. Wider ones need a divider: doors sag, rails bend. */
export const MAX_SECTION_MM = 1200;

/** Clearance kept free on each side of a freestanding wardrobe. */
export const SIDE_CLEARANCE_MM = 20;

const mm = z.number().int();

export const sectionKindSchema = z.enum(["shelves", "rail", "drawers"]);
export type SectionKind = z.infer<typeof sectionKindSchema>;

/**
 * "freestanding": 20 mm clearance per side, must be able to be tilted up.
 * "wall-to-wall": result is preliminary until the maker measures on site.
 */
export const mountSchema = z.enum(["freestanding", "wall-to-wall"]);
export type Mount = z.infer<typeof mountSchema>;

/**
 * What the customer moved by hand. Absent: the engine spaces everything evenly,
 * so V1 orders stay exactly as they were. The engine refuses values that do not
 * add up or leave no room; it never silently "fixes" them.
 */
export const interiorSchema = z.object({
  /** Inner width of each section, left to right. Adds up to the whole inner width. */
  widths: z.array(mm.min(1).max(4000)).max(10).optional(),
  /**
   * Per section, height of the underside of each free shelf above the floor of
   * the section, ascending. null: evenly spaced.
   */
  shelves: z.array(z.array(mm.min(1).max(2700)).max(12).nullable()).max(10).optional(),
  /** Per section, number of drawers. null: as many as the engine finds sensible. */
  drawers: z.array(z.number().int().min(1).max(8).nullable()).max(10).optional(),
});
export type Interior = z.infer<typeof interiorSchema>;

export const wardrobeSpecSchema = z.object({
  /** Absent in V1 data. */
  kind: z.literal("wardrobe").optional(),
  width: mm.min(LIMITS.width.min).max(LIMITS.width.max),
  height: mm.min(LIMITS.height.min).max(LIMITS.height.max),
  depth: mm.min(LIMITS.depth.min).max(LIMITS.depth.max),
  /** Left to right. */
  sections: z.array(sectionKindSchema).min(LIMITS.sections.min).max(LIMITS.sections.max),
  doors: z.boolean(),
  mount: mountSchema,
  interior: interiorSchema.optional(),
});
export type WardrobeSpec = z.infer<typeof wardrobeSpecSchema>;

const measured = mm.min(100).max(10_000);

/** What the customer measures. The smallest of three readings is always used. */
export const roomInputSchema = z.object({
  widths: z.tuple([measured, measured, measured]),
  /** Height of the place reserved for the wardrobe, floor to top, at three points. */
  heights: z.tuple([measured, measured, measured]),
  depth: measured,
  /** Floor to ceiling. Needed to check that the wardrobe can be tilted up. */
  ceiling: measured,
  mount: mountSchema,
  /** What the wardrobe should have inside. Other kinds of furniture leave the V1 defaults here. */
  sections: z.array(sectionKindSchema).min(LIMITS.sections.min).max(LIMITS.sections.max),
  doors: z.boolean(),
});
export type RoomInput = z.infer<typeof roomInputSchema>;

/**
 * A reason and a fix, both in plain Uzbek and ready to be shown as is.
 * `code` is stable, tests and UI logic rely on it.
 */
export type IssueCode =
  /** This kind of furniture is not finished, it cannot be ordered yet. */
  | "kind-not-ready"
  /** Hand-placed widths, shelves or drawers do not fit or do not add up. */
  | "interior"
  /** Modules of a kitchen or columns do not add up to the outer width. */
  | "modules-width"
  /** A module combination that cannot work, e.g. two hobs or a sink over drawers. */
  | "module-conflict"
  | "width-range"
  | "height-range"
  | "depth-range"
  | "sections-range"
  | "not-integer"
  | "section-too-narrow"
  /** Inner width over MAX_SECTION_MM: doors and the hanging rail would not hold. */
  | "section-too-wide"
  | "drawer-depth"
  | "part-too-big"
  | "cannot-tilt"
  | "exceeds-room"
  | "rail-depth"
  | "shelf-span"
  | "preliminary";

export interface Issue {
  code: IssueCode;
  field?: "width" | "height" | "depth" | "sections" | "ceiling" | "doors" | "interior" | "modules";
  /** Section index, 0-based, if the issue belongs to one. */
  section?: number;
  message: string;
  fix?: string;
}

/** Which material a part is cut from. "metal" parts are bought, not cut. */
export type PartRole = "body" | "front" | "door" | "back" | "metal" | "worktop";

export type PartName =
  | "side"
  | "top"
  | "bottom"
  | "plinth"
  | "back"
  | "divider"
  | "shelf"
  | "rail"
  /** Second side panel behind hinged doors: carries the slides clear of the hinges. */
  | "drawer-liner"
  | "drawer-front"
  | "drawer-side"
  | "drawer-inner-front"
  | "drawer-back"
  | "drawer-bottom"
  | "door"
  /** Board on edge that keeps a unit square: under a worktop, behind a drawer. */
  | "stretcher"
  /** Narrow strip closing a gap, to the wall or over a door. */
  | "filler"
  /** Desk top or kitchen worktop. */
  | "worktop"
  /** Panel behind the knees of a desk. */
  | "modesty"
  /** Wall panel between the worktop and the upper cabinets. */
  | "backsplash";

/**
 * A placed part. x: left to right, y: bottom to top, z: back to front.
 * (x, y, z) is the minimum corner. All numbers are integers in mm.
 */
export interface Part {
  id: string;
  name: PartName;
  role: PartRole;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  /** Section, column or module index, 0-based. */
  section?: number;
  /**
   * Carcass this part belongs to when the furniture is made of several, e.g.
   * "lower-2" in a kitchen. A unit is assembled on its own, then joined.
   */
  unit?: string;
  /** Drawer index inside the section, from the bottom, 0-based. */
  drawer?: number;
  /** Doors only: which side the hinges are on. */
  hinge?: "left" | "right";
  /**
   * Axis along which the wood grain runs: the long side for body parts,
   * vertical (y) for doors and drawer fronts.
   */
  grain: "x" | "y" | "z";
}

/** Edge banding, thickness in mm per side. 0 = bare edge. */
export interface Edges {
  /** The two sides of length `a`. */
  a1: number;
  a2: number;
  /** The two sides of length `b`. */
  b1: number;
  b2: number;
}

/** One row of the cut list. `a` runs along the grain. */
export interface CutItem {
  name: PartName;
  role: Exclude<PartRole, "metal">;
  /** Finished size, banding included. */
  a: number;
  b: number;
  /** Size to saw: finished size minus banding of 1 mm and thicker. */
  cutA: number;
  cutB: number;
  edges: Edges;
  qty: number;
  partIds: string[];
}

export interface HardwareCount {
  hinges: number;
  /** Pairs of drawer slides. */
  slides: number;
  handles: number;
  rails: number;
}

/** `BuildResult` alone is a wardrobe, as in V1. Code for every kind takes a `FurnitureBuild`. */
export type FurnitureBuild = BuildResult<FurnitureSpec>;

export interface BuildResult<S extends FurnitureSpec = WardrobeSpec> {
  spec: S;
  ok: boolean;
  /** Empty when `ok` is false. */
  parts: Part[];
  cutList: CutItem[];
  hardware: HardwareCount;
  /** Every single fastener and fitting with its place. Counts above are derived from it. */
  hardwareItems: HardwareItem[];
  /** Edge banding length in mm, by role of the part it is glued to. */
  edgeMm: { body: number; front: number };
  /** Inner width of each section. */
  sectionWidths: number[];
  errors: Issue[];
  warnings: Issue[];
}
