import type { NumberedPart } from "./numbering";
import type { ExplodePlan } from "./explode";
import type { MaterialCutPlan } from "./engine";
import type { TierSelection } from "./materials";
import type { FurnitureBuild } from "./wardrobe";

/**
 * Drawings are pure functions from engine data to SVG, in `@/lib/drawing`.
 * Nothing on them is typed by hand: every line comes from a part or a hole.
 */
export interface DrawingLabel {
  text: string;
  /** Part number this label belongs to, for numbered bubbles. */
  no?: number;
  /** The part under the bubble or at the end of its leader line. */
  partId?: string;
  /** Centre and size in the units of the viewBox. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** End of the leader line, on a visible spot of `partId`. Absent: the bubble itself lies on it. */
  target?: { x: number; y: number };
}

export interface Drawing {
  /** A complete <svg> with viewBox, no script, no outside links. */
  svg: string;
  width: number;
  height: number;
  /** viewBox units per real millimetre. The same along both axes. */
  scale: number;
  /** All text, so tests can check that nothing overlaps and nothing is too small. */
  labels: DrawingLabel[];
  /** Smallest letter height in the units of the viewBox. */
  minText: number;
}

export interface DrawingInput {
  build: FurnitureBuild;
  selection: TierSelection;
  parts: NumberedPart[];
}

/** On A4 letters are at least 2.5 mm high and every drawing states its scale. */
export interface Drawings {
  front(input: DrawingInput, options?: { doors?: boolean }): Drawing;
  /** Cut through the middle of one section, seen from the side. */
  side(input: DrawingInput, options?: { section?: number }): Drawing;
  exploded(input: DrawingInput & { plan: ExplodePlan }, options?: { t?: number; highlight?: number }): Drawing;
  /** One kind of board with its holes and banded edges. */
  part(input: DrawingInput, no: number): Drawing;
  sheet(input: DrawingInput & { plan: MaterialCutPlan }, sheet: number): Drawing;
}
