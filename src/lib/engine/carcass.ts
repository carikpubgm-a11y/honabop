import { DRAWER_HANDLE_SPACE_MM, type Part, type SectionKind } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { BACK, BOARD, MIN_SECTION, PLINTH, PLINTH_SETBACK, Plan, SHELF_SETBACK, fitsRotated } from "./panels";

const SHELF_STEP = 350;
const RAIL_SIZE = 25;
const MIN_RAIL_DEPTH = 480;
/** The rail hangs this far under the board above it. */
const RAIL_DROP = 65;
const HAT_SHELF_SPACE = 300;
export const DRAWER_STEP = 200;
const DRAWER_BOX_HEIGHT = 140;
/** Slides need this much on each side of the drawer box. */
export const SLIDE_SPACE = 13;
export const MIN_DRAWER_LENGTH = 250;
/** Longest slides sold. V1 wardrobes keep what they had. */
export const MAX_DRAWER_LENGTH = 600;
/** Air behind the drawer box. */
export const DRAWER_BACK_SPACE = 24;
/** Hinge plate and arm reach this far back from the front edge of the side. Drawer liners start behind them. */
const HINGE_ZONE = 70;

/** Width of the boards that hold a worktop. */
const STRETCHER = 80;

const text = t.engine.issues;

export interface Cell {
  x: number;
  w: number;
  /** The upright boards on both sides. */
  panels: [Part, Part];
}

export interface Carcass {
  cells: Cell[];
  bottom: Part;
  top: Part | null;
  /** Instead of a top, front one first. */
  stretchers: Part[];
  /** Clear space inside. */
  floorY: number;
  ceilingY: number;
  bodyFront: number;
  unit: string | undefined;
}

/**
 * A box: sides, top, bottom, plinth, HDF back and dividers, with everything
 * that holds them together. V1 wardrobes depend on the order of the parts.
 */
export function carcass(
  plan: Plan,
  o: {
    x: number;
    width: number;
    /** Standing boards have upright grain like the fronts beside them. Only V1 wardrobes follow the longer edge, because agreed cut lists depend on it. */
    grain?: "length";
    /** Inner width of every section. */
    widths: number[];
    /** Underside of the sides and upper face of the top. */
    y: number;
    height: number;
    /** Front edge of the sides, back edge at `z` with the HDF behind it. */
    bodyFront: number;
    z?: number;
    base: "plinth" | "none";
    /**
     * "over": lies on the sides and reaches forward to `topFront`. For worktops there
     * is no top but two stretchers, "flat" or on "edge" where a sink or hob hangs through.
     */
    top?: "between" | "over" | "flat" | "edge";
    topFront?: number;
    /** false: no back, e.g. behind a sink. */
    back?: boolean;
    unit?: string;
  },
): Carcass {
  const { x, width, widths, y, height, bodyFront, base, unit } = o;
  const top = o.top ?? "between";
  const z = o.z ?? 0;
  const zBack = z + BACK;
  const end = y + height;
  const depth = bodyFront - zBack;
  const between = width - 2 * BOARD;
  const bottomY = base === "plinth" ? y + PLINTH : y;
  const sideHeight = top === "over" ? height - BOARD : height;
  const ceilingY = end - (top === "edge" ? STRETCHER : BOARD);
  const floorY = bottomY + BOARD;
  const own = { unit };

  const upright: Partial<Part> = o.grain === "length" ? own : { ...own, grain: "y" };
  const left = plan.add("side", "body", [x, y, zBack], [BOARD, sideHeight, depth], upright);
  const right = plan.add("side", "body", [x + width - BOARD, y, zBack], [BOARD, sideHeight, depth], upright);
  const lid =
    top === "flat" || top === "edge"
      ? null
      : top === "over"
        ? plan.add("top", "body", [x, ceilingY, z], [width, BOARD, o.topFront! - z], own)
        : plan.add("top", "body", [x + BOARD, ceilingY, zBack], [between, BOARD, depth], own);
  const bottom = plan.add("bottom", "body", [x + BOARD, bottomY, zBack], [between, BOARD, depth], own);
  const sides = [left, right];
  for (const side of sides) {
    if (lid && top === "over") plan.fix({ kind: "joint", face: lid, edge: side, hidden: true, cam: side === left ? 1 : -1 });
    else if (lid) plan.fix({ kind: "joint", face: side, edge: lid });
    plan.fix({ kind: "joint", face: side, edge: bottom });
  }
  const stretchers = lid
    ? []
    : [bodyFront - (top === "flat" ? STRETCHER : BOARD), zBack].map((at) =>
        plan.add("stretcher", "body", [x + BOARD, ceilingY, at], top === "flat" ? [between, BOARD, STRETCHER] : [between, STRETCHER, BOARD], own),
      );
  for (const edge of stretchers) for (const face of sides) plan.fix({ kind: "joint", face, edge });
  if (base === "plinth") {
    const plinth = plan.add("plinth", "body", [x + BOARD, y, bodyFront - PLINTH_SETBACK], [between, PLINTH, BOARD], own);
    for (const side of sides) plan.fix({ kind: "joint", face: side, edge: plinth });
    plan.fix({ kind: "joint", face: bottom, edge: plinth });
  }

  const starts: number[] = [];
  let cursor = x + BOARD;
  for (const w of widths) {
    starts.push(cursor);
    cursor += w + BOARD;
  }
  // A back panel wider than a sheet is joined behind the middle of a divider.
  const backs: Part[] = [];
  if (o.back !== false) {
    const backHeight = (top === "over" ? ceilingY : end) - bottomY;
    const joints = [...starts.slice(1).map((s) => s - BOARD / 2), x + width];
    let backX = x;
    joints.forEach((joint, i) => {
      const next = joints[i + 1];
      if (next !== undefined && fitsRotated(next - backX, backHeight)) return;
      backs.push(plan.add("back", "back", [backX, bottomY, z], [joint - backX, backHeight, BACK], own));
      backX = joint;
    });
  }

  const dividers = starts
    .slice(1)
    .map((s) => plan.add("divider", "body", [s - BOARD, floorY, zBack], [BOARD, ceilingY - floorY, depth], upright));
  for (const divider of dividers) {
    plan.fix({ kind: "joint", face: bottom, edge: divider });
    if (lid) plan.fix({ kind: "joint", face: lid, edge: divider, hidden: top === "over" });
  }
  // A nail is longer than a stretcher on edge is thick.
  const frame = [...sides, ...(lid && top === "between" ? [lid] : []), ...(top === "flat" ? stretchers : []), bottom, ...dividers];
  for (const board of backs) plan.fix({ kind: "back", board, onto: frame });

  const uprights = [left, ...dividers, right];
  return {
    cells: widths.map((w, i) => ({ x: starts[i]!, w, panels: [uprights[i]!, uprights[i + 1]!] })),
    bottom,
    top: lid,
    stretchers,
    floorY,
    ceilingY,
    bodyFront,
    unit,
  };
}

/** Free shelves on pins, evenly spread between two heights. */
export function evenShelves(from: number, to: number, count: number): number[] {
  const free = to - from - count * BOARD;
  return Array.from({ length: count }, (_, i) => from + Math.floor(((i + 1) * free) / (count + 1)) + i * BOARD);
}

export function addShelf(plan: Plan, cell: Cell, y: number, z: number, depth: number, extra: Partial<Part>): Part {
  const shelf = plan.add("shelf", "body", [cell.x, y, z], [cell.w, BOARD, depth], extra);
  plan.fix({ kind: "pins", shelf, panels: cell.panels });
  return shelf;
}

/** One drawer: front and box on slides. The box stands right behind the front. */
export function addDrawer(
  plan: Plan,
  o: {
    /** What the slides are screwed to. */
    panels: [Part, Part];
    front: { x: number; y: number; w: number; h: number };
    /** Back face of the front. */
    frontZ: number;
    boxY: number;
    boxHeight: number;
    boxLength: number;
    extra: Partial<Part>;
  },
) {
  const { panels, front, frontZ, boxY, boxHeight, boxLength, extra } = o;
  const openingX = panels[0].x + BOARD;
  const boxX = openingX + SLIDE_SPACE;
  const boxWidth = panels[1].x - openingX - 2 * SLIDE_SPACE;
  const boxZ = frontZ - boxLength;
  const cross = boxWidth - 2 * BOARD;
  const face = plan.add("drawer-front", "front", [front.x, front.y, frontZ], [front.w, front.h, BOARD], extra);
  const left = plan.add("drawer-side", "body", [boxX, boxY, boxZ], [BOARD, boxHeight, boxLength], extra);
  const right = plan.add("drawer-side", "body", [boxX + boxWidth - BOARD, boxY, boxZ], [BOARD, boxHeight, boxLength], extra);
  const inner = plan.add("drawer-inner-front", "body", [boxX + BOARD, boxY, frontZ - BOARD], [cross, boxHeight, BOARD], extra);
  const back = plan.add("drawer-back", "body", [boxX + BOARD, boxY, boxZ], [cross, boxHeight, BOARD], extra);
  const bottom = plan.add("drawer-bottom", "back", [boxX, boxY - BACK, boxZ], [boxWidth, BACK, boxLength], extra);
  for (const side of [left, right]) for (const edge of [inner, back]) plan.fix({ kind: "joint", face: side, edge });
  plan.fix(
    { kind: "back", board: bottom, onto: [left, right, inner, back] },
    { kind: "slides", panels, sides: [left, right] },
    { kind: "handle", front: face, inner },
    { kind: "screws", from: inner, into: face },
  );
}

/** Drawer box length for the space from the back to the drawer front, in the 50 mm steps slides are sold in. */
export const boxLengthFor = (frontZ: number, z = BACK) => Math.floor((frontZ - z - DRAWER_BACK_SPACE) / 50) * 50;

/** As many drawers as fit under at least 200 mm of free space. */
export const maxDrawers = (innerHeight: number) => Math.max(1, Math.floor((innerHeight - 200) / DRAWER_STEP));

/** Section of a wardrobe or a walk-in: shelves, a hanging rail or drawers. */
export function fillSection(
  plan: Plan,
  body: Carcass,
  cell: Cell,
  kind: SectionKind,
  section: number,
  o: {
    /** Outer depth. */
    depth: number;
    doors: boolean;
    /** Heights above the floor of the section. null: evenly spread. */
    shelves?: number[] | null | undefined;
    drawers?: number | null | undefined;
    /** Said when a section is too narrow for drawers: which outer width or how many sections would do. */
    tooNarrow: (needed: number) => string;
  },
) {
  const { floorY, ceilingY, bodyFront } = body;
  const { x, w } = cell;
  const { depth, doors } = o;
  const extra = { section, unit: body.unit };
  const innerHeight = ceilingY - floorY;
  const bodyDepth = bodyFront - BACK;
  const shelfDepth = bodyDepth - SHELF_SETBACK;
  const shelf = (y: number) => addShelf(plan, cell, y, BACK, shelfDepth, extra);
  const stepped = (from: number, to: number) => evenShelves(from, to, Math.max(1, Math.round((to - from) / SHELF_STEP) - 1));
  const own = o.shelves?.map((height) => floorY + height);

  if (kind === "shelves") (own ?? stepped(floorY, ceilingY)).forEach(shelf);

  if (kind === "rail") {
    const heights = own ?? (innerHeight > 1500 ? [ceilingY - HAT_SHELF_SPACE - BOARD] : []);
    const boards = heights.map(shelf);
    // Clothes hang in the tallest gap.
    const floors = [floorY, ...heights.map((y) => y + BOARD)];
    const tops = [...heights, ceilingY];
    const gap = tops.reduce((best, top, i) => (top - floors[i]! > tops[best]! - floors[best]! ? i : best), 0);
    const rail = plan.add(
      "rail",
      "metal",
      [x, tops[gap]! - RAIL_DROP, BACK + Math.floor(bodyDepth / 2) - 12],
      [w, RAIL_SIZE, RAIL_SIZE],
      extra,
    );
    plan.fix({ kind: "rail", rail, panels: cell.panels, above: boards[gap] ?? body.top! });
    if (bodyDepth < MIN_RAIL_DEPTH) {
      plan.warnings.push({
        code: "rail-depth",
        field: "depth",
        section,
        message: text.railDepth.message(section + 1),
        fix: text.railDepth.fix(formatMm(depth + MIN_RAIL_DEPTH - bodyDepth)),
      });
    }
  }

  if (kind === "drawers") {
    const drawers = o.drawers ?? Math.min(4, maxDrawers(innerHeight));
    const cover = floorY + drawers * DRAWER_STEP + 2;
    // Behind hinged doors the drawers run between two liners, clear of the hinges.
    const liner = doors ? BOARD : 0;
    const openingX = x + liner;
    const opening = w - 2 * liner;
    const frontZ = (doors ? depth - BOARD - DRAWER_HANDLE_SPACE_MM : BACK + shelfDepth) - BOARD;
    const boxLength = boxLengthFor(frontZ);
    if (opening < MIN_SECTION) {
      const needed = MIN_SECTION + 2 * liner;
      if (!plan.errors.some((e) => e.code === "section-too-narrow"))
        plan.errors.push({
          code: "section-too-narrow",
          field: "sections",
          section,
          message: text.drawerTooNarrow.message(section + 1, formatMm(w), formatMm(needed)),
          fix: o.tooNarrow(needed),
        });
      return;
    }
    if (boxLength < MIN_DRAWER_LENGTH) {
      if (!plan.errors.some((e) => e.code === "drawer-depth"))
        plan.errors.push({
          code: "drawer-depth",
          field: "depth",
          section,
          message: text.drawerDepth.message,
          fix: text.drawerDepth.fix(formatMm(depth + BACK + DRAWER_BACK_SPACE + MIN_DRAWER_LENGTH - frontZ)),
        });
      return;
    }
    let panels = cell.panels;
    if (doors) {
      const size: [number, number, number] = [BOARD, cover - floorY, bodyFront - HINGE_ZONE - BACK];
      panels = [
        plan.add("drawer-liner", "body", [x, floorY, BACK], size, extra),
        plan.add("drawer-liner", "body", [x + w - BOARD, floorY, BACK], size, extra),
      ];
    }
    for (let drawer = 0; drawer < drawers; drawer++) {
      const y = floorY + drawer * DRAWER_STEP + 2;
      addDrawer(plan, {
        panels,
        front: { x: openingX + 2, y, w: opening - 4, h: DRAWER_STEP - 4 },
        frontZ,
        boxY: y + 20,
        boxHeight: DRAWER_BOX_HEIGHT,
        boxLength,
        extra: { ...extra, drawer },
      });
    }
    if (doors) {
      // The liners stand between the bottom and this shelf and are screwed to both.
      const lid = plan.add("shelf", "body", [x, cover, BACK], [w, BOARD, shelfDepth], extra);
      for (const panel of panels) plan.fix({ kind: "joint", face: body.bottom, edge: panel }, { kind: "joint", face: lid, edge: panel });
    } else shelf(cover);
    const rest = ceilingY - cover - BOARD;
    (own ?? (rest > 500 ? stepped(cover + BOARD, ceilingY) : [])).forEach(shelf);
  }
}

/** Height of the drawer cover above the floor of the section. */
export const coverHeight = (drawers: number) => drawers * DRAWER_STEP + 2;
export { RAIL_DROP };
