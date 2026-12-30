import type { BuildResult, CutItem, FurnitureBuild, Issue, RoomInput, WardrobeSpec } from "./wardrobe";
import type { FurnitureKind, FurnitureSpec } from "./furniture";
import type { DrillHole, HardwareRules } from "./hardware";
import type { NumberedPart } from "./numbering";
import type { NestPiece, NestResult, Sheet } from "./nesting";
import type { MaterialId, TierSelection } from "./materials";
import type { PriceList, Quote } from "./pricing";

/** One nested stack of sheets of the same material. */
export interface MaterialCutPlan {
  material: MaterialId;
  nest: NestResult;
}

/**
 * Public surface of `src/lib/engine` (exported from its index.ts).
 * Pure functions only: same input, same output, no DOM, no Three.js, no clock.
 */
export interface Engine {
  /** Any kind. A kind that is not in `readyKinds` is refused with "kind-not-ready". */
  buildFurniture(spec: FurnitureSpec, rules?: HardwareRules): FurnitureBuild;
  /** Kinds that passed their 10 000 random orders. The rest is "tez kunda" and takes no orders. */
  readyKinds: readonly FurnitureKind[];
  /** A sensible first design of a kind, optionally at other outer sizes. */
  defaultSpec(kind: FurnitureKind, size?: { width?: number; height?: number; depth?: number }): FurnitureSpec;
  /** The one numbering of parts. With the cutting plan each row also says on which sheets it lies. */
  numberParts(build: FurnitureBuild, selection: TierSelection, plans?: MaterialCutPlan[]): NumberedPart[];
  /** Holes of one part or of all, derived from `build.hardwareItems`. */
  drillHoles(build: FurnitureBuild, partId?: string): DrillHole[];
  buildWardrobe(spec: WardrobeSpec, rules?: HardwareRules): BuildResult;
  /** Largest wardrobe that fits the measured place. Never throws; see checkFit. */
  fitToRoom(room: RoomInput): WardrobeSpec;
  /** Room-related problems: tilting up, clearance, preliminary measurement. */
  checkFit(room: RoomInput, spec: FurnitureSpec): { errors: Issue[]; warnings: Issue[] };
  /** Applies what a variant dictates (economy 3 has no doors). */
  specForSelection<S extends FurnitureSpec>(spec: S, selection: TierSelection): S;
  /**
   * What is really made for one variant. Mirror and glass doors are ordered to
   * size: cutA/cutB equal a/b and they have no edge banding. Quote, cutting
   * plan, tables and CSV all use this, never `build.cutList` directly.
   */
  materialCutList(build: FurnitureBuild, selection: TierSelection): { cutList: CutItem[]; edgeMm: BuildResult["edgeMm"] };
  /** Groups the cut list by material and nests everything sold in sheets. */
  planCutting(
    /** `spec` tells a kitchen worktop from a desk top; without it the order is a wardrobe. */
    items: { orderRef?: string; cutList: CutItem[]; selection: TierSelection; spec?: FurnitureSpec }[],
    sheet?: Sheet,
  ): MaterialCutPlan[];
  nestSheets(pieces: NestPiece[], sheet: Sheet, options?: { allowRotation?: boolean }): NestResult;
  quote(build: FurnitureBuild, priceList: PriceList, selection: TierSelection, queueDays?: number): Quote;
  /** Adds working days, Sunday is the only day off. `from` and result: YYYY-MM-DD. */
  addWorkingDays(from: string, days: number): string;
  samplePriceList(): PriceList;
}
