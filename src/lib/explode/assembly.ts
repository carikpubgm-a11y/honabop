import { offsetAt, type ExplodePlan, type FurnitureBuild, type Part, type Vec3 } from "@/lib/contracts";

/** Goes in through the open front of a carcass that stands already. */
const FROM_FRONT = new Set<Part["name"]>(["shelf", "rail", "drawer-liner", "drawer-front"]);
const BOX = new Set<Part["name"]>(["drawer-side", "drawer-inner-front", "drawer-back", "drawer-bottom"]);
const UPRIGHT = new Set<Part["name"]>(["side", "divider"]);
/** Out in front of the carcass by this much. */
const CLEAR = 160;
const BESIDE = 20;
/** Boards of a carcass wait this near at most, or the picture is mostly air. */
const NEAR = 260;
const ZERO: Vec3 = [0, 0, 0];

/** Two legs of the way: a drawer box is first closed, then pushed in. */
interface Way {
  first: Vec3;
  second: Vec3;
}

export interface Assembly {
  /**
   * Where a piece is during a step, `t` 1 waiting and 0 in its place.
   * null: it comes in a later step.
   */
  at(id: string, step: number, t: number): Vec3 | null;
  stepOf: ReadonlyMap<string, number>;
}

/**
 * The way together, step by step. In the full view the uprights open sideways
 * and take along what is between them; here they stand, so every piece waits
 * right where it goes in. Carcasses are built apart and then joined.
 */
export function assembly(build: FurnitureBuild, plan: ExplodePlan): Assembly {
  const full = (id: string): Vec3 => plan.moves[id]?.offset ?? ZERO;
  const stepOf = new Map(plan.steps.flatMap((s) => [...s.partIds, ...s.hardware.flatMap((line) => line.placeIds)].map((id) => [id, s.no] as const)));
  const step = (id: string) => stepOf.get(id) ?? 1;
  const unitOf = (p: Part) => p.unit ?? "";
  const units = new Map<string, Part[]>();
  for (const p of build.parts) units.set(unitOf(p), [...(units.get(unitOf(p)) ?? []), p]);

  // Carcasses stand apart until the step that joins them.
  const join = units.size > 1 ? plan.steps.find((s) => s.hardware.some((line) => line.type === "unit-bolt"))?.no : undefined;
  const apart = new Map<string, Vec3>();
  if (join !== undefined)
    for (const [unit, list] of units) {
      const sides = list.filter((p) => p.name === "side").map((p) => full(p.id));
      if (unit === "" || sides.length === 0) continue;
      const xs = sides.map((o) => o[0]);
      apart.set(unit, [(Math.min(...xs) + Math.max(...xs)) / 2, sides[0]![1], 0]);
    }
  const base = (unit: string, no: number, t: number): Vec3 => {
    const shift = apart.get(unit);
    if (!shift || join === undefined || no > join) return ZERO;
    return no < join ? shift : offsetAt({ offset: shift, from: 0, to: 1 }, t);
  };

  const parts = new Map(build.parts.map((p) => [p.id, p]));
  const bottoms = new Map(build.parts.filter((p) => p.name === "drawer-bottom").map((p) => [`${unitOf(p)}/${p.section}/${p.drawer}`, p]));
  const ways = new Map<string, Way>();
  for (const p of build.parts) {
    const own = less(full(p.id), apart.get(unitOf(p)) ?? ZERO);
    const list = units.get(unitOf(p))!;
    const front = Math.max(...list.filter((q) => UPRIGHT.has(q.name)).map((q) => q.z + q.d), p.z);
    const standing = (p.unit === undefined ? build.parts : list).some((q) => UPRIGHT.has(q.name) && step(q.id) < step(p.id));
    const bottom = BOX.has(p.name) ? bottoms.get(`${unitOf(p)}/${p.section}/${p.drawer}`) : undefined;
    // The shelf right above would hide a rail that waits as near as the shelf.
    if (p.name === "rail") ways.set(p.id, straight([0, 0, front * 2 - p.z + CLEAR * 1.5]));
    else if (FROM_FRONT.has(p.name)) ways.set(p.id, straight([0, 0, front - p.z + (p.name === "drawer-front" ? CLEAR * 2 : CLEAR)]));
    else if (bottom) {
      const [x, , z] = less(full(p.id), full(bottom.id));
      // Boxes of the next section are only a board and two runners away.
      ways.set(p.id, { first: [Math.max(-BESIDE, Math.min(BESIDE, x)), own[1], z], second: [0, 0, front - bottom.z + CLEAR * 1.5] });
    } else if (p.name === "door") ways.set(p.id, straight([full(p.id)[0], own[1], own[2]]));
    else if (p.name === "divider" && standing) {
const over = (q: Part) => q.y >= p.y + p.h - 1 && q.x < p.x + p.w && p.x < q.x + q.w && q.z < p.z + p.d && p.z < q.z + q.d;
      const covered = build.parts.some((q) => step(q.id) < step(p.id) && over(q));
      ways.set(p.id, straight(covered ? [0, 0, front - p.z + CLEAR] : [0, CLEAR * 2, 0]));
    } else ways.set(p.id, straight(near(standing && p.name !== "side" ? [0, own[1], own[2]] : own)));
  }

  // A fastener stays as far from its board as in the full view, wherever that board is now.
  const places = new Map(build.hardwareItems.flatMap((item) => item.places.map((place) => [place.id, { item, place }] as const)));
  const carriers = new Map<string, { board: string; own: Vec3 }>();
  for (const [id, { item }] of places) {
    const boards = boardsOf(id).sort((a, b) => far(full(id), full(a)) - far(full(id), full(b)));
    const board = boards[0];
    if (board === undefined) continue;
    const runner = item.type === "slide-pair" ? id : places.get(id)!.place.joins.flatMap((a) => (a.kind === "place" && places.get(a.id)?.item.type === "slide-pair" ? [a.id] : []))[0];
    if (runner) {
      // Runners look out of the opening they belong to, their screws beside them.
      const { box } = places.get(runner)!.place;
      const wall = boardsOf(runner).find((b) => !BOX.has(parts.get(b)!.name))!;
      const front = parts.get(wall)!.z + parts.get(wall)!.d;
      carriers.set(id, { board: wall, own: plus(less(full(id), full(runner)), [0, 0, front - box.z - box.d / 2]) });
      continue;
    }
    const own = less(full(id), full(board));
    // Brackets sit behind the top edge of a standing carcass, where nobody would see them.
    carriers.set(id, { board, own: item.type.startsWith("wall-bracket") ? [own[0], own[1] + CLEAR * 1.5, own[2]] : own });
  }

  const partAt = (p: Part, no: number, t: number): Vec3 => {
    const stand = base(unitOf(p), no, t);
    if (step(p.id) < no) return stand;
    const { first, second } = ways.get(p.id)!;
    return plus(plus(stand, second === ZERO ? offsetAt({ offset: first, from: 0, to: 1 }, t) : offsetAt({ offset: first, from: 0.5, to: 1 }, t)), offsetAt({ offset: second, from: 0, to: 0.5 }, t));
  };
  return {
    stepOf,
    at(id, no, t) {
      if (step(id) > no) return null;
      const part = parts.get(id);
      if (part) return partAt(part, no, t);
      const carrier = carriers.get(id);
      const board = carrier && parts.get(carrier.board);
      if (!board) return ZERO;
      const on = partAt(board, no, t);
      if (step(id) < no) return on;
      return plus(on, offsetAt({ offset: carrier.own, from: ways.get(board.id)!.second === ZERO ? 0 : 0.5, to: 1 }, t));
    },
  };

  /** Boards it touches, through other fasteners if need be: a hinge screw, its hinge, the door. */
  function boardsOf(id: string): string[] {
    const found = new Set<string>();
    const seen = new Set<string>();
    const queue = [id];
    while (queue.length > 0) {
      const next = queue.pop()!;
      if (seen.has(next)) continue;
      seen.add(next);
      for (const anchor of places.get(next)?.place.joins ?? []) {
        if (anchor.kind === "part") found.add(anchor.id);
        else if (anchor.kind === "place") queue.push(anchor.id);
      }
    }
    return [...found];
  }
}

const near = ([x, y, z]: Vec3): Vec3 => {
  const cut = (v: number) => Math.max(-NEAR, Math.min(NEAR, v));
  return [cut(x), cut(y), cut(z)];
};
const straight = (first: Vec3): Way => ({ first, second: ZERO });
const plus = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const less = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const far = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
