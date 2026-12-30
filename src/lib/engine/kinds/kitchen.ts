import { DEFAULT_HARDWARE_RULES, kitchenSpecSchema, type BuildResult, type HardwareRules, type Issue, type KitchenSpec, type Part } from "@/lib/contracts";
import { formatMm } from "@/lib/format";
import { t } from "@/lib/i18n";
import { addShelf, carcass, type Carcass } from "../carcass";
import { BACK, BOARD, DOOR_GAP, DOOR_OFFSET, LONGEST_BOARD, MIN_SECTION, Plan, SHELF_SETBACK, rejected } from "../panels";
import { HANDLE_INSET, LEG_HEIGHT, addDoors, addDrawerStack, conflict, frontZones, schemaIssues } from "./common";
import { lowShelves } from "./chest";

const text = t.engine.issues;
const names = t.engine.kitchen;
type Lower = KitchenSpec["lower"][number]["type"];

export const WORKTOP = 38;
/** The worktop reaches this far over the fronts. */
const OVERHANG = 20;
/** Behind the lower row, for pipes. */
export const PIPE_SPACE = 40;
/** Plinth behind the front edge of the bodies, and the legs behind the plinth. */
const PLINTH_BACK = 50;
const CLIP = 10;
const DRAWER_ROWS = 3;
/** Worktop to the underside of the upper row. */
export const UPPER_GAP = 560;
const MIN_UPPER = 400;
/** Under a hood cabinet, for the hood itself. */
export const HOOD_HEIGHT = 150;
export const OVEN = { width: 600, height: 600 } as const;
export const HOOD_WIDTH = 500;
/** Lowest kitchen with an upper row. */
export const leastWithUpper = (counterHeight: number) => counterHeight + UPPER_GAP + MIN_UPPER;
/** Under the oven: a board and a strip high enough to be screwed on. */
const MIN_UNDER_OVEN = BOARD + 60;
/** Least width of a module. A narrower cupboard has no room for its four legs. */
export const MIN_CUPBOARD = 170;
const LEAST: Partial<Record<Lower | "hood", number>> = { door: MIN_CUPBOARD, drawers: MIN_SECTION + 2 * BOARD, sink: 400, hob: 400, hood: HOOD_WIDTH };
export const DISHWASHERS = [450, 600] as const;
const ONLY_ONE: Lower[] = ["sink", "hob", "oven", "dishwasher"];

export const ovenHeight = LEG_HEIGHT + BOARD + MIN_UNDER_OVEN + OVEN.height + BOARD + WORKTOP;

function moduleIssues({ width, height, counterHeight, lower, upper }: KitchenSpec): Issue[] {
  const issues: Issue[] = [];
  for (const [row, title] of [[lower, names.lower], [upper, names.upper]] as const) {
    const sum = row.reduce((s, m) => s + m.width, 0);
    if (row.length > 0 && sum !== width)
      issues.push({ code: "modules-width", field: "modules", ...text.modulesSum(title, formatMm(sum), formatMm(width)) });
  }
  if (upper.length === 0 && height !== counterHeight)
    issues.push({ code: "height-range", field: "height", ...text.noUpper(formatMm(counterHeight)) });
  const least = leastWithUpper(counterHeight);
  if (upper.length > 0 && height < least) issues.push({ code: "height-range", field: "height", ...text.upperTooLow(formatMm(least)) });

  for (const type of ONLY_ONE) if (lower.filter((m) => m.type === type).length > 1) issues.push(conflict(text.onlyOne(names.modules[type])));
  [...lower, ...upper].forEach(({ type, width: w }, i) => {
    const min = LEAST[type as keyof typeof LEAST];
    if (min !== undefined && w < min) issues.push(conflict(text.moduleTooNarrow(names.modules[type], formatMm(min)), i));
  });
  lower.forEach(({ type, width: w }, i) => {
    if (type === "oven" && w !== OVEN.width) issues.push(conflict(text.moduleExact(names.modules.oven, formatMm(OVEN.width)), i));
    if (type === "oven" && counterHeight < ovenHeight) issues.push(conflict(text.ovenHeight(formatMm(ovenHeight)), i));
    if (type !== "dishwasher") return;
    // At the end of the row a board has to carry the worktop beside the machine.
    const panel = i === 0 || i === lower.length - 1 ? BOARD : 0;
    const sizes = DISHWASHERS.map((size) => size + panel);
    if (!sizes.includes(w)) issues.push(conflict(text.dishwasherWidth(sizes.map(formatMm).join(names.or), panel > 0), i));
  });
  if (lower.every((m) => m.type === "dishwasher")) issues.push(conflict(text.needsCabinet));
  return issues;
}

const starts = (row: { width: number }[]) => row.map((_, i) => row.slice(0, i).reduce((s, m) => s + m.width, 0));

/** Things a cook should hear about, though they can be made. */
function warnings({ lower, upper }: KitchenSpec): Issue[] {
  const list: Issue[] = [];
  const [sink, hob] = [lower.findIndex((m) => m.type === "sink"), lower.findIndex((m) => m.type === "hob")];
  if (sink >= 0 && hob >= 0 && Math.abs(sink - hob) === 1) list.push(conflict(text.hobBySink));
  const hood = upper.findIndex((m) => m.type === "hood");
  if (hood >= 0) {
    const middle = (row: { width: number }[], i: number) => starts(row)[i]! + row[i]!.width / 2;
    const stoves = lower.flatMap((m, i) => (m.type === "hob" || m.type === "oven" ? [middle(lower, i)] : []));
    if (stoves.length > 0 && stoves.every((x) => Math.abs(x - middle(upper, hood)) > 100)) list.push(conflict(text.hoodAside));
  }
  return list;
}

export function buildKitchen(spec: KitchenSpec, rules: HardwareRules = DEFAULT_HARDWARE_RULES): BuildResult<KitchenSpec> {
  const invalid = schemaIssues("kitchen", kitchenSpecSchema, spec);
  if (invalid.length > 0) return rejected(spec, invalid);
  const impossible = moduleIssues(spec);
  if (impossible.length > 0) return rejected(spec, impossible);

  const { width, height, depth, counterHeight, lower, upper, upperDepth } = spec;
  const plan = new Plan();
  plan.warnings.push(...warnings(spec));
  const under = counterHeight - WORKTOP;
  const frontZ = depth - OVERHANG - BOARD;
  const bodyFront = frontZ - DOOR_OFFSET;
  const zBack = PIPE_SPACE + BACK;
  const bodyDepth = bodyFront - zBack;
  const top = plan.add("worktop", "worktop", [0, under, 0], [width, WORKTOP, depth]);

  const lowerX = starts(lower);
  const bodies: (Carcass | null)[] = [];
  /** Boards beside a dishwasher at the end of the row. */
  const ends: Part[] = [];
  lower.forEach(({ type, width: w }, i) => {
    const x = lowerX[i]!;
    if (type === "dishwasher") {
      bodies.push(null);
      if (i > 0 && i < lower.length - 1) return;
      const panel = plan.add("side", "body", [i === 0 ? 0 : width - BOARD, 0, PIPE_SPACE], [BOARD, under, depth - OVERHANG - PIPE_SPACE], { section: i, grain: "y" });
      plan.fix({ kind: "joint", face: top, edge: panel, hidden: true, cam: i === 0 ? 1 : -1 });
      ends.push(panel);
      return;
    }
    const cut = type === "sink" || type === "hob";
    const unit = `lower-${i + 1}`;
    const extra = { section: i, unit };
    const body = carcass(plan, {
      x, width: w, widths: [w - 2 * BOARD], y: LEG_HEIGHT, height: under - LEG_HEIGHT, z: PIPE_SPACE, bodyFront, base: "none",
      top: cut ? "edge" : "flat", back: type !== "sink" && type !== "oven", unit,
    });
    bodies.push(body);
    const [cell] = body.cells;
    const [zone] = frontZones({ x, width: w, widths: [cell!.w] }, width);
    const from = LEG_HEIGHT + 2;
    const to = under - DOOR_GAP;
    if (type === "drawers") addDrawerStack(plan, body, cell!, zone!, { rows: DRAWER_ROWS, from, to, frontZ, zBack, section: i });
    if (type === "door" || type === "hob")
      for (const y of lowShelves(body.floorY, body.ceilingY)) addShelf(plan, cell!, y, zBack, bodyDepth - SHELF_SETBACK, extra);
    if (type === "oven") {
      const y = body.ceilingY - OVEN.height - BOARD;
      const shelf = plan.add("shelf", "body", [cell!.x, y, zBack], [cell!.w, BOARD, bodyDepth], extra);
      const rib = plan.add("stretcher", "body", [cell!.x, body.floorY, bodyFront - BOARD], [cell!.w, y - body.floorY, BOARD], extra);
      const strip = plan.add("filler", "front", [zone!.x, from, bodyFront], [zone!.w, y + BOARD - 2 - from, BOARD], extra);
      for (const face of cell!.panels) plan.fix({ kind: "joint", face, edge: shelf }, { kind: "joint", face, edge: rib });
      plan.fix({ kind: "screws", from: rib, into: strip });
    }
    if (type === "door" || cut)
      addDoors(plan, cell!, zone!, { y: from, h: to - from, z: frontZ, single: i < lower.length / 2 ? "left" : "right", handleY: to - HANDLE_INSET, extra });
    body.stretchers.forEach((stretcher, back) =>
      plan.fix(cut ? { kind: "joint", face: top, edge: stretcher, hidden: true, cam: back ? 1 : -1 } : { kind: "worktop", stretcher, top }),
    );
  });
  bodies.forEach((body, i) => {
    const next = bodies[i + 1];
    if (body && next) plan.fix({ kind: "bolts", panels: [body.cells[0]!.panels[1], next.cells[0]!.panels[0]] });
  });

  // One plinth in front of the legs, cut between two modules when it is longer than a sheet.
  const [first, last] = [ends.find((p) => p.x === 0), ends.find((p) => p.x > 0)];
  const [plinthX, plinthEnd] = [first ? BOARD : 0, last ? width - BOARD : width];
  const cuts = [plinthX, plinthEnd];
  if (plinthEnd - plinthX > LONGEST_BOARD) cuts.splice(1, 0, lowerX.slice(1).reduce((a, b) => (Math.abs(b - width / 2) < Math.abs(a - width / 2) ? b : a)));
  const plinthZ = bodyFront - PLINTH_BACK - BOARD;
  const plinths = cuts.slice(1).map((end, i) => plan.add("plinth", "body", [cuts[i]!, 0, plinthZ], [end - cuts[i]!, LEG_HEIGHT - DOOR_GAP, BOARD]));
  if (first) plan.fix({ kind: "joint", face: first, edge: plinths[0]! });
  if (last) plan.fix({ kind: "joint", face: last, edge: plinths.at(-1)! });
  for (const body of bodies) if (body) plan.fix({ kind: "legs", board: body.bottom, front: plinthZ - CLIP - 25, plinths });

  const upperX = starts(upper);
  const bottomY = counterHeight + UPPER_GAP;
  const hung = upper.map(({ type, width: w }, i) => {
    const x = upperX[i]!;
    const unit = `upper-${i + 1}`;
    const extra = { section: i, unit };
    const y = bottomY + (type === "hood" ? HOOD_HEIGHT : 0);
    const open = type === "open";
    const front = upperDepth - (open ? 0 : BOARD + DOOR_OFFSET);
    const body = carcass(plan, { x, width: w, widths: [w - 2 * BOARD], y, height: height - y, bodyFront: front, base: "none", unit });
    const [cell] = body.cells;
    for (const at of lowShelves(body.floorY, body.ceilingY)) addShelf(plan, cell!, at, BACK, front - BACK - (open ? 0 : SHELF_SETBACK), extra);
    if (!open) {
      const [zone] = frontZones({ x, width: w, widths: [cell!.w] }, width);
      addDoors(plan, cell!, zone!, {
        y: y + 2, h: height - y - 4, z: upperDepth - BOARD, single: i < upper.length / 2 ? "left" : "right", handleY: y + HANDLE_INSET, extra,
      });
    }
    plan.fix({ kind: "brackets", board: body.top!, hung: true });
    return body;
  });
  hung.slice(1).forEach((body, i) => plan.fix({ kind: "bolts", panels: [hung[i]!.cells[0]!.panels[1], body.cells[0]!.panels[0]] }));
  return plan.finish(spec, lower.map((m) => m.width - (m.type === "dishwasher" ? 0 : 2 * BOARD)), rules);
}
