import type { Design } from "@/lib/contracts";
import { newId } from "@/lib/data/random";
import { TAKEN_LIMITS, type Opening, type Plan, type Taken } from "@/lib/projects";
import {
  TURNS, bodiesOf, bottom, builtOf, doorReach, extentOf, fromFront, itemRect, middleOf, right, roomRect, takenRect, toFront, turnOf, wallLength,
  type Rect, type Turn, type Wall,
} from "./geometry";
import { PASSAGE_MM, problemsOf, type Problem } from "./issues";

/**
 * Every change of a plan. A finger, the arrow keys and a typed number all end
 * in `moveTo`, so they give the same place.
 */
export const GRID_MM = 10;
export const ROOM_LIMITS = { width: { min: 1000, max: 12_000 }, length: { min: 1000, max: 12_000 }, height: { min: 2000, max: 4000 } } as const;
export const OPENING_LIMITS = { width: { min: 400, max: 4000 }, height: { min: 400, max: 3000 }, sill: { min: 0, max: 2000 } } as const;
export const MAX_ITEMS = 20;
export const MAX_OPENINGS = 12;

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const grid = (value: number) => Math.round(value / GRID_MM) * GRID_MM;

export function rectIn(plan: Plan, id: string): Rect | null {
  const item = plan.items.find((one) => one.id === id);
  if (item) return itemRect(item);
  const taken = plan.taken.find((one) => one.id === id);
  return taken ? takenRect(taken) : null;
}

const putAt = (plan: Plan, id: string, rect: Rect): Plan => {
  const middle = middleOf(rect);
  const put = <T extends { id: string }>(one: T): T => (one.id === id ? { ...one, ...middle } : one);
  return { ...plan, items: plan.items.map(put), taken: plan.taken.map(put) };
};

/** To this far left corner, but never out of the room. Whole millimetres are kept as they are. */
export function moveTo(plan: Plan, id: string, at: { x: number; y: number }): Plan {
  const rect = rectIn(plan, id);
  if (!rect) return plan;
  const x = clamp(Math.round(at.x), 0, Math.max(0, plan.width - rect.w));
  const y = clamp(Math.round(at.y), 0, Math.max(0, plan.length - rect.h));
  return x === rect.x && y === rect.y ? plan : putAt(plan, id, { ...rect, x, y });
}

/** The next line of the grid in this direction: a piece that stands off the grid comes onto it first. */
export const stepped = (value: number, by: number) => (by > 0 ? Math.floor(value / GRID_MM) * GRID_MM + by : Math.ceil(value / GRID_MM) * GRID_MM + by);

export function nudge(plan: Plan, id: string, dx: number, dy: number): Plan {
  const rect = rectIn(plan, id);
  return rect ? moveTo(plan, id, { x: dx === 0 ? rect.x : stepped(rect.x, dx), y: dy === 0 ? rect.y : stepped(rect.y, dy) }) : plan;
}

export interface Snap {
  x: number;
  y: number;
  /** Lines it took hold of, to be drawn while dragging. */
  lines: { axis: "x" | "y"; at: number }[];
}
/** Where a dragged piece wants to be: against a wall or a neighbour within `reach`, otherwise on the grid. */
export function snap(plan: Plan, id: string, at: { x: number; y: number }, reach: number): Snap {
  const rect = rectIn(plan, id);
  if (!rect) return { ...at, lines: [] };
  const wanted = { ...rect, x: clamp(at.x, 0, Math.max(0, plan.width - rect.w)), y: clamp(at.y, 0, Math.max(0, plan.length - rect.h)) };
  const others = bodiesOf(plan).filter((body) => body.id !== id).map(({ rect: other }) => other);
  const lines: Snap["lines"] = [];
  const hold = (axis: "x" | "y"): number => {
    const [size, end] = axis === "x" ? [rect.w, plan.width] : [rect.h, plan.length];
    const spots: { value: number; line: number }[] = [{ value: 0, line: 0 }, { value: end - size, line: end }];
    for (const other of others) {
      const [from, to] = axis === "x" ? [other.x, right(other)] : [other.y, bottom(other)];
      // Side by side, or in one line with the neighbour, but only when it is near.
      const across = axis === "x" ? Math.max(other.y - bottom(wanted), wanted.y - bottom(other)) : Math.max(other.x - right(wanted), wanted.x - right(other));
      if (across > 1000) continue;
      spots.push({ value: from - size, line: from }, { value: to, line: to }, { value: from, line: from }, { value: to - size, line: to });
    }
    const best = spots.filter(({ value }) => value >= 0 && value <= end - size).sort((a, b) => Math.abs(a.value - wanted[axis]) - Math.abs(b.value - wanted[axis]))[0];
    if (!best || Math.abs(best.value - wanted[axis]) > reach) return grid(wanted[axis]);
    lines.push({ axis, at: best.line });
    return best.value;
  };
  return { x: hold("x"), y: hold("y"), lines };
}

/** The wall this point is next to, or null in the middle of the room. */
export function wallNear(plan: Plan, point: { x: number; y: number }, reach: number): Wall | null {
  const away = [point.y, plan.width - point.x, plan.length - point.y, point.x];
  const wall = away.indexOf(Math.min(...away)) as Wall;
  return away[wall]! <= reach ? wall : null;
}

/** Turned about its middle. A piece that stood at a wall comes back to a wall. */
export function turnTo(plan: Plan, id: string, turn: Turn): Plan {
  const item = plan.items.find((one) => one.id === id);
  if (!item || item.turn === turn) return plan;
  const next = { ...plan, items: plan.items.map((one) => (one.id === id ? { ...one, turn } : one)) };
  const rect = rectIn(next, id)!;
  return moveTo(next, id, { x: grid(rect.x), y: grid(rect.y) });
}
/** A quarter turn. Something of one's own has no front, its sides change places. */
export function turnRound(plan: Plan, id: string): Plan {
  const item = plan.items.find((one) => one.id === id);
  if (item) return turnTo(plan, id, TURNS[(TURNS.indexOf(item.turn) + 1) % 4]!);
  const next = { ...plan, taken: plan.taken.map((one) => (one.id === id ? { ...one, width: one.depth, depth: one.width } : one)) };
  const rect = rectIn(next, id);
  return rect ? moveTo(next, id, { x: grid(rect.x), y: grid(rect.y) }) : plan;
}

/** Free space to the nearest wall, thing or swinging door on each side, as in the plan: up, right, down, left. */
export interface Gaps {
  up: number;
  right: number;
  down: number;
  left: number;
}
function around(plan: Plan, id: string, doors: boolean): Gaps {
  const rect = rectIn(plan, id)!;
  const others = bodiesOf(plan).filter((body) => body.id !== id).map((body) => body.rect);
  const reach = (flat: boolean) => (doors ? plan.openings.filter(({ kind }) => kind === "door").flatMap((door) => doorReach(plan, door, rect, flat, PASSAGE_MM) ?? []) : []);
  const beside = [...others, ...reach(true)].filter((other) => other.y < bottom(rect) && bottom(other) > rect.y);
  const inLine = [...others, ...reach(false)].filter((other) => other.x < right(rect) && right(other) > rect.x);
  return {
    up: rect.y - Math.max(0, ...inLine.map(bottom).filter((v) => v <= rect.y)),
    right: Math.min(plan.width, ...beside.map(({ x }) => x).filter((v) => v >= right(rect))) - right(rect),
    down: Math.min(plan.length, ...inLine.map(({ y }) => y).filter((v) => v >= bottom(rect))) - bottom(rect),
    left: rect.x - Math.max(0, ...beside.map(right).filter((v) => v <= rect.x)),
  };
}
export const gapsOf = (plan: Plan, id: string): Gaps => around(plan, id, true);
/** Sides on which a door, and not a wall or a thing, is the nearest. */
export function doorSides(plan: Plan, id: string): (keyof Gaps)[] {
  const [near, far] = [around(plan, id, true), around(plan, id, false)];
  return (["up", "right", "down", "left"] as const).filter((side) => near[side] < far[side]);
}
/** Leaves exactly this much on one side. */
export function setGap(plan: Plan, id: string, side: keyof Gaps, value: number): Plan {
  const rect = rectIn(plan, id);
  if (!rect) return plan;
  const by = value - gapsOf(plan, id)[side];
  return moveTo(plan, id, { x: rect.x + (side === "left" ? by : side === "right" ? -by : 0), y: rect.y + (side === "up" ? by : side === "down" ? -by : 0) });
}

/* The room itself. */

/** What stood against the right or the near wall goes with it. Nothing is squeezed in: what no longer fits is reported. */
export function resizeRoom(plan: Plan, axis: "width" | "length" | "height", value: number): Plan {
  const next = clamp(value, ROOM_LIMITS[axis].min, ROOM_LIMITS[axis].max);
  if (next === plan[axis]) return plan;
  if (axis === "height") return { ...plan, height: next, openings: plan.openings.map((one) => fitOpening({ ...plan, height: next }, one)) };
  const by = next - plan[axis];
  let result: Plan = { ...plan, [axis]: next };
  for (const { id, rect } of bodiesOf(plan)) {
    const held = axis === "width" ? right(rect) === plan.width && rect.x > 0 : bottom(rect) === plan.length && rect.y > 0;
    if (held) result = putAt(result, id, axis === "width" ? { ...rect, x: rect.x + by } : { ...rect, y: rect.y + by });
  }
  return { ...result, openings: result.openings.map((one) => fitOpening(result, one)) };
}

function fitOpening(plan: Plan, opening: Opening): Opening {
  const length = wallLength(plan, opening.wall);
  const width = Math.min(opening.width, length);
  const sill = opening.kind === "door" ? 0 : Math.min(opening.sill, plan.height - OPENING_LIMITS.height.min);
  return { ...opening, width, sill, height: Math.min(opening.height, plan.height - sill), offset: clamp(opening.offset, 0, length - width) };
}

/** The free place on this wall nearest to the wanted one, or null when the wall is full. */
function freeOffset(plan: Plan, wall: number, width: number, wanted: number, but?: string): number | null {
  const length = wallLength(plan, wall);
  if (width > length) return null;
  const others = plan.openings.filter((one) => one.wall === wall && one.id !== but);
  const spots = [clamp(wanted, 0, length - width), 0, length - width, ...others.flatMap((one) => [one.offset - width, one.offset + one.width])];
  return (
    spots
      .filter((spot) => spot >= 0 && spot <= length - width && others.every((one) => spot + width <= one.offset || spot >= one.offset + one.width))
      .sort((a, b) => Math.abs(a - wanted) - Math.abs(b - wanted))[0] ?? null
  );
}

/** Moves or changes a door or a window. It stays on its wall and never lies over another one. */
export function setOpening(plan: Plan, id: string, change: Partial<Omit<Opening, "id" | "kind">>): Plan {
  const old = plan.openings.find((one) => one.id === id);
  if (!old) return plan;
  const wall = change.wall ?? old.wall;
  const wanted = fitOpening(plan, { ...old, ...change, wall });
  const offset = freeOffset(plan, wall, wanted.width, Math.round(wanted.offset), id);
  if (offset === null) return plan;
  return { ...plan, openings: plan.openings.map((one) => (one.id === id ? { ...wanted, offset } : one)) };
}

/** A point of the plan as a place on the nearest wall, for dragging a door or a window along the walls. */
export function openingAt(plan: Plan, width: number, point: { x: number; y: number }): { wall: Wall; offset: number } {
  const wall = wallNear(plan, point, Infinity)!;
  const { x } = toFront(roomRect(plan), turnOf(wall), { ...point, w: 0, h: 0 });
  return { wall, offset: grid(x - width / 2) };
}

const NEW_OPENING = {
  door: { width: 800, height: 2000, sill: 0, swing: "left" },
  window: { width: 1400, height: 1400, sill: 850 },
} as const;

/** Lands on the emptiest wall, the usual one first: a door on the near wall, a window on the far one. */
export function addOpening(plan: Plan, kind: "door" | "window"): { plan: Plan; id: string } | null {
  if (plan.openings.length >= MAX_OPENINGS) return null;
  const id = newId();
  for (const wall of kind === "door" ? [2, 3, 1, 0] : [0, 1, 3, 2]) {
    const width = Math.min(NEW_OPENING[kind].width, wallLength(plan, wall));
    const offset = freeOffset(plan, wall, width, kind === "door" ? 100 : Math.round((wallLength(plan, wall) - width) / 2));
    if (offset === null) continue;
    const height = Math.min(NEW_OPENING[kind].height, plan.height - NEW_OPENING[kind].sill);
    return { id, plan: { ...plan, openings: [...plan.openings, { ...NEW_OPENING[kind], id, kind, wall, offset, width, height }] } };
  }
  return null;
}

/* Pieces. */

const weight = (problems: Problem[], id: string) => problems.reduce((sum, problem) => sum + (problem.bodies.includes(id) ? (problem.level === "error" ? 1000 : 1) : problem.level === "error" ? 0 : 0.1), 0);

/** The best place for a piece at the walls: in a corner or next to a neighbour, out of everybody's way. */
export function settle(plan: Plan, id: string): Plan {
  const item = plan.items.find((one) => one.id === id);
  const taken = plan.taken.find((one) => one.id === id);
  if (!item && !taken) return plan;
  const others = bodiesOf(plan).filter((body) => body.id !== id);
  const room = roomRect(plan);
  let best: { plan: Plan; cost: number } | null = null;
  for (const turn of [0, 270, 90, 180] as const) {
    const base = item ? { ...plan, items: plan.items.map((one) => (one.id === id ? { ...one, turn } : one)) } : plan;
    const rect = rectIn(base, id)!;
    const length = wallLength(plan, turn / 90);
    const { w, h } = turn % 180 === 0 ? rect : { w: rect.h, h: rect.w };
    if (w > length) continue;
    const spots = new Set([0, length - w, grid((length - w) / 2)]);
    for (const thing of [...others.map((other) => toFront(room, turn, other.rect)), ...plan.openings.filter((one) => one.wall === turn / 90).map((one) => ({ x: one.offset, w: one.width }))])
      for (const spot of [thing.x - w, thing.x + thing.w]) spots.add(spot);
    for (let spot = 100; spot < length - w; spot += 200) spots.add(spot);
    for (const spot of spots) {
      if (spot < 0 || spot > length - w) continue;
      const { x, y } = fromFront(room, turn, { x: spot, y: 0, w, h });
      const next = moveTo(base, id, { x, y });
      const cost = weight(problemsOf(next, { ways: false }), id);
      if (best && cost >= best.cost) continue;
      const full = cost + weight(problemsOf(next).filter(({ code }) => code === "passage"), id);
      if (!best || full < best.cost) best = { plan: next, cost: full };
      if (full === 0) return next;
    }
  }
  return best?.plan ?? plan;
}

/** "Shkaf", then "Shkaf 2". */
export function freshName(plan: Plan, name: string): string {
  const names = new Set([...plan.items, ...plan.taken].map((one) => one.name));
  if (!names.has(name)) return name;
  let n = 2;
  while (names.has(`${name} ${n}`)) n++;
  return `${name} ${n}`;
}

export function addItem(plan: Plan, name: string, { spec, selection }: Design): { plan: Plan; id: string } | null {
  if (plan.items.length >= MAX_ITEMS || !builtOf({ spec, selection }).ok) return null;
  const id = newId();
  const middle = { x: Math.round(plan.width / 2), y: Math.round(plan.length / 2) };
  return { id, plan: settle({ ...plan, items: [...plan.items, { id, name: freshName(plan, name), spec, selection, ...middle, turn: 0 }] }, id) };
}

export function addTaken(plan: Plan, name: string, size: Pick<Taken, "width" | "depth" | "height">): { plan: Plan; id: string } | null {
  if (plan.taken.length >= MAX_ITEMS) return null;
  const id = newId();
  const middle = { x: Math.round(plan.width / 2), y: Math.round(plan.length / 2) };
  return { id, plan: settle({ ...plan, taken: [...plan.taken, { id, name: freshName(plan, name), ...size, ...middle }] }, id) };
}

export function resizeTaken(plan: Plan, id: string, axis: "width" | "depth" | "height", value: number): Plan {
  const { min, max } = TAKEN_LIMITS[axis];
  const old = rectIn(plan, id);
  const next = { ...plan, taken: plan.taken.map((one) => (one.id === id ? { ...one, [axis]: clamp(value, min, max) } : one)) };
  // Its far left corner stays, like a piece that is measured from the corner.
  return old ? moveTo(putAt(next, id, { ...rectIn(next, id)!, x: old.x, y: old.y }), id, old) : plan;
}

/** Came back from the constructor in another size: the back stays where it was, so does the left end. */
export function replaceDesign(plan: Plan, id: string, { spec, selection }: Design): Plan {
  const item = plan.items.find((one) => one.id === id);
  if (!item || !builtOf({ spec, selection }).ok) return plan;
  const old = itemRect(item);
  const next = { ...plan, items: plan.items.map((one) => (one.id === id ? { ...one, spec, selection } : one)) };
  const { w, d } = extentOf(builtOf({ spec, selection }));
  const front = fromFront(old, item.turn, { x: 0, y: 0, w, h: d });
  // At the end of a wall it grows away from the corner.
  return moveTo(next, id, front);
}

export function remove(plan: Plan, id: string): Plan {
  return { ...plan, items: plan.items.filter((one) => one.id !== id), taken: plan.taken.filter((one) => one.id !== id), openings: plan.openings.filter((one) => one.id !== id) };
}

export function rename(plan: Plan, id: string, name: string): Plan {
  const text = name.trim().slice(0, 80);
  if (text === "") return plan;
  const put = <T extends { id: string; name: string }>(one: T): T => (one.id === id ? { ...one, name: text } : one);
  return { ...plan, items: plan.items.map(put), taken: plan.taken.map(put) };
}

export function copyOf(plan: Plan, id: string): { plan: Plan; id: string } | null {
  const item = plan.items.find((one) => one.id === id);
  if (item) return addItem(plan, item.name.replace(/ \d+$/, ""), item);
  const taken = plan.taken.find((one) => one.id === id);
  return taken ? addTaken(plan, taken.name.replace(/ \d+$/, ""), taken) : null;
}
