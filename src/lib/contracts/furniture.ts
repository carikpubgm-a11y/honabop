import { z } from "zod";
import { mountSchema, sectionKindSchema, wardrobeSpecSchema, type WardrobeSpec } from "./wardrobe";

/**
 * Every kind of furniture. An order or draft saved by V1 has no `kind`:
 * that always means a wardrobe, see `kindOf`.
 */
export const furnitureKindSchema = z.enum(["wardrobe", "walk-in", "chest", "tv", "bookcase", "desk", "kitchen"]);
export type FurnitureKind = z.infer<typeof furnitureKindSchema>;
export const FURNITURE_KINDS = furnitureKindSchema.options;

/** The Uzbek word in the address: /katalog/shkaf, /konstruktor/shkaf. */
export const KIND_SLUGS: Record<FurnitureKind, string> = {
  wardrobe: "shkaf",
  "walk-in": "kiyim-xonasi",
  chest: "komod",
  tv: "tv-zona",
  bookcase: "kitob-javoni",
  desk: "yozuv-stoli",
  kitchen: "oshxona",
};
export const kindFromSlug = (slug: string): FurnitureKind | null =>
  FURNITURE_KINDS.find((kind) => KIND_SLUGS[kind] === slug) ?? null;

const mm = z.number().int();
const size = (min: number, max: number) => mm.min(min).max(max);

/** Outer sizes a customer may ask for. Wardrobe limits stay in `LIMITS`. */
export const KIND_LIMITS = {
  "walk-in": { width: { min: 900, max: 4000 }, height: { min: 1800, max: 2700 }, depth: { min: 350, max: 650 } },
  chest: { width: { min: 300, max: 2000 }, height: { min: 350, max: 1400 }, depth: { min: 300, max: 600 } },
  tv: { width: { min: 1000, max: 4000 }, height: { min: 250, max: 2400 }, depth: { min: 300, max: 550 } },
  bookcase: { width: { min: 300, max: 4000 }, height: { min: 700, max: 2700 }, depth: { min: 200, max: 450 } },
  desk: { width: { min: 800, max: 2400 }, height: { min: 700, max: 780 }, depth: { min: 450, max: 900 } },
  kitchen: { width: { min: 1200, max: 4000 }, height: { min: 850, max: 2700 }, depth: { min: 500, max: 650 } },
} as const satisfies Record<Exclude<FurnitureKind, "wardrobe">, Record<"width" | "height" | "depth", { min: number; max: number }>>;

const outer = (kind: keyof typeof KIND_LIMITS) => {
  const { width, height, depth } = KIND_LIMITS[kind];
  return {
    width: size(width.min, width.max),
    height: size(height.min, height.max),
    depth: size(depth.min, depth.max),
    mount: mountSchema,
  };
};

/** What the furniture stands on. "wall": hung, nothing touches the floor. */
export const baseSchema = z.enum(["plinth", "legs", "wall"]);
export type Base = z.infer<typeof baseSchema>;

/** Open hanging and shelving, no doors. Wider than one sheet: built as units side by side. */
export const walkInSpecSchema = z.object({
  kind: z.literal("walk-in"),
  ...outer("walk-in"),
  /** Left to right, same meaning as in a wardrobe. */
  sections: z.array(sectionKindSchema).min(1).max(8),
});

/** Chest of drawers and bedside cabinet. */
export const chestSpecSchema = z.object({
  kind: z.literal("chest"),
  ...outer("chest"),
  /** Left to right. */
  columns: z.array(z.enum(["drawers", "door", "open"])).min(1).max(4),
  /** Drawers in each "drawers" column. */
  rows: z.number().int().min(1).max(6),
  base: z.enum(["plinth", "legs"]),
});

export const tvSpecSchema = z.object({
  kind: z.literal("tv"),
  ...outer("tv"),
  /** Height of the low cabinet. `height` is the whole wall when `upper` is not "none", otherwise equal to it. */
  lowHeight: size(250, 700),
  /** Low cabinet, left to right. "drawer": one drawer over the whole height. */
  columns: z.array(z.enum(["drawer", "door", "open"])).min(2).max(6),
  /** Above the screen: one long shelf or closed cabinets. */
  upper: z.enum(["none", "shelf", "cabinets"]),
  base: baseSchema,
  /** Diagonal in inches, only to draw the screen and keep room for it. 0: no screen. */
  screen: z.number().int().min(0).max(98),
});

export const bookcaseSpecSchema = z.object({
  kind: z.literal("bookcase"),
  ...outer("bookcase"),
  columns: z.number().int().min(1).max(8),
  rows: z.number().int().min(2).max(8),
  /** How many of the lowest rows are behind doors. */
  closedRows: z.number().int().min(0).max(3),
  base: z.enum(["plinth", "legs"]),
});

export const deskSpecSchema = z.object({
  kind: z.literal("desk"),
  ...outer("desk"),
  left: z.enum(["panel", "drawers", "shelves"]),
  right: z.enum(["panel", "drawers", "shelves"]),
  /** Shelf unit standing on the desk. */
  hutch: z.boolean(),
});

export const kitchenLowerSchema = z.object({
  type: z.enum(["door", "drawers", "sink", "hob", "oven", "dishwasher"]),
  width: size(150, 1000),
});
export const kitchenUpperSchema = z.object({ type: z.enum(["door", "open", "hood"]), width: size(150, 1000) });

/** One straight run. Widths of `lower` (and of `upper`, if any) add up to `width`. */
export const kitchenSpecSchema = z.object({
  kind: z.literal("kitchen"),
  ...outer("kitchen"),
  /** Floor to the top of the worktop. */
  counterHeight: size(800, 950),
  lower: z.array(kitchenLowerSchema).min(1).max(10),
  /** Empty: no upper row, then `height` equals `counterHeight`. */
  upper: z.array(kitchenUpperSchema).max(10),
  upperDepth: size(280, 380),
});

export type WalkInSpec = z.infer<typeof walkInSpecSchema>;
export type ChestSpec = z.infer<typeof chestSpecSchema>;
export type TvSpec = z.infer<typeof tvSpecSchema>;
export type BookcaseSpec = z.infer<typeof bookcaseSpecSchema>;
export type DeskSpec = z.infer<typeof deskSpecSchema>;
export type KitchenSpec = z.infer<typeof kitchenSpecSchema>;

export type FurnitureSpec = WardrobeSpec | WalkInSpec | ChestSpec | TvSpec | BookcaseSpec | DeskSpec | KitchenSpec;

const newKinds = z.discriminatedUnion("kind", [
  walkInSpecSchema,
  chestSpecSchema,
  tvSpecSchema,
  bookcaseSpecSchema,
  deskSpecSchema,
  kitchenSpecSchema,
]);

/** V1 data without `kind` is read as a wardrobe and stays byte for byte the same. */
export const furnitureSpecSchema: z.ZodType<FurnitureSpec> = z.union([wardrobeSpecSchema, newKinds]);

export const kindOf = (spec: Pick<FurnitureSpec, "kind">): FurnitureKind => spec.kind ?? "wardrobe";
export const isWardrobe = (spec: FurnitureSpec): spec is WardrobeSpec => kindOf(spec) === "wardrobe";
/** The spec of one kind, for exhaustive maps and per-kind modules. */
export type SpecOf<K extends FurnitureKind> = K extends "wardrobe" ? WardrobeSpec : Extract<FurnitureSpec, { kind: K }>;
