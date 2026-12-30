import { DEFAULT_HARDWARE_RULES, deskSpecSchema, type BuildResult, type DeskSpec, type HardwareRules, type Part } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addShelf, carcass, type Carcass } from "../carcass";
import { BACK, BOARD, DOOR_GAP, DOOR_OFFSET, MAX_SHELF_SPAN, MIN_SECTION, Plan, SHELF_SETBACK, rejected, split } from "../panels";
import { addDrawerStack, conflict, schemaIssues } from "./common";
import { lowShelves } from "./chest";

const text = t.engine.issues;
/** The top reaches this far over the fronts. */
const OVERHANG = 20;
const CABINET = 400;
const MIN_CABINET = MIN_SECTION + 2 * BOARD;
/** Room for the knees. */
const MIN_KNEES = 500;
/** A 16 mm top needs a support in the middle from this span on. */
const MAX_KNEES = 1400;
const MODESTY = { height: 350, z: 60 } as const;
const DRAWER_ROWS = 3;
export const HUTCH = { height: 600, depth: 250 } as const;

export function buildDesk(spec: DeskSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<DeskSpec> {
  const invalid = schemaIssues("desk", deskSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const { width, height, depth, left, right, hutch } = spec;
  const cabinets = [left, right].filter((side) => side !== "panel").length;
  const panels = 2 - cabinets;
  const cabinet = cabinets === 0 ? 0 : Math.min(CABINET, Math.floor((width - MIN_KNEES - panels * BOARD) / cabinets));
  if (cabinets > 0 && cabinet < MIN_CABINET)
    return rejected(spec, [conflict(text.kneeRoom(formatMm(MIN_KNEES), formatMm(cabinets * MIN_CABINET + panels * BOARD + MIN_KNEES)))]);

  const plan = new Plan();
  const topY = height - BOARD;
  const front = depth - OVERHANG;
  const frontZ = front - BOARD;
  const top = plan.add("worktop", "worktop", [0, topY, 0], [width, BOARD, depth]);
  const widths: number[] = [];

  /** The board next to the knees. */
  const support = (kind: DeskSpec["left"], side: "left" | "right"): Part => {
    const isLeft = side === "left";
    if (kind === "panel") {
      const panel = plan.add("side", "body", [isLeft ? 0 : width - BOARD, 0, 0], [BOARD, topY, front], { grain: "y" });
      plan.fix({ kind: "joint", face: top, edge: panel, hidden: true, cam: isLeft ? 1 : -1 });
      return panel;
    }
    const section = widths.length;
    const unit = { x: isLeft ? 0 : width - cabinet, width: cabinet, widths: [cabinet - 2 * BOARD] };
    const bodyFront = kind === "drawers" ? frontZ - DOOR_OFFSET : front;
    const body: Carcass = carcass(plan, { ...unit, y: 0, height: topY, bodyFront, base: "plinth", top: "flat", unit: side });
    const [cell] = body.cells;
    widths.push(cell!.w);
    if (kind === "drawers") {
      const zone = { x: unit.x + DOOR_GAP - 1, w: cabinet - 2 * (DOOR_GAP - 1) };
      addDrawerStack(plan, body, cell!, zone, { rows: DRAWER_ROWS, from: body.floorY - BOARD + 2, to: topY - DOOR_GAP, frontZ, section });
    } else
      for (const y of lowShelves(body.floorY, body.ceilingY)) addShelf(plan, cell!, y, BACK, bodyFront - BACK - SHELF_SETBACK, { section, unit: side });
    for (const stretcher of body.stretchers) plan.fix({ kind: "worktop", stretcher, top });
    return cell!.panels[isLeft ? 1 : 0];
  };

  const from = support(left, "left");
  const kneeX = from.x + BOARD;
  const kneeEnd = right === "panel" ? width - BOARD : width - cabinet;
  const middle = kneeEnd - kneeX > MAX_KNEES;
  const spans = middle ? split(kneeEnd - kneeX - BOARD, 2) : [kneeEnd - kneeX];
  widths.push(...spans);
  let divider: Part | null = null;
  if (middle) {
    divider = plan.add("divider", "body", [kneeX + spans[0]!, 0, 0], [BOARD, topY, front], { grain: "y" });
    plan.fix({ kind: "joint", face: top, edge: divider, hidden: true });
  }
  const to = support(right, "right");
  const posts = divider ? [from, divider, to] : [from, to];
  spans.forEach((w, i) => {
    const modesty = plan.add("modesty", "body", [posts[i]!.x + BOARD, topY - MODESTY.height, MODESTY.z], [w, MODESTY.height, BOARD]);
    plan.fix({ kind: "joint", face: top, edge: modesty, hidden: true });
    for (const face of [posts[i]!, posts[i + 1]!]) plan.fix({ kind: "joint", face, edge: modesty, hidden: face === divider });
  });

  if (hutch) {
    const count = Math.ceil((width - BOARD) / (MAX_SHELF_SPAN + BOARD));
    const own = split(width - BOARD * (count + 1), count);
    const body = carcass(plan, { x: 0, width, widths: own, y: height, height: HUTCH.height, bodyFront: HUTCH.depth, base: "none", unit: "hutch" });
    for (const cell of body.cells) {
      const middleY = body.floorY + Math.floor((body.ceilingY - body.floorY - BOARD) / 2);
      addShelf(plan, cell, middleY, BACK, HUTCH.depth - BACK, { unit: "hutch" });
    }
    plan.fix({ kind: "screws", from: body.bottom, into: top }, { kind: "brackets", board: body.top! });
  }
  return plan.finish(spec, widths, rules);
}
