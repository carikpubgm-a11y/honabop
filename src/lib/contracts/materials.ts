import { z } from "zod";

export const materialIdSchema = z.enum([
  "ldsp-white",
  "ldsp-oak",
  "mdf-film-matte",
  "mdf-film-oak",
  "mirror",
  "mdf-painted",
  "veneer-oak",
  "glass-alu",
  "hdf",
  "worktop-oak",
  "worktop-stone",
]);
export type MaterialId = z.infer<typeof materialIdSchema>;

export interface Material {
  id: MaterialId;
  /** "sheet": sawn from sheets and nested. "area": ordered to size, priced per m2. */
  unit: "sheet" | "area";
  /** With grain a part must never be rotated on the sheet. */
  grain: boolean;
  color: string;
  /** Second tone: grain lines, frame of a glass door. */
  accent: string;
  /** How the 3D viewer should draw it. */
  look: "matte" | "wood" | "mirror" | "glass" | "satin";
}

export const MATERIALS: Record<MaterialId, Material> = {
  "ldsp-white": { id: "ldsp-white", unit: "sheet", grain: false, color: "#F1EFEA", accent: "#DAD6CD", look: "matte" },
  "ldsp-oak": { id: "ldsp-oak", unit: "sheet", grain: true, color: "#C79A63", accent: "#A87B47", look: "wood" },
  "mdf-film-matte": { id: "mdf-film-matte", unit: "sheet", grain: false, color: "#8E9A8B", accent: "#7C887A", look: "satin" },
  "mdf-film-oak": { id: "mdf-film-oak", unit: "sheet", grain: true, color: "#B98A55", accent: "#94683A", look: "wood" },
  mirror: { id: "mirror", unit: "area", grain: false, color: "#D5DCDD", accent: "#9AA3A6", look: "mirror" },
  "mdf-painted": { id: "mdf-painted", unit: "sheet", grain: false, color: "#3E4A52", accent: "#323C43", look: "matte" },
  "veneer-oak": { id: "veneer-oak", unit: "sheet", grain: true, color: "#A9743F", accent: "#7E5228", look: "wood" },
  "glass-alu": { id: "glass-alu", unit: "area", grain: false, color: "#A9B9BC", accent: "#6F7679", look: "glass" },
  hdf: { id: "hdf", unit: "area", grain: false, color: "#E4DFD5", accent: "#CFC8BA", look: "matte" },
  // Desk tops and kitchen worktops, bought in lengths and cut to size.
  "worktop-oak": { id: "worktop-oak", unit: "area", grain: true, color: "#B07F48", accent: "#855A2E", look: "wood" },
  "worktop-stone": { id: "worktop-stone", unit: "area", grain: false, color: "#D9D6CF", accent: "#A9A59C", look: "satin" },
};

export const tierSchema = z.enum(["economy", "medium", "premium"]);
export type Tier = z.infer<typeof tierSchema>;
export const TIERS = tierSchema.options;

export const variantSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type VariantIndex = z.infer<typeof variantSchema>;

export const tierSelectionSchema = z.object({ tier: tierSchema, variant: variantSchema });
export type TierSelection = z.infer<typeof tierSelectionSchema>;

export interface VariantMaterials {
  body: MaterialId;
  /** Drawer fronts, and doors unless `door` says otherwise. */
  front: MaterialId;
  /** null: no doors at all. */
  door: MaterialId | null;
  /** Kitchens only. A desk top is made of the front material. */
  worktop: MaterialId;
}


/** Sizes and sections are the same in all nine variants, only these differ. */
export const VARIANTS: Record<Tier, Record<VariantIndex, VariantMaterials>> = {
  economy: {
    1: { body: "ldsp-white", front: "ldsp-white", door: "ldsp-white", worktop: "worktop-oak" },
    2: { body: "ldsp-white", front: "ldsp-oak", door: "ldsp-oak", worktop: "worktop-oak" },
    3: { body: "ldsp-oak", front: "ldsp-oak", door: null, worktop: "worktop-oak" },
  },
  medium: {
    1: { body: "ldsp-white", front: "mdf-film-matte", door: "mdf-film-matte", worktop: "worktop-oak" },
    2: { body: "ldsp-white", front: "mdf-film-oak", door: "mdf-film-oak", worktop: "worktop-oak" },
    3: { body: "ldsp-white", front: "mdf-film-matte", door: "mirror", worktop: "worktop-oak" },
  },
  premium: {
    1: { body: "ldsp-white", front: "mdf-painted", door: "mdf-painted", worktop: "worktop-stone" },
    2: { body: "ldsp-oak", front: "veneer-oak", door: "veneer-oak", worktop: "worktop-stone" },
    3: { body: "ldsp-oak", front: "mdf-painted", door: "glass-alu", worktop: "worktop-stone" },
  },
};
