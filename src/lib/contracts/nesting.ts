/** Sheet as bought, before trimming. */
export interface Sheet {
  length: number;
  width: number;
  /** Damaged border removed from every side. */
  trim: number;
  /** Saw blade width. */
  kerf: number;
}

export const DEFAULT_SHEET: Sheet = { length: 2750, width: 1830, trim: 10, kerf: 4 };

/** A rectangle to be sawn. `a` runs along the sheet length (along the grain). */
export interface NestPiece {
  id: string;
  /** Shown on the drawing, e.g. the Uzbek part name. */
  label: string;
  a: number;
  b: number;
  /** Order number, when several orders are cut together. */
  orderRef?: string;
}

export interface NestPlacement extends NestPiece {
  /** From the corner of the untrimmed sheet, along its length. */
  x: number;
  /** From the corner of the untrimmed sheet, along its width. */
  y: number;
  /** Size on the sheet along x and y. Differs from a/b only when rotated. */
  w: number;
  h: number;
  rotated: boolean;
}

export interface NestSheet {
  placements: NestPlacement[];
}

export interface NestResult {
  sheet: Sheet;
  sheets: NestSheet[];
  /** Pieces that do not fit on an empty sheet. Must be empty for a valid build. */
  unplaced: NestPiece[];
  /** Share of the bought sheet area that is not parts, 0..1. */
  waste: number;
}
