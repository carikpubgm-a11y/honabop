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

export const wardrobeSpecSchema = z.object({
  width: mm.min(LIMITS.width.min).max(LIMITS.width.max),
  height: mm.min(LIMITS.height.min).max(LIMITS.height.max),
  depth: mm.min(LIMITS.depth.min).max(LIMITS.depth.max),
  /** Left to right. */
  sections: z.array(sectionKindSchema).min(LIMITS.sections.min).max(LIMITS.sections.max),
  doors: z.boolean(),
  mount: mountSchema,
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
  sections: z.array(sectionKindSchema).min(LIMITS.sections.min).max(LIMITS.sections.max),
  doors: z.boolean(),
});
export type RoomInput = z.infer<typeof roomInputSchema>;

/**
 * A reason and a fix, both in plain Uzbek and ready to be shown as is.
 * `code` is stable, tests and UI logic rely on it.
 */
export type IssueCode =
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
  field?: "width" | "height" | "depth" | "sections" | "ceiling" | "doors";
  /** Section index, 0-based, if the issue belongs to one. */
  section?: number;
  message: string;
  fix?: string;
}

/** Which material a part is cut from. "metal" parts are bought, not cut. */
export type PartRole = "body" | "front" | "door" | "back" | "metal";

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
  | "door";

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
  /** Section index, 0-based. */
  section?: number;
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

export interface BuildResult {
  spec: WardrobeSpec;
  ok: boolean;
  /** Empty when `ok` is false. */
  parts: Part[];
  cutList: CutItem[];
  hardware: HardwareCount;
  /** Edge banding length in mm, by role of the part it is glued to. */
  edgeMm: { body: number; front: number };
  /** Inner width of each section. */
  sectionWidths: number[];
  errors: Issue[];
  warnings: Issue[];
}
