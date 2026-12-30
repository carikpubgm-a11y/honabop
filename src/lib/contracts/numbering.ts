import type { MaterialId } from "./materials";
import type { Edges, PartName, PartRole } from "./wardrobe";

/** Where one board lies in the cutting plan. */
export interface SheetPlace {
  partId: string;
  material: MaterialId;
  /** 1-based, as printed on the sheet. */
  sheet: number;
}

/**
 * One numbered row: equal parts share a number. The number is the same in 3D,
 * tables, CSV, drawings, cutting sheets and print. Numbers follow the order in
 * which the engine builds: sides, top, bottom, ... doors last.
 */
export interface NumberedPart {
  no: number;
  name: PartName;
  role: PartRole;
  /** null: bought metal, e.g. the hanging rail. */
  material: MaterialId | null;
  /** Finished size. `a` along the grain. A rail has only `a`; its `b` is 0. */
  a: number;
  b: number;
  /** Board thickness, or the diameter of a rail. */
  thickness: number;
  /** Size to saw. Equal to a and b when it is not sawn. */
  cutA: number;
  cutB: number;
  edges: Edges;
  qty: number;
  partIds: string[];
  /** Empty without a cutting plan, and for HDF, mirror, glass, worktops and metal: they are not nested. */
  sheets: SheetPlace[];
}
