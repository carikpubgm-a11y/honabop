import { DEFAULT_HARDWARE_RULES, bookcaseSpecSchema, type BookcaseSpec, type BuildResult, type HardwareRules } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addShelf, carcass } from "../carcass";
import { BACK, BOARD, DOOR_OFFSET, Plan, SHELF_SETBACK, rejected, split } from "../panels";
import { HANDLE_INSET, LEG_HEIGHT, LEG_SETBACK, addDoors, boltUnits, conflict, frontZones, schemaIssues, unitsOf, warnLongShelves } from "./common";

const text = t.engine.issues;
/** Lowest row a book still fits in. */
const MIN_ROW = 150;
/** Taller ones get a middle shelf screwed in, so that the sides do not bow. */
const STIFF_FROM = 1600;

export function buildBookcase(spec: BookcaseSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<BookcaseSpec> {
  const invalid = schemaIssues("bookcase", bookcaseSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const { width, height, depth, columns, rows, closedRows, base } = spec;
  if (closedRows > rows) return rejected(spec, [conflict(text.closedRows(rows))]);
  const layout = unitsOf(width, columns);
  if ("issue" in layout) return rejected(spec, [layout.issue]);

  const plan = new Plan();
  const y = base === "legs" ? LEG_HEIGHT : 0;
  const frontZ = depth - BOARD;
  const bodyFront = closedRows > 0 ? frontZ - DOOR_OFFSET : depth;
  const bodyDepth = bodyFront - BACK;
  // The screwed shelf: at the top of the doors, otherwise in the middle of a tall bookcase.
  const fixed = closedRows > 0 && closedRows < rows ? closedRows - 1 : closedRows === 0 && height > STIFF_FROM && rows > 2 ? Math.floor(rows / 2) - 1 : -1;

  const bodies = layout.units.map((unit) => {
    const body = carcass(plan, { ...unit, y, height: height - y, bodyFront, base: base === "legs" ? "none" : "plinth" });
    const { floorY, ceilingY } = body;
    const clear = split(Math.max(0, ceilingY - floorY - (rows - 1) * BOARD), rows);
    if (clear.at(-1)! < MIN_ROW) {
      plan.refuse(conflict(text.rowsTooLow(formatMm(MIN_ROW), Math.max(2, Math.floor((ceilingY - floorY + BOARD) / (MIN_ROW + BOARD))))));
      return body;
    }
    let cursor = floorY;
    const levels = clear.slice(0, -1).map((h) => {
      const at = cursor + h;
      cursor = at + BOARD;
      return at;
    });
    const zones = frontZones(unit, width);
    body.cells.forEach((cell, i) => {
      const section = unit.first + i;
      const extra = { section, unit: unit.unit };
      levels.forEach((at, row) => {
        if (row === fixed) {
          const shelf = plan.add("shelf", "body", [cell.x, at, BACK], [cell.w, BOARD, bodyDepth], extra);
          for (const face of cell.panels) plan.fix({ kind: "joint", face, edge: shelf, hidden: face.name === "divider" });
        } else addShelf(plan, cell, at, BACK, row < closedRows ? bodyDepth - SHELF_SETBACK : bodyDepth, extra);
      });
      if (closedRows > 0) {
        const from = floorY - BOARD + 2;
        const to = closedRows < rows ? levels[closedRows - 1]! + BOARD - 2 : height - 2;
        addDoors(plan, cell, zones[i]!, {
          y: from, h: to - from, z: frontZ, single: section < columns / 2 ? "left" : "right", handleY: Math.min(1050, to - HANDLE_INSET), extra,
        });
      }
    });
    if (base === "legs") plan.fix({ kind: "legs", board: body.bottom, front: bodyFront - LEG_SETBACK });
    plan.fix({ kind: "brackets", board: body.top! });
    return body;
  });
  boltUnits(plan, bodies);
  const widths = layout.units.flatMap((u) => u.widths);
  warnLongShelves(plan, widths[0]!);
  return plan.finish(spec, widths, rules);
}
