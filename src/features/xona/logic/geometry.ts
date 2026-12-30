import type { Design, FurnitureBuild, FurnitureSpec, Part } from "@/lib/contracts";
import { appliancesOf, buildFurniture, specForSelection } from "@/lib/engine";
import { t } from "@/lib/i18n";
import type { Opening, Plan, PlanItem, Taken } from "@/lib/projects";

/**
 * The plan from above, whole millimetres. x runs from the left wall to the
 * right one, y from the far wall to the near one. A piece turned by 0 has its
 * back to the far wall and looks at the near one; every quarter turn is
 * clockwise as seen from above, so `turn / 90` is the wall behind its back.
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export type Turn = PlanItem["turn"];
export type Wall = 0 | 1 | 2 | 3;
export const TURNS: readonly Turn[] = [0, 90, 180, 270];

export const right = (r: Rect) => r.x + r.w;
export const bottom = (r: Rect) => r.y + r.h;
export const hits = (a: Rect, b: Rect) => a.x < right(b) && b.x < right(a) && a.y < bottom(b) && b.y < bottom(a);
/** The part of `a` that lies in `b`, or null when they do not overlap. */
export function common(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(right(a), right(b)) - x;
  const h = Math.min(bottom(a), bottom(b)) - y;
  return w > 0 && h > 0 ? { x, y, w, h } : null;
}
export const roomRect = (plan: Pick<Plan, "width" | "length">): Rect => ({ x: 0, y: 0, w: plan.width, h: plan.length });

/** A rectangle seen from the front of `frame` (x to the right, y away from its back) as it lies in the plan. */
export function fromFront(frame: Rect, turn: Turn, { x, y, w, h }: Rect): Rect {
  switch (turn) {
    case 0:
      return { x: frame.x + x, y: frame.y + y, w, h };
    case 90:
      return { x: right(frame) - y - h, y: frame.y + x, w: h, h: w };
    case 180:
      return { x: right(frame) - x - w, y: bottom(frame) - y - h, w, h };
    case 270:
      return { x: frame.x + y, y: bottom(frame) - x - w, w: h, h: w };
  }
}
/** The other way round. */
export function toFront(frame: Rect, turn: Turn, { x, y, w, h }: Rect): Rect {
  switch (turn) {
    case 0:
      return { x: x - frame.x, y: y - frame.y, w, h };
    case 90:
      return { x: y - frame.y, y: right(frame) - x - w, w: h, h: w };
    case 180:
      return { x: right(frame) - x - w, y: bottom(frame) - y - h, w, h };
    case 270:
      return { x: bottom(frame) - y - h, y: x - frame.x, w: h, h: w };
  }
}

/* Furniture as the engine makes it in the chosen variant. */

const builds = new WeakMap<FurnitureSpec, Map<string, FurnitureBuild>>();
export function builtOf({ spec, selection }: Design): FurnitureBuild {
  let own = builds.get(spec);
  if (!own) builds.set(spec, (own = new Map()));
  const key = `${selection.tier}-${selection.variant}`;
  let build = own.get(key);
  if (!build) own.set(key, (build = buildFurniture(specForSelection(spec, selection))));
  return build;
}

export interface Extent {
  /** Left to right and back to front, seen from the front. */
  w: number;
  d: number;
  /** Lowest and highest point, from the floor. */
  low: number;
  high: number;
}
const extents = new WeakMap<FurnitureBuild, Extent>();
/** Outer size from the boards themselves. What stands on it, like a screen, counts for the height. */
export function extentOf(build: FurnitureBuild): Extent {
  let extent = extents.get(build);
  if (!extent) {
    const max = (of: (part: Pick<Part, "x" | "y" | "z" | "w" | "h" | "d">) => number, list: Pick<Part, "x" | "y" | "z" | "w" | "h" | "d">[] = build.parts) => Math.max(...list.map(of));
    const legs = build.hardwareItems.some(({ type }) => type === "leg");
    extent = {
      w: max((p) => p.x + p.w),
      d: max((p) => p.z + p.d),
      low: legs ? 0 : Math.min(...build.parts.map((p) => p.y)),
      high: max((p) => p.y + p.h, [...build.parts, ...appliancesOf(build)]),
    };
    extents.set(build, extent);
  }
  return extent;
}

/** `x`, `y` of the contract are the middle; for an odd size the middle is half a millimetre further on. */
export const middleOf = ({ x, y, w, h }: Rect) => ({ x: x + Math.floor(w / 2), y: y + Math.floor(h / 2) });
const around = (x: number, y: number, w: number, h: number): Rect => ({ x: x - Math.floor(w / 2), y: y - Math.floor(h / 2), w, h });

/** Two pillows at the end of a bed that stands at a wall, or none when it is too small for them. */
export function pillowsOf(plan: Plan, rect: Rect): Rect[] {
  const along = rect.h >= rect.w ? "y" : "x";
  const [wide, long] = along === "y" ? [rect.w, rect.h] : [rect.h, rect.w];
  if (wide < 700 || long < 1500) return [];
  const [near, far] = along === "y" ? [rect.y, plan.length - bottom(rect)] : [rect.x, plan.width - right(rect)];
  const [deep, edge, between] = [Math.round(long * 0.17), 90, 70];
  const count = wide >= 1300 ? 2 : 1;
  const size = (wide - 2 * edge - (count - 1) * between) / count;
  return Array.from({ length: count }, (_, i) => {
    const across = edge + i * (size + between);
    const from = far <= 150 && near > 150 ? long - edge - deep : edge;
    return along === "y" ? { x: rect.x + across, y: rect.y + from, w: size, h: deep } : { x: rect.x + from, y: rect.y + across, w: deep, h: size };
  });
}
/** The blanket of a bed from its pillows down, and the part of it that is folded back. */
export function blanketOf(plan: Plan, rect: Rect): { cover: Rect; fold: Rect } | null {
  const [pillow] = pillowsOf(plan, rect);
  if (!pillow) return null;
  const [gap, folded] = [40, 230];
  if (rect.h >= rect.w) {
    const atTop = pillow.y - rect.y < rect.h / 2;
    const h = atTop ? bottom(rect) - bottom(pillow) - gap : pillow.y - rect.y - gap;
    const y = atTop ? bottom(pillow) + gap : rect.y;
    return { cover: { x: rect.x, y, w: rect.w, h }, fold: { x: rect.x, y: atTop ? y : y + h - folded, w: rect.w, h: folded } };
  }
  const atLeft = pillow.x - rect.x < rect.w / 2;
  const w = atLeft ? right(rect) - right(pillow) - gap : pillow.x - rect.x - gap;
  const x = atLeft ? right(pillow) + gap : rect.x;
  return { cover: { x, y: rect.y, w, h: rect.h }, fold: { x: atLeft ? x : x + w - folded, y: rect.y, w: folded, h: rect.h } };
}
/** Only the size of an own thing is known, but a bed has a mattress and pillows. */
const LOW_MM = 300;
export interface Sofa { back: Rect; arms: Rect[]; cushions: Rect[] }
/** A sofa has its back to the nearer wall behind its long side. */
export function sofaOf(plan: Plan, { item, name, high, rect }: Pick<Body, "item" | "name" | "high" | "rect">): Sofa | null {
  if (item || name !== t.xona.taken.kinds.sofa || high < LOW_MM) return null;
  const upright = rect.h >= rect.w;
  const [long, deep] = upright ? [rect.h, rect.w] : [rect.w, rect.h];
  if (long < 1000 || deep < 500) return null;
  const last = upright ? plan.width - right(rect) < rect.x : plan.length - bottom(rect) < rect.y;
  /** `along` the back from one end, `away` from the back. */
  const put = (along: number, away: number, l: number, d: number): Rect => {
    const across = last ? deep - away - d : away;
    return upright ? { x: rect.x + across, y: rect.y + along, w: d, h: l } : { x: rect.x + along, y: rect.y + across, w: l, h: d };
  };
  const [back, arm] = [Math.round(deep * 0.24), 150];
  const count = long >= 1900 ? 3 : 2;
  const size = (long - 2 * arm) / count;
  return {
    back: put(0, 0, long, back),
    arms: [put(0, back, arm, deep - back), put(long - arm, back, arm, deep - back)],
    cushions: Array.from({ length: count }, (_, i) => put(arm + i * size, back, size, deep - back)),
  };
}
export const isBed = ({ item, name, high }: Pick<Body, "item" | "name" | "high">) => !item && name === t.xona.taken.kinds.bed && high >= LOW_MM;

export function itemRect(item: PlanItem): Rect {
  const { w, d } = extentOf(builtOf(item));
  return item.turn % 180 === 0 ? around(item.x, item.y, w, d) : around(item.x, item.y, d, w);
}
export const takenRect = ({ x, y, width, depth }: Taken): Rect => around(x, y, width, depth);

/** Anything that stands in the room. */
export interface Body {
  id: string;
  name: string;
  rect: Rect;
  low: number;
  high: number;
  item: PlanItem | null;
}
export function bodiesOf(plan: Plan): Body[] {
  return [
    ...plan.items.map((item): Body => {
      const { low, high } = extentOf(builtOf(item));
      return { id: item.id, name: item.name, rect: itemRect(item), low, high, item };
    }),
    ...plan.taken.map((taken): Body => ({ id: taken.id, name: taken.name, rect: takenRect(taken), low: 0, high: taken.height, item: null })),
  ];
}

/* Walls, doors and windows. */

export const turnOf = (wall: number) => (wall * 90) as Turn;
export const wallLength = (plan: Pick<Plan, "width" | "length">, wall: number) => (wall % 2 === 0 ? plan.width : plan.length);
/** A place along a wall, `depth` into the room. */
export const alongWall = (plan: Pick<Plan, "width" | "length">, wall: number, offset: number, width: number, depth: number): Rect =>
  fromFront(roomRect(plan), turnOf(wall), { x: offset, y: 0, w: width, h: depth });

export const swingOf = (door: Opening) => door.swing ?? "left";
/** The quarter circle a leaf sweeps, seen from the wall or the front it hangs on. */
export interface Leaf {
  square: Rect;
  hinge: { x: number; y: number };
  radius: number;
}
export const leafAt = (x: number, y: number, radius: number, hinge: "left" | "right"): Leaf => ({
  square: { x, y, w: radius, h: radius },
  hinge: { x: hinge === "left" ? x : x + radius, y },
  radius,
});
/** What of `rect` the leaf would hit, in the same axes as the leaf. */
export function sweeps({ square, hinge, radius }: Leaf, rect: Rect): Rect | null {
  const inside = common(rect, square);
  if (!inside) return null;
  const dx = Math.max(inside.x - hinge.x, 0, hinge.x - right(inside));
  const dy = Math.max(inside.y - hinge.y, 0, hinge.y - bottom(inside));
  return dx * dx + dy * dy < radius * radius ? inside : null;
}

/**
 * How far a door reaches towards something beside it (`flat`) or in front of it, in the plan.
 * The leaf sweeps a quarter circle, so away from the wall it takes less of the width.
 */
export function doorReach(plan: Pick<Plan, "width" | "length">, door: Opening, rect: Rect, flat: boolean, step: number): Rect | null {
  const turn = turnOf(door.wall);
  const back = (zone: Rect) => fromFront(roomRect(plan), turn, zone);
  const { offset, width: radius } = door;
  if (swingOf(door) === "out") return back({ x: offset, y: 0, w: radius, h: step });
  const seen = toFront(roomRect(plan), turn, rect);
  const left = swingOf(door) === "left";
  const beside = flat === (door.wall % 2 === 0);
  const from = beside ? seen.y : left ? seen.x - offset : offset + radius - right(seen);
  const reach = from <= 0 ? radius : from < radius ? Math.ceil(Math.sqrt(radius * radius - from * from)) : 0;
  if (reach === 0) return null;
  return back(beside ? { x: left ? offset : offset + radius - reach, y: 0, w: reach, h: radius } : { x: offset, y: 0, w: radius, h: reach });
}

/** The hinge of a door that opens inwards, the end of its open leaf and the end of its shut one, in the plan. */
export function doorEnds(plan: Pick<Plan, "width" | "length">, door: Opening) {
  const at = (x: number, y: number) => {
    const point = fromFront(roomRect(plan), turnOf(door.wall), { x, y, w: 0, h: 0 });
    return { x: point.x, y: point.y };
  };
  const left = swingOf(door) === "left";
  const hinge = left ? door.offset : door.offset + door.width;
  // Quarter turns keep the direction, so the arc bends the same way at every wall.
  return { hinge: at(hinge, 0), open: at(hinge, door.width), shut: at(left ? door.offset + door.width : door.offset, 0), sweep: left ? 0 : 1 } as const;
}
