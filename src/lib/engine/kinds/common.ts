import type { z } from "zod";
import { KIND_LIMITS, MAX_SECTION_MM, type FurnitureKind, type Issue, type Part } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { DRAWER_BACK_SPACE, MAX_DRAWER_LENGTH, MIN_DRAWER_LENGTH, addDrawer, boxLengthFor, type Carcass, type Cell } from "../carcass";
import { BACK, BOARD, DOOR_GAP, LONGEST_BOARD, MAX_DOOR_WIDTH, MAX_SHELF_SPAN, MIN_SECTION, Plan, split } from "../panels";

const text = t.engine.issues;
export const LEG_HEIGHT = 100;
/** Middle of the front legs behind the front edge of the body. */
export const LEG_SETBACK = 50;
/** Lowest drawer box worth making: a 45 mm slide has to fit on it. */
const MIN_BOX = 60;
const MAX_BOX = 200;
/** Air under and over a drawer box. */
const BOX_UNDER = 15;
const BOX_OVER = 20;

/** Outer sizes and the shape of the order. Empty: fine. */
export function schemaIssues(kind: Exclude<FurnitureKind, "wardrobe">, schema: z.ZodType, spec: unknown): Issue[] {
  const parsed = schema.safeParse(spec);
  if (parsed.success) return [];
  const issues = new Map<string, Issue>();
  for (const { path, code } of parsed.error.issues) {
    const field = path[0];
    if (field === "width" || field === "height" || field === "depth") {
      if (issues.has(field)) continue;
      const name = t.engine.sizeNames[field];
      const { min, max } = KIND_LIMITS[kind][field];
      issues.set(
        field,
        code === "too_small" || code === "too_big"
          ? { code: `${field}-range`, field, message: text.range.message(name, formatMm(min), formatMm(max)), fix: text.range.fix(formatMm(min), formatMm(max)) }
          : { code: "not-integer", field, message: text.notInteger.message(name), fix: text.notInteger.fix },
      );
    } else issues.set("rest", { code: "module-conflict", field: "modules", ...text.invalidModules });
  }
  return [...issues.values()];
}

export const conflict = (reason: { message: string; fix: string }, section?: number): Issue => ({
  code: "module-conflict",
  field: "modules",
  ...(section !== undefined && { section }),
  ...reason,
});

export interface UnitPlan {
  x: number;
  width: number;
  widths: number[];
  /** Number of the first column in the whole furniture. */
  first: number;
  /** undefined: everything is one carcass. */
  unit: string | undefined;
}

/**
 * Equal columns over the whole width, in as few carcasses as sheets allow.
 * Wider than one sheet is built as units standing side by side.
 */
export function unitsOf(width: number, columns: number, prefix = "unit"): { units: UnitPlan[] } | { issue: Issue } {
  for (let count = 1; count <= columns; count++) {
    const inner = width - BOARD * (columns + count);
    const widths = split(Math.max(0, inner), columns);
    let [x, first] = [0, 0];
    const units = split(columns, count).map((n, i): UnitPlan => {
      const own = widths.slice(first, first + n);
      const unit = { x, first, widths: own, width: own.reduce((s, w) => s + w, 0) + BOARD * (n + 1), unit: count > 1 ? `${prefix}-${i + 1}` : undefined };
      x += unit.width;
      first += n;
      return unit;
    });
    if (units.some((u) => u.width > LONGEST_BOARD)) continue;
    if (inner < columns * MIN_SECTION) {
      const most = Math.max(1, Math.floor((width - BOARD * count) / (MIN_SECTION + BOARD)));
      return {
        issue: {
          code: "section-too-narrow",
          field: "sections",
          message: text.sectionTooNarrow.message(formatMm(Math.max(0, Math.floor(inner / columns))), formatMm(MIN_SECTION)),
          fix: text.sectionTooNarrow.fix(most, formatMm(columns * MIN_SECTION + BOARD * (columns + count))),
        },
      };
    }
    if (widths[0]! > MAX_SECTION_MM) break;
    return { units };
  }
  const least = Math.ceil((width - 2 * BOARD) / (MAX_SECTION_MM + BOARD));
  return {
    issue: {
      code: "section-too-wide",
      field: "sections",
      message: text.columnTooWide.message(formatMm(MAX_SECTION_MM)),
      fix: text.columnTooWide.fix(Math.max(least, columns + 1)),
    },
  };
}

/** Units standing next to each other are bolted together. */
export function boltUnits(plan: Plan, bodies: Carcass[]) {
  bodies.slice(1).forEach((body, i) => {
    plan.fix({ kind: "bolts", panels: [bodies[i]!.cells.at(-1)!.panels[1], body.cells[0]!.panels[0]] });
  });
}

export interface Zone {
  x: number;
  w: number;
}

/** What the front of every column covers: from the middle of one upright to the middle of the next. */
export function frontZones({ x, width, widths }: Pick<UnitPlan, "x" | "width" | "widths">, total: number): Zone[] {
  let cursor = x + BOARD;
  // Between two units the gap is the same 3 mm as between two fronts.
  let start = x === 0 ? DOOR_GAP : x + 1;
  return widths.map((inside, i) => {
    cursor += inside + BOARD;
    const end = i < widths.length - 1 ? cursor - BOARD / 2 - 2 : x + width === total ? total - DOOR_GAP : x + width - 2;
    const zone = { x: start, w: end - start };
    start = end + DOOR_GAP;
    return zone;
  });
}

/** One door, or two when the column is wide, with hinges and handles. */
export function addDoors(
  plan: Plan,
  cell: Cell,
  zone: Zone,
  o: { y: number; h: number; z: number; /** Side of the hinges of a single door. */ single: "left" | "right"; handleY?: number; extra: Partial<Part> },
): Part[] {
  const pair = zone.w > MAX_DOOR_WIDTH;
  const sizes = pair ? split(zone.w - DOOR_GAP, 2) : [zone.w];
  let x = zone.x;
  return sizes.map((w, i) => {
    const hinge = pair ? (i === 0 ? "left" : "right") : o.single;
    const door = plan.add("door", "door", [x, o.y, o.z], [w, o.h, BOARD], { ...o.extra, hinge });
    x += w + DOOR_GAP;
    plan.fix(
      { kind: "hinges", door, panel: cell.panels[hinge === "left" ? 0 : 1] },
      { kind: "handle", front: door, ...(o.handleY !== undefined && { y: o.handleY }) },
    );
    return door;
  });
}

/** Handles of low cabinets are near the top of the door, of hung ones near the bottom. */
export const HANDLE_INSET = 100;

/** Drawers over the whole height of a column, fronts lying on the body. */
export function addDrawerStack(
  plan: Plan,
  body: Carcass,
  cell: Cell,
  zone: Zone,
  o: { rows: number; from: number; to: number; frontZ: number; zBack?: number; maxFront?: number; section: number },
): boolean {
  const { rows, from, to, frontZ, section } = o;
  const zBack = o.zBack ?? BACK;
  const boxLength = Math.min(MAX_DRAWER_LENGTH, boxLengthFor(frontZ, zBack));
  if (boxLength < MIN_DRAWER_LENGTH) {
    const missing = zBack + DRAWER_BACK_SPACE + MIN_DRAWER_LENGTH - frontZ;
    plan.refuse({ code: "drawer-depth", field: "depth", message: text.drawerDepth.message, fix: text.drawerDepth.fixBy(formatMm(missing)) });
    return false;
  }
  const boxesFor = (count: number) => {
    let y = from;
    return split(to - from - (count - 1) * DOOR_GAP, count).map((h) => {
      const low = Math.max(y, body.floorY);
      const high = Math.min(y + h, body.ceilingY);
      const box = { frontY: y, h, boxY: low + BOX_UNDER, boxHeight: Math.min(MAX_BOX, Math.floor((high - low - BOX_UNDER - BOX_OVER) / 10) * 10) };
      y += h + DOOR_GAP;
      return box;
    });
  };
  const possible = (count: number) => boxesFor(count).every((b) => b.boxHeight >= MIN_BOX);
  if (!possible(rows)) {
    let most = rows - 1;
    while (most > 1 && !possible(most)) most--;
    plan.refuse(conflict(text.drawersTooLow(Math.max(1, most)), section));
    return false;
  }
  const boxes = boxesFor(rows);
  if (o.maxFront !== undefined && boxes[0]!.h > o.maxFront) {
    plan.refuse(conflict(text.drawersTooHigh(formatMm(boxes[0]!.h), Math.ceil((to - from + DOOR_GAP) / (o.maxFront + DOOR_GAP))), section));
    return false;
  }
  boxes.forEach(({ frontY, h, boxY, boxHeight }, drawer) =>
    addDrawer(plan, {
      panels: cell.panels,
      front: { x: zone.x, y: frontY, w: zone.w, h },
      frontZ,
      boxY,
      boxHeight,
      boxLength,
      extra: { section, drawer, unit: body.unit },
    }),
  );
  return true;
}

export function warnLongShelves(plan: Plan, width: number) {
  if (width <= MAX_SHELF_SPAN) return;
  plan.warnings.push({
    code: "shelf-span",
    field: "sections",
    message: text.shelfSpan.message(formatMm(width), formatMm(MAX_SHELF_SPAN)),
    fix: text.shelfSpan.fix,
  });
}
