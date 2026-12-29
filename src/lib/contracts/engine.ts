import type { BuildResult, CutItem, Issue, RoomInput, WardrobeSpec } from "./wardrobe";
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
  buildWardrobe(spec: WardrobeSpec): BuildResult;
  /** Largest wardrobe that fits the measured place. Never throws; see checkFit. */
  fitToRoom(room: RoomInput): WardrobeSpec;
  /** Room-related problems: tilting up, clearance, preliminary measurement. */
  checkFit(room: RoomInput, spec: WardrobeSpec): { errors: Issue[]; warnings: Issue[] };
  /** Applies what a variant dictates (economy 3 has no doors). */
  specForSelection(spec: WardrobeSpec, selection: TierSelection): WardrobeSpec;
  /**
   * What is really made for one variant. Mirror and glass doors are ordered to
   * size: cutA/cutB equal a/b and they have no edge banding. Quote, cutting
   * plan, tables and CSV all use this, never `build.cutList` directly.
   */
  materialCutList(build: BuildResult, selection: TierSelection): { cutList: CutItem[]; edgeMm: BuildResult["edgeMm"] };
  /** Groups the cut list by material and nests everything sold in sheets. */
  planCutting(
    items: { orderRef?: string; cutList: CutItem[]; selection: TierSelection }[],
    sheet?: Sheet,
  ): MaterialCutPlan[];
  nestSheets(pieces: NestPiece[], sheet: Sheet, options?: { allowRotation?: boolean }): NestResult;
  quote(build: BuildResult, priceList: PriceList, selection: TierSelection, queueDays?: number): Quote;
  /** Adds working days, Sunday is the only day off. `from` and result: YYYY-MM-DD. */
  addWorkingDays(from: string, days: number): string;
  samplePriceList(): PriceList;
}
