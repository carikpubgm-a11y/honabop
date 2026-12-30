import { DEFAULT_HARDWARE_RULES, tvSpecSchema, type BuildResult, type HardwareRules, type TvSpec } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addShelf, carcass } from "../carcass";
import { BACK, BOARD, DOOR_GAP, DOOR_OFFSET, Plan, SHELF_SETBACK, rejected } from "../panels";
import { HANDLE_INSET, LEG_HEIGHT, LEG_SETBACK, addDoors, addDrawerStack, boltUnits, conflict, frontZones, schemaIssues, unitsOf, warnLongShelves } from "./common";
import { lowShelves } from "./chest";

const text = t.engine.issues;
/** Free height under a hung cabinet. */
const HUNG = 150;
/** Lowest body a drawer fits in, and a door with its two hinges. */
const MIN_BODY = { drawer: 150, door: 190 } as const;
export const TV_UPPER = { shelf: { height: 220, depth: 220 }, cabinets: { height: 350, depth: 300 } } as const;
/** An open shelf box is split at least this often. */
const SHELF_BAY = 900;
/** Between the low cabinet and what hangs above it, without a screen. */
const MIN_GAP = 150;
/** Free height around a screen, above and below together. */
const SCREEN_AIR = 100;

/** Outer size of a 16:9 screen, mm. */
export const screenSize = (inches: number) => ({ width: Math.ceil(inches * 25.4 * 0.872) + 20, height: Math.ceil(inches * 25.4 * 0.49) + 20 });

/** Least total height for a low cabinet, a screen and what hangs above it. */
export function tvHeight({ lowHeight, upper, screen }: Pick<TvSpec, "lowHeight" | "upper" | "screen">): number {
  if (upper === "none") return lowHeight;
  return lowHeight + (screen > 0 ? screenSize(screen).height + SCREEN_AIR : MIN_GAP) + TV_UPPER[upper].height;
}

export function buildTv(spec: TvSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<TvSpec> {
  const invalid = schemaIssues("tv", tvSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const { width, height, lowHeight, depth, columns, upper, base, screen } = spec;
  const least = tvHeight(spec);
  if (upper === "none" ? height !== lowHeight : height < least)
    return rejected(spec, [{ code: "height-range", field: "height", ...(upper === "none" ? text.tvOnlyLow(formatMm(lowHeight)) : text.tvTooLow(formatMm(least))) }]);
  if (screen > 0 && screenSize(screen).width > width) return rejected(spec, [conflict(text.screenTooWide(screen, formatMm(screenSize(screen).width)))]);
  const y = base === "legs" ? LEG_HEIGHT : base === "wall" ? HUNG : 0;
  const body = columns.includes("door") ? MIN_BODY.door : MIN_BODY.drawer;
  if (lowHeight - y < body) return rejected(spec, [conflict(text.lowTooThin(formatMm(y + body)))]);
  const layout = unitsOf(width, columns.length, "low");
  if ("issue" in layout) return rejected(spec, [layout.issue]);

  const plan = new Plan();
  const closed = columns.some((c) => c !== "open");
  const frontZ = depth - BOARD;
  const bodyFront = closed ? frontZ - DOOR_OFFSET : depth;
  const low = layout.units.map((unit) => {
    const body = carcass(plan, { ...unit, y, height: lowHeight - y, bodyFront, base: base === "plinth" ? "plinth" : "none", top: "over", topFront: depth });
    const zones = frontZones(unit, width);
    const from = body.floorY - BOARD + 2;
    const to = body.ceilingY - DOOR_GAP;
    body.cells.forEach((cell, i) => {
      const section = unit.first + i;
      const kind = columns[section]!;
      if (kind === "drawer") return void addDrawerStack(plan, body, cell, zones[i]!, { rows: 1, from, to, frontZ, section });
      const extra = { section, unit: unit.unit };
      for (const at of lowShelves(body.floorY, body.ceilingY)) addShelf(plan, cell, at, BACK, bodyFront - BACK - SHELF_SETBACK, extra);
      if (kind === "door")
        addDoors(plan, cell, zones[i]!, { y: from, h: to - from, z: frontZ, single: section < columns.length / 2 ? "left" : "right", handleY: to - HANDLE_INSET, extra });
    });
    if (base === "legs") plan.fix({ kind: "legs", board: body.bottom, front: bodyFront - LEG_SETBACK });
    plan.fix({ kind: "brackets", board: body.top!, hung: base === "wall" });
    return body;
  });
  boltUnits(plan, low);
  const widths = layout.units.flatMap((u) => u.widths);
  let widest = Math.max(0, ...widths.filter((_, i) => columns[i] !== "drawer"));

  if (upper !== "none") {
    const size = TV_UPPER[upper];
    const doors = upper === "cabinets";
    const over = unitsOf(width, doors ? columns.length : Math.ceil(width / SHELF_BAY), "upper");
    if ("issue" in over) return rejected(spec, [over.issue]);
    const front = size.depth - (doors ? BOARD + DOOR_OFFSET : 0);
    const bodies = over.units.map((unit) => {
      const body = carcass(plan, { ...unit, unit: unit.unit ?? "upper", y: height - size.height, height: size.height, bodyFront: front, base: "none" });
      if (doors)
        frontZones(unit, width).forEach((zone, i) => {
          const at = height - size.height + 2;
          addDoors(plan, body.cells[i]!, zone, {
            y: at, h: size.height - 4, z: size.depth - BOARD, single: unit.first + i < columns.length / 2 ? "left" : "right", handleY: at + HANDLE_INSET,
            extra: { section: unit.first + i, unit: body.unit },
          });
        });
      plan.fix({ kind: "brackets", board: body.top!, hung: true });
      return body;
    });
    boltUnits(plan, bodies);
    widest = Math.max(widest, over.units[0]!.widths[0]!);
  }
  warnLongShelves(plan, widest);
  return plan.finish(spec, widths, rules);
}
