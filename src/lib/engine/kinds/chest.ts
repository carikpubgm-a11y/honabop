import { DEFAULT_HARDWARE_RULES, chestSpecSchema, type BuildResult, type ChestSpec, type HardwareRules } from "@/lib/contracts";
import { addShelf, carcass, evenShelves } from "../carcass";
import { BACK, BOARD, DOOR_GAP, DOOR_OFFSET, Plan, SHELF_SETBACK, rejected } from "../panels";
import { HANDLE_INSET, LEG_HEIGHT, LEG_SETBACK, addDoors, addDrawerStack, boltUnits, frontZones, schemaIssues, unitsOf, warnLongShelves } from "./common";

/** A higher drawer front is heavy and tips forward. */
const MAX_FRONT = 400;

/** Shelves inside a low cabinet: about every 350 mm. */
export const lowShelves = (from: number, to: number) => evenShelves(from, to, Math.max(to - from >= 300 ? 1 : 0, Math.round((to - from) / 350) - 1));

export function buildChest(spec: ChestSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<ChestSpec> {
  const invalid = schemaIssues("chest", chestSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const { width, height, depth, columns, rows, base } = spec;
  const layout = unitsOf(width, columns.length);
  if ("issue" in layout) return rejected(spec, [layout.issue]);

  const plan = new Plan();
  const closed = columns.some((c) => c !== "open");
  const frontZ = depth - BOARD;
  const bodyFront = closed ? frontZ - DOOR_OFFSET : depth;
  const y = base === "legs" ? LEG_HEIGHT : 0;
  const bodies = layout.units.map((unit) => {
    const body = carcass(plan, {
      ...unit, y, height: height - y, bodyFront, base: base === "legs" ? "none" : "plinth", top: "over", topFront: depth,
    });
    const zones = frontZones(unit, width);
    const from = body.floorY - BOARD + 2;
    const to = body.ceilingY - DOOR_GAP;
    body.cells.forEach((cell, i) => {
      const section = unit.first + i;
      const kind = columns[section]!;
      if (kind === "drawers") {
        addDrawerStack(plan, body, cell, zones[i]!, { rows, from, to, frontZ, maxFront: MAX_FRONT, section });
        return;
      }
      const extra = { section, unit: unit.unit };
      const shelfDepth = bodyFront - BACK - SHELF_SETBACK;
      for (const at of lowShelves(body.floorY, body.ceilingY)) addShelf(plan, cell, at, BACK, shelfDepth, extra);
      if (kind === "door")
        addDoors(plan, cell, zones[i]!, {
          y: from, h: to - from, z: frontZ, single: section < columns.length / 2 ? "left" : "right", handleY: to - HANDLE_INSET, extra,
        });
    });
    if (base === "legs") plan.fix({ kind: "legs", board: body.bottom, front: bodyFront - LEG_SETBACK });
    plan.fix({ kind: "brackets", board: body.top! });
    return body;
  });
  boltUnits(plan, bodies);
  const widths = layout.units.flatMap((u) => u.widths);
  warnLongShelves(plan, Math.max(0, ...widths.filter((_, i) => columns[i] !== "drawers")));
  return plan.finish(spec, widths, rules);
}
