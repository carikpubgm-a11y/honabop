import type { FurnitureBuild, Part } from "@/lib/contracts";

/** Way of a part and the share of the slider in which it moves. */
export interface Move {
  offset: [number, number, number];
  from: number;
  to: number;
}

/** Free space left between neighbours at 100%, mm. */
const GAP = {
  /** Between an upright board and what stands beside it. */
  section: 130,
  /** Between a side and the runner board in front of it. */
  liner: 70,
  /** A drawer from the one above it. */
  drawer: 130,
  unit: 260,
  door: 90,
  back: 160,
} as const;

/** Parts of a drawer box from each other. Sides stay inside the gap of a section. */
const DRAWER = { front: 330, innerFront: 140, back: -130, side: 45, bottom: -45 } as const;

/** Outer pieces leave first. `explode` widens a window when two pieces would touch on the way. */
const WINDOW = {
  door: [0, 0.55],
  top: [0.12, 0.62],
  back: [0.16, 0.7],
  inside: [0.26, 0.92],
  below: [0.34, 1],
  together: [0.04, 0.96],
} as const;
type Phase = keyof typeof WINDOW;

/** Every picture of the exploded furniture looks from the right and a little from above. Doors make room for this view. */
export const VIEW = { yaw: (28 * Math.PI) / 180, pitch: (17 * Math.PI) / 180 } as const;

const UPRIGHT = new Set<Part["name"]>(["side", "divider"]);
/** Boards that cover several units at once. */
const COVER = new Set<Part["name"]>(["worktop", "backsplash"]);
const middle = (from: number, size: number) => from + size / 2;
const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

interface Box {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  z0: number;
  z1: number;
}

export function boxOf(parts: Pick<Part, "x" | "y" | "z" | "w" | "h" | "d">[], offset?: (i: number) => readonly number[]): Box {
  const box = { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity, z0: Infinity, z1: -Infinity };
  parts.forEach((p, i) => {
    const [dx, dy, dz] = offset?.(i) ?? [0, 0, 0];
    box.x0 = Math.min(box.x0, p.x + dx!);
    box.x1 = Math.max(box.x1, p.x + p.w + dx!);
    box.y0 = Math.min(box.y0, p.y + dy!);
    box.y1 = Math.max(box.y1, p.y + p.h + dy!);
    box.z0 = Math.min(box.z0, p.z + dz!);
    box.z1 = Math.max(box.z1, p.z + p.d + dz!);
  });
  return box;
}

/**
 * Moves of one carcass. Uprights open sideways like an accordion, so whatever
 * stands between them keeps its place in the row; everything else leaves along
 * the way it was put in: up, down, back or towards the viewer.
 */
function unitMoves(parts: Part[], moves: Map<string, Move>, near: number) {
  const box = boxOf(parts);
  const height = box.y1 - box.y0;
  const depth = box.z1 - box.z0;
  const width = box.x1 - box.x0;
  const set = (part: Part, phase: Phase, x: number, y: number, z: number) => {
    const [from, to] = WINDOW[phase];
    moves.set(part.id, { offset: [Math.round(x), Math.round(y), Math.round(z)], from, to });
  };

  // Uprights in the same plane (two short ones over each other) count as one.
  const uprights = parts.filter((p) => UPRIGHT.has(p.name) && p.w < p.d);
  const planes = [...new Set(uprights.map((p) => p.x))].sort((a, b) => a - b);
  const openingOf = (p: Part) => planes.filter((x) => x < middle(p.x, p.w)).length;
  const spans = (p: Part) => planes.filter((x) => x > p.x && x + 16 < p.x + p.w).length > 0;
  const inside = parts.filter((p) => !UPRIGHT.has(p.name) && !["top", "bottom", "plinth", "back", "door", "worktop", "backsplash", "filler", "modesty"].includes(p.name));
  const hasLiner = (opening: number) => inside.some((p) => p.name === "drawer-liner" && openingOf(p) === opening);
  const hasDrawers = (opening: number) => inside.some((p) => p.drawer !== undefined && openingOf(p) === opening);
  // The back of a narrow drawer is seen past the drawers beside it only from further away.
  const crowded = (opening: number) => planes[opening]! - planes[opening - 1]! < 340 && hasDrawers(opening) && (hasDrawers(opening - 1) || hasDrawers(opening + 1));
  const gaps = planes.map((_, i) => (hasLiner(i) ? GAP.section + GAP.liner : GAP.section) + (crowded(i) ? 70 : 0));

  // Opening i lies between planes i - 1 and i. The first and the last are outside the carcass.
  const planeX = [0];
  const openingX = [-GAP.section];
  for (let i = 1; i < planes.length; i++) {
    openingX.push(planeX[i - 1]! + gaps[i]!);
    planeX.push(openingX[i]! + gaps[i]!);
  }
  openingX.push(planeX.at(-1)! + GAP.section);
  const shift = planeX.at(-1)! / 2;
  const xOfPlane = (x: number) => planeX[planes.indexOf(x)]! - shift;
  const xOfOpening = (p: Part) => (spans(p) || planes.length === 0 ? 0 : openingX[openingOf(p)]! - shift);

  for (const p of uprights) set(p, "inside", xOfPlane(p.x), 0, 0);

  // Inside an opening the order from top to bottom stays, drawers make room downwards.
  const openings = new Map<number, Part[]>();
  for (const p of inside) {
    const key = openingOf(p);
    openings.set(key, [...(openings.get(key) ?? []), p]);
  }
  const boxLength = Math.max(0, ...parts.filter((p) => p.name === "drawer-side").map((p) => p.d));
  const drawerZ = Math.max(depth + 220, boxLength + depth * 0.32 - DRAWER.back + 120);
  let lowest = 0;
  for (const list of openings.values()) {
    const rows = new Map<string, { top: number; drawer: boolean }>();
    const rowOf = (p: Part) => (p.drawer !== undefined ? `d${p.section ?? ""}/${p.drawer}` : p.id);
    for (const p of list) {
      if (p.name === "drawer-liner") continue;
      const row = rows.get(rowOf(p));
      rows.set(rowOf(p), { top: Math.max(row?.top ?? -Infinity, p.y + p.h), drawer: p.drawer !== undefined });
    }
    const y = new Map<string, number>();
    let down = 0;
    let first = true;
    for (const [key, row] of [...rows].sort((a, b) => b[1].top - a[1].top)) {
      if (row.drawer && !first) down -= GAP.drawer;
      if (row.drawer) first = false;
      y.set(key, down);
    }
    lowest = Math.min(lowest, down);
    for (const p of list) {
      const x = xOfOpening(p);
      const dy = y.get(rowOf(p)) ?? 0;
      if (p.name === "drawer-liner") {
        const left = middle(p.x, p.w) < middle(...spanOf(planes, openingOf(p), box));
        set(p, "inside", x + (left ? -GAP.liner : GAP.liner), 0, 0);
      } else if (p.name === "drawer-front") set(p, "inside", x, dy, drawerZ + DRAWER.front);
      else if (p.name === "drawer-inner-front") set(p, "inside", x, dy, drawerZ + DRAWER.innerFront);
      else if (p.name === "drawer-back") set(p, "inside", x, dy, drawerZ + DRAWER.back);
      else if (p.name === "drawer-bottom") set(p, "inside", x, dy + DRAWER.bottom, drawerZ);
      else if (p.name === "drawer-side") {
        const own = list.filter((o) => o.name === "drawer-side" && rowOf(o) === rowOf(p));
        const right = p.x > Math.min(...own.map((o) => o.x));
        set(p, "inside", x + (right ? DRAWER.side : -DRAWER.side), dy, drawerZ);
      } else if (p.name === "rail") set(p, "inside", x, dy, depth * 0.95);
      else if (p.name === "stretcher") {
        const up = middle(p.y, p.h) > middle(box.y0, height);
        const behind = middle(p.z, p.d) < middle(box.z0, depth);
        // Lies flat or stands on edge under the top: it leaves the way its board is thin.
        if (p.h < p.d) set(p, up ? "top" : "below", x, up ? height * 0.07 + 60 : -(height * 0.07 + 60), 0);
        else set(p, "inside", x, dy, behind ? -GAP.back : depth * 0.45 + 60);
      } else set(p, "inside", x, dy, depth * 0.5);
    }
  }

  const lift = height * 0.1 + 90;
  // Low carcasses: the doors in front would hide a floor that stays close.
  const drop = lowest - height * 0.06 - ((parts[0]!.unit !== undefined || doorsOver(parts)) && height < 1100 ? near : 150);
  const row = (list: Part[], gap: number, place: (p: Part, x: number) => void) => {
    const columns = [...new Set(list.map((p) => p.x))].sort((a, b) => a - b);
    for (const p of list) place(p, (columns.indexOf(p.x) - (columns.length - 1) / 2) * gap);
  };
  const named = (name: Part["name"]) => parts.filter((p) => p.name === name);
  for (const p of named("top")) set(p, "top", 0, lift + (p.y + p.h < box.y1 - 40 ? -lift / 2 : 0), 0);
  // Drawers that make room downwards need the floor to go down with them.
  const below = lowest < 0 ? "inside" : "below";
  for (const p of named("bottom")) set(p, below, 0, drop, 0);
  for (const p of named("plinth")) set(p, below, 0, drop - 130, depth * 0.45);
  row(named("back"), GAP.back, (p, x) => set(p, "back", x, 0, -(depth * 0.5 + 330)));
  const doors = named("door");
  const columns = new Set(doors.map((p) => p.x)).size;
  // Seen from the right, doors that come forward slide to the left. Drawers are all small different
  // boards, so the doors go on until the leftmost drawer is in the open; further than that they turn left.
  const drawers = parts.filter((p) => p.name === "drawer-front");
  const span = doors.length > 0 ? Math.max(...doors.map((p) => p.x + p.w)) - Math.min(...doors.map((p) => p.x)) : width;
  const covered = drawers.some((q) => doors.some((p) => p.x < q.x + q.w && q.x < p.x + p.w));
  const doorZ = Math.max(span * 0.95 + depth, drawers.length > 0 ? drawerZ + DRAWER.front + (covered ? depth * 0.5 + 350 : 0) : depth + 480);
  // Doors only to the right of the drawers would slide across them: they step out on their own side.
  if (doors.length > 0 && drawers.length > 0 && Math.min(...doors.map((p) => p.x)) >= Math.max(...drawers.map((p) => p.x + p.w)) - 1) {
    const ahead = depth + 180;
    const beside = box.x1 + shift - Math.min(...doors.map((p) => p.x)) + ahead * Math.tan(VIEW.yaw) + ((columns - 1) / 2) * GAP.door + 60;
    row(doors, GAP.door, (p, x) => set(p, "door", x + beside, 0, ahead));
    doors.length = 0;
  }
  // Side by side with others the doors stay close, or they hide the floor of the next carcass.
  let [z, aside] = [parts[0]!.unit !== undefined && drawers.length === 0 ? Math.min(doorZ, depth + 480) : doorZ, 0];
  // Low doors hide only what is behind them: sent far away they would make everything else small.
  const tall = doors.some((p) => p.h > height * 0.5);
  if (doors.length > 0 && (tall ? parts[0]!.unit === undefined : drawers.length > 0 && covered)) {
    const [sin, cos] = [Math.sin(VIEW.yaw), Math.cos(VIEW.yaw)];
    // Not only the drawers: the shelves behind the first door are worth seeing too.
    const inner = parts.filter((p) => UPRIGHT.has(p.name) || inside.includes(p));
    const left = Math.min(...inner.map((p) => (p.x + moves.get(p.id)!.offset[0]) * cos - (p.z + p.d + moves.get(p.id)!.offset[2]) * sin));
    const doorsRight = Math.max(...doors.map((p) => (p.x + p.w + ((columns - 1) / 2) * GAP.door) * cos - (p.z + z) * sin));
    const missing = Math.max(0, doorsRight - left + 40);
    const forward = Math.min(missing, width * 0.45);
    z += forward / sin;
    aside = (missing - forward) / cos;
  }
  row(doors, GAP.door, (p, x) => set(p, "door", x - aside, 0, z));
  for (const p of named("modesty")) set(p, "back", xOfOpening(p), 0, -(depth * 0.3 + 200));
  for (const p of named("filler")) {
    // A blind front inside the width of the carcass leaves like a door.
    if (p.d < p.w && p.d < p.h && p.x >= box.x0 && p.x + p.w <= box.x1 && p.unit !== undefined) {
      set(p, "door", 0, 0, depth + 420);
      continue;
    }
    const left = middle(p.x, p.w) < middle(box.x0, width);
    const upright = p.h > p.w;
    const end = shift + 140;
    set(p, "door", upright ? (left ? -end : end) : 0, upright ? 0 : lift + 90, depth * 0.35);
  }
}

/** Free width between two uprights, as [from, size]. */
function spanOf(planes: number[], opening: number, box: Box): [number, number] {
  const from = planes[opening - 1] ?? box.x0;
  const to = planes[opening] ?? box.x1;
  return [from, to - from];
}

/** Offset of every part at 100% with its nominal window. */
export function partMoves(build: FurnitureBuild): Map<string, Move> {
  const moves = new Map<string, Move>();
  const covers = build.parts.filter((p) => COVER.has(p.name));
  // One plinth may run under several carcasses: it belongs to none of them.
  const shared = build.parts.some((p) => p.unit !== undefined) ? build.parts.filter((p) => p.name === "plinth" && p.unit === undefined) : [];
  const units = new Map<string, Part[]>();
  for (const p of build.parts) {
    if (COVER.has(p.name) || shared.includes(p)) continue;
    units.set(p.unit ?? "", [...(units.get(p.unit ?? "") ?? []), p]);
  }
  // How far floors go down where something hangs in front of them, also in front of the next carcass.
  const near = units.size > 2 && build.parts.some((p) => p.name === "drawer-front") ? 800 : 380;
  // Cabinets on the wall have no drawers in front of them: their floors stay close.
  const foot = Math.min(...build.parts.map((p) => p.y));
  for (const list of units.values()) unitMoves(list, moves, Math.min(...list.map((p) => p.y)) > foot + 1000 ? 380 : near);
  const all = boxOf(build.parts);
  const height = all.y1 - all.y0;
  const depth = all.z1 - all.z0;

  // Units standing in one row make room for each other, a row above goes up as a whole.
  const boxes = [...units].map(([unit, list]) => ({
    unit,
    list,
    box: boxOf(list),
    // Doors and drawers hang far in front: only the carcass decides how wide a unit opens.
    open: boxOf(list, (i) => moves.get(list[i]!.id)!.offset),
  }));
  const rows: (typeof boxes)[] = [];
  for (const item of [...boxes].sort((a, b) => a.box.y0 - b.box.y0 || a.box.x0 - b.box.x0)) {
    const found = rows.find((r) => r.some(({ box }) => box.y0 < item.box.y1 - 1 && item.box.y0 < box.y1 - 1));
    if (found) found.push(item);
    else rows.push([item]);
  }
  // Whole carcasses move here as well. One window keeps every piece of them in line on the way.
  if (units.size > 1) for (const move of moves.values()) [move.from, move.to] = WINDOW.together;
  const topWindow = units.size > 1 ? WINDOW.together : WINDOW.top;
  const lowest = Math.min(...boxes.map(({ open }) => open.y0));
  for (const p of shared) moves.set(p.id, { offset: [0, Math.round(Math.min(0, lowest - p.y - p.h) - 110), Math.round(depth * 0.5)], from: topWindow[0], to: topWindow[1] });
  let base = 0;
  let ceiling = -Infinity;
  rows.forEach((r) => {
    r.sort((a, b) => a.box.x0 - b.box.x0);
    const grown = r.map(({ box, open }) => [box.x0 - open.x0, open.x1 - box.x1] as const);
    const xs = [0];
    r.slice(1).forEach((_, i) => xs.push(xs[i]! + grown[i]![1] + grown[i + 1]![0] + (r.length > 1 ? GAP.unit / 2 : 0)));
    const centre = sum(xs) / xs.length;
    const bottom = Math.min(...r.map(({ open }) => open.y0));
    if (ceiling > -Infinity) base = Math.max(base, ceiling + 140 - bottom);
    r.forEach(({ list }, i) => {
      for (const p of list) {
        const { offset } = moves.get(p.id)!;
        offset[0] = Math.round(offset[0] + xs[i]! - centre);
        offset[1] = Math.round(offset[1] + base);
      }
    });
    const top = Math.max(...r.map(({ open }) => open.y1)) + base;
    // Worktop and wall panel lie between the rows.
    const above = covers.filter((p) => !moves.has(p.id) && p.y >= Math.min(...r.map(({ box }) => box.y1)) - 60);
    ceiling = top;
    for (const p of above.filter((c) => c.name === "worktop")) {
      const y = Math.max(height * 0.1 + 180, top + 110 - p.y);
      moves.set(p.id, { offset: [0, Math.round(y), 0], from: topWindow[0], to: topWindow[1] });
      ceiling = Math.max(ceiling, p.y + p.h + y);
    }
  });
  for (const p of covers)
    if (!moves.has(p.id)) moves.set(p.id, { offset: [0, 0, -Math.round(depth * 0.8 + 420)], from: WINDOW.back[0], to: WINDOW.back[1] });
  return moves;
}

const doorsOver = (parts: Part[]) => parts.some((p) => p.name === "door");
