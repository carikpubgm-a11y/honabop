import type { RoomInput } from "@/lib/contracts";
import { checkFit } from "@/lib/engine";
import type { Opening, Plan } from "@/lib/projects";
import {
  alongWall, bodiesOf, bottom, builtOf, common, extentOf, fromFront, hits, leafAt, right, roomRect, sweeps, swingOf, toFront, turnOf, wallLength,
  type Body, type Rect,
} from "./geometry";
import { widestWays, type Edge } from "./reach";

/** Free width a grown-up walks through without turning sideways. */
export const PASSAGE_MM = 600;
/** Things closer to a window than this stand in front of it. */
const AT_WINDOW_MM = 300;
/** Whatever hangs higher than this is over the head. */
const HEAD_MM = 2000;

export type ProblemCode = "overlap" | "outside" | "door" | "too-high" | "window" | "front" | "passage" | "openings";
export interface Problem {
  code: ProblemCode;
  level: "error" | "warning";
  /** Ids of the pieces it is about, the one to move first. */
  bodies: string[];
  opening?: string;
  /** Where in the plan, null for a problem of height. */
  area: Rect | null;
  /** What there is and what is needed, mm. */
  has?: number;
  needs?: number;
  /** The engine's own words. */
  text?: string;
  /** The shortest way to clear it, in the plan. */
  shift?: { side: "up" | "right" | "down" | "left"; by: number };
  /** The piece to move, when it is not the first one. */
  mover?: string;
}

const sameHeight = (a: Pick<Body, "low" | "high">, b: Pick<Body, "low" | "high">) => a.low < b.high && b.low < a.high;

export function overlaps(bodies: Body[]): Problem[] {
  const list: Problem[] = [];
  bodies.forEach((a, i) => {
    for (const b of bodies.slice(i + 1)) {
      const area = common(a.rect, b.rect);
      if (area && sameHeight(a, b)) list.push({ code: "overlap", level: "error", bodies: [b.id, a.id], area, has: Math.min(area.w, area.h) });
    }
  });
  return list;
}

/** How far a rectangle reaches out of the room, 0 when it is inside. */
export const outBy = (room: Rect, r: Rect) => Math.max(0, room.x - r.x, room.y - r.y, right(r) - right(room), bottom(r) - bottom(room));

/** The place a door needs: its leaf, or the step in front of it when it opens outwards. */
export function doorZone(plan: Plan, door: Opening) {
  const swing = swingOf(door);
  return swing === "out" ? ({ kind: "step", rect: { x: door.offset, y: 0, w: door.width, h: PASSAGE_MM } } as const) : ({ kind: "leaf", leaf: leafAt(door.offset, 0, door.width, swing) } as const);
}

function atOpening(plan: Plan, opening: Opening, body: Body): Problem | null {
  const room = roomRect(plan);
  const turn = turnOf(opening.wall);
  const rect = toFront(room, turn, body.rect);
  const back = (area: Rect) => fromFront(room, turn, area);
  if (opening.kind === "door") {
    if (body.low >= opening.height) return null;
    const zone = doorZone(plan, opening);
    const area = zone.kind === "leaf" ? sweeps(zone.leaf, rect) : common(rect, zone.rect);
    return area && { code: "door", level: "error", bodies: [body.id], opening: opening.id, area: back(area), has: Math.max(0, rect.y), needs: opening.width };
  }
  if (rect.y >= AT_WINDOW_MM || bottom(rect) <= 0) return null;
  const pane = { x: opening.offset, w: opening.width };
  const [low, high] = [opening.sill, opening.sill + opening.height];
  // Board by board: a kitchen leaves the window free between its two rows.
  const boards: { x: number; w: number }[] = body.item
    ? builtOf(body.item)
        .parts.filter((part) => part.y < high && part.y + part.h > low)
        .map((part) => toFront(room, turn, fromFront(body.rect, body.item!.turn, { x: part.x, y: part.z, w: part.w, h: part.d })))
    : body.high > low
      ? [rect]
      : [];
  const covered = boards.flatMap((board) => {
    const from = Math.max(board.x, pane.x);
    const to = Math.min(board.x + board.w, pane.x + pane.w);
    return to > from ? [[from, to] as const] : [];
  });
  if (covered.length === 0) return null;
  const from = Math.min(...covered.map(([a]) => a));
  const to = Math.max(...covered.map(([, b]) => b));
  return { code: "window", level: "warning", bodies: [body.id], opening: opening.id, area: back({ x: from, y: Math.max(0, rect.y), w: to - from, h: Math.min(rect.h, 200) }), has: to - from, needs: opening.width };
}

/** The least a piece has to be moved for the door to open, or null when it would only run into something else. */
function wayOut(plan: Plan, door: Opening, body: Body, others: Body[]): Problem["shift"] {
  const room = roomRect(plan);
  const ways = [["left", -1, 0], ["right", 1, 0], ["up", 0, -1], ["down", 0, 1]] as const;
  for (let by = 10; by <= Math.max(room.w, room.h); by += 10)
    for (const [side, x, y] of ways) {
      const moved = { ...body, rect: { ...body.rect, x: body.rect.x + x * by, y: body.rect.y + y * by } };
      if (outBy(room, moved.rect) > 0 || atOpening(plan, door, moved) || others.some((other) => hits(other.rect, moved.rect) && sameHeight(other, moved))) continue;
      return { side, by };
    }
  return undefined;
}

/** Doors and drawers of a piece need room in front of it. The tightest place counts. */
export function frontProblem(plan: Plan, body: Body, others: Body[]): Problem | null {
  if (!body.item) return null;
  const { item, rect } = body;
  const build = builtOf(item);
  const near = others.map((other) => ({ ...other, rect: toFront(rect, item.turn, other.rect) }));
  const wall = bottom(toFront(rect, item.turn, roomRect(plan)));
  const pull = Math.max(0, ...build.parts.filter((part) => part.name === "drawer-side").map((part) => part.d));
  let worst: { has: number; needs: number; area: Rect } | null = null;
  const note = (has: number, needs: number, area: Rect) => {
    if (!worst || needs - has > worst.needs - worst.has) worst = { has, needs, area };
  };
  for (const part of build.parts) {
    const drawer = part.name === "drawer-front";
    if (!drawer && part.name !== "door") continue;
    const front = part.z + part.d;
    const needs = drawer ? pull : part.w;
    const zone: Rect = { x: part.x, y: front, w: part.w, h: needs };
    const leaf = leafAt(part.x, front, part.w, part.hinge ?? "left");
    if (wall < front + needs) note(Math.max(0, wall - front), needs, { ...zone, h: Math.max(1, wall - front) });
    for (const other of near) {
      if (other.low >= part.y + part.h || other.high <= part.y) continue;
      const hit = drawer ? common(other.rect, zone) : sweeps(leaf, other.rect);
      if (hit) note(Math.max(0, hit.y - front), needs, { x: part.x, y: front, w: part.w, h: Math.max(1, hit.y - front) });
    }
  }
  // Set in `note`, which the compiler does not follow.
  const found = worst as { has: number; needs: number; area: Rect } | null;
  return found && { code: "front", level: "warning", bodies: [body.id], area: fromFront(rect, item.turn, found.area), has: found.has, needs: found.needs };
}

/** One side of a rectangle as a segment to stand at, by the wall it looks to. */
function sideOf(r: Rect, side: 0 | 1 | 2 | 3): Edge {
  if (side === 0) return { axis: "x", from: r.x, to: right(r), at: r.y, out: -1 };
  if (side === 1) return { axis: "y", from: r.y, to: bottom(r), at: right(r), out: 1 };
  if (side === 2) return { axis: "x", from: r.x, to: right(r), at: bottom(r), out: 1 };
  return { axis: "y", from: r.y, to: bottom(r), at: r.x, out: -1 };
}
/** The side a piece is used from. A bed or a table is used from any side. */
const frontsOf = ({ rect, item }: Body): Edge[] => (item ? [sideOf(rect, ((item.turn / 90 + 2) % 4) as 0 | 1 | 2 | 3)] : ([0, 1, 2, 3] as const).map((side) => sideOf(rect, side)));

/** The gap that decides: between two things, or a thing and a wall, exactly this far apart. */
function tightSpot(plan: Plan, bodies: Body[], goal: Body, width: number): { rect: Rect; by: Body[] } | null {
  const room = roomRect(plan);
  const far = 100;
  const walls: Rect[] = [
    { x: -far, y: -far, w: room.w + 2 * far, h: far }, { x: room.w, y: -far, w: far, h: room.h + 2 * far },
    { x: -far, y: room.h, w: room.w + 2 * far, h: far }, { x: -far, y: -far, w: far, h: room.h + 2 * far },
  ];
  const all = [...bodies.map(({ rect }) => rect), ...walls];
  const middle = { x: goal.rect.x + goal.rect.w / 2, y: goal.rect.y + goal.rect.h / 2 };
  let best: { rect: Rect; away: number; by: Body[] } | null = null;
  for (let i = 0; i < bodies.length; i++)
    for (let k = i + 1; k < all.length; k++) {
      const [a, b] = [all[i]!, all[k]!];
      const x0 = Math.min(right(a), right(b));
      const x1 = Math.max(a.x, b.x);
      const y0 = Math.min(bottom(a), bottom(b));
      const y1 = Math.max(a.y, b.y);
      const [gapX, gapY] = [x1 - x0, y1 - y0];
      if (Math.max(gapX, gapY) !== width) continue;
      const rect = common({ x: Math.min(x0, x1), y: Math.min(y0, y1), w: Math.abs(gapX), h: Math.abs(gapY) }, room);
      if (!rect) continue;
      const away = Math.hypot(rect.x + rect.w / 2 - middle.x, rect.y + rect.h / 2 - middle.y);
      if (!best || away < best.away) best = { rect, away, by: [bodies[i]!, ...(k < bodies.length ? [bodies[k]!] : [])] };
    }
  return best;
}

export function wayProblems(plan: Plan, bodies: Body[], skip: ReadonlySet<string>): Problem[] {
  const room = roomRect(plan);
  const doors = plan.openings
    .filter(({ kind }) => kind === "door")
    .map(({ wall, offset, width }) => sideOf(alongWall(plan, wall, offset, width, 0), ((wall + 2) % 4) as 0 | 1 | 2 | 3));
  if (doors.length === 0) return [];
  const goals = bodies.filter(({ id, low }) => !skip.has(id) && low < HEAD_MM);
  const things = bodies.filter(({ low }) => low < HEAD_MM).flatMap(({ rect }) => common(rect, room) ?? []);
  const ways = widestWays(room, things, doors, goals.map(frontsOf), PASSAGE_MM);
  const list: Problem[] = [];
  goals.forEach((goal, i) => {
    const has = ways[i]!;
    if (has >= PASSAGE_MM) return;
    const spot = tightSpot(plan, bodies, goal, has);
    // One narrow place may cut off half of the room: it is one problem, not one for every piece behind it.
    const same = list.find((other) => other.has === has && (has === 0 || JSON.stringify(other.area) === JSON.stringify(spot?.rect ?? null)));
    if (same) return void same.bodies.push(goal.id);
    list.push({ code: "passage", level: "warning", bodies: [goal.id], area: spot?.rect ?? null, has, needs: PASSAGE_MM, mover: (spot?.by.find(({ id }) => id !== goal.id) ?? goal).id });
  });
  return list;
}

/** The engine knows whether a piece fits under this ceiling and can be raised in this room. */
function heightProblem(plan: Plan, body: Body): Problem | null {
  if (!body.item) return body.high > plan.height ? { code: "too-high", level: "error", bodies: [body.id], area: null, has: plan.height, needs: body.high } : null;
  const { spec } = builtOf(body.item);
  const wide = (v: number) => Math.min(10_000, v);
  const along = wide(Math.max(plan.width, plan.length));
  const place: RoomInput = {
    widths: [along, along, along],
    heights: [plan.height, plan.height, plan.height],
    depth: wide(Math.max(plan.width, plan.length)),
    ceiling: plan.height,
    mount: spec.mount,
    sections: ["shelves"],
    doors: true,
  };
  const issue = checkFit(place, spec).errors.find(({ field }) => field === "height" || field === "ceiling");
  if (issue) return { code: "too-high", level: "error", bodies: [body.id], area: null, has: plan.height, needs: body.high, text: [issue.message, issue.fix].filter(Boolean).join(". ") };
  return extentOf(builtOf(body.item)).high > plan.height ? { code: "too-high", level: "error", bodies: [body.id], area: null, has: plan.height, needs: body.high } : null;
}

export function openingProblems(plan: Plan): Problem[] {
  return plan.openings.flatMap((a, i): Problem[] => {
    const length = wallLength(plan, a.wall);
    const clash = plan.openings.slice(i + 1).find((b) => b.wall === a.wall && a.offset < b.offset + b.width && b.offset < a.offset + a.width);
    if (!clash && a.offset + a.width <= length) return [];
    return [{ code: "openings", level: "error", bodies: [], opening: a.id, area: alongWall(plan, a.wall, a.offset, a.width, 100) }];
  });
}

/** Everything wrong with the plan, the worst first. `only`: the way from the door is left out, it takes the longest. */
export function problemsOf(plan: Plan, options: { ways?: boolean } = {}): Problem[] {
  const bodies = bodiesOf(plan);
  const room = roomRect(plan);
  const outside = bodies.flatMap(({ id, rect }): Problem[] => {
    const has = outBy(room, rect);
    return has > 0 ? [{ code: "outside", level: "error", bodies: [id], area: rect, has }] : [];
  });
  const errors: Problem[] = [
    ...outside,
    ...overlaps(bodies),
    ...openingProblems(plan),
    ...bodies.flatMap((body) => plan.openings.filter(({ kind }) => kind === "door").flatMap((door) => {
      const problem = atOpening(plan, door, body);
      return problem ? { ...problem, shift: wayOut(plan, door, body, bodies.filter((other) => other !== body)) } : [];
    })),
    ...bodies.flatMap((body) => heightProblem(plan, body) ?? []),
  ];
  const broken = new Set(errors.flatMap((problem) => (problem.code === "too-high" ? [] : problem.bodies)));
  const front = bodies.flatMap((body) => {
    if (broken.has(body.id)) return [];
    return frontProblem(plan, body, bodies.filter((other) => other !== body && !hits(other.rect, body.rect))) ?? [];
  });
  const shut = errors.some(({ code }) => code === "door");
  // Said once: where a door cannot open nobody walks either.
  const said = new Set([...broken, ...front.flatMap((problem) => problem.bodies)]);
  return [
    ...errors,
    ...front,
    ...(options.ways === false || shut ? [] : wayProblems(plan, bodies, said)),
    ...bodies.flatMap((body) => plan.openings.filter(({ kind }) => kind === "window").flatMap((window) => atOpening(plan, window, body) ?? [])),
  ];
}
