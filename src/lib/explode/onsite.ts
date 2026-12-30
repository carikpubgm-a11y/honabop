import type { ExplodePlan, FurnitureBuild, Part, Vec3 } from "@/lib/contracts";
import { assembly, type Assembly } from "./assembly";

/** What holds the furniture to the wall waits this far from its place, mm. */
const DOWN = { "wall-bracket": 60, "wall-bracket-screw": 130 } as const;
const OUT = 170;
/** Under the top nothing is seen from above or from aside: the eye goes down and looks straight in, radians. */
const FROM_BELOW = { yaw: 0.17, pitch: -0.3 } as const;
/** What stands on the bottom is held from under it: seen from above its screws would seem to go into a side. */
const UNDER = { yaw: 0.42, pitch: -0.36 } as const;
/** In front of the wall the eye is as high as that of a person. */
const LEVEL = { yaw: 0.17, pitch: -0.05 } as const;

export interface Onsite extends Assembly {
  /** From where this step is seen, radians. undefined: as always. */
  view(step: number): { yaw: number; pitch: number } | undefined;
}

/**
 * The assembly as it is shown step by step. Two things differ from the bare way together: brackets come from under
 * the top, where they are screwed on, and drawer boxes stand aside until the step that puts them on their runners.
 */
export function onsite(build: FurnitureBuild, plan: ExplodePlan): Onsite {
  const way = assembly(build, plan);
  const holds = new Map<string, "bracket" | "up" | "wall">();
  for (const item of build.hardwareItems)
    for (const { id, joins } of item.places)
      if (item.type === "wall-bracket") holds.set(id, "bracket");
      else if (item.type === "wall-bracket-screw") holds.set(id, joins.some((a) => a.kind === "wall") ? "wall" : "up");

  const below = new Set<number>();
  const level = new Set<number>();
  for (const [id, kind] of holds) (kind === "wall" ? level : below).add(way.stepOf.get(id)!);

  const under = new Set<number>();
  const bottoms = new Set(build.parts.filter((p) => p.name === "bottom").map((p) => p.id));
  for (const { no, hardware } of plan.steps)
    for (const line of hardware.filter((own) => own.type === "confirmat")) {
      const ids = new Set(line.placeIds);
      const places = build.hardwareItems.find((item) => item.key === line.key)!.places.filter((p) => ids.has(p.id));
      if (places.every((p) => Math.abs(p.axis[1]) === 1 && p.joins.some((a) => a.kind === "part" && bottoms.has(a.id)))) under.add(no);
    }

  const away = boxesAside(build, way.stepOf);
  return {
    stepOf: way.stepOf,
    view: (step) => (level.has(step) ? LEVEL : below.has(step) ? FROM_BELOW : under.has(step) ? UNDER : undefined),
    at(id, step, t) {
      const until = away.get(id);
      if (until !== undefined && step > way.stepOf.get(id)! && step < until) return null;
      const own = holds.get(id);
      if (own === undefined || way.stepOf.get(id) !== step) return way.at(id, step, t);
      const home = way.at(id, step, 0);
      if (!home) return null;
      return own === "wall" ? [home[0], home[1], home[2] + OUT * t] : [home[0], home[1] - DOWN[own === "up" ? "wall-bracket-screw" : "wall-bracket"] * t, home[2]];
    },
  };
}

const BOX = new Set<Part["name"]>(["drawer-side", "drawer-inner-front", "drawer-back", "drawer-bottom"]);

/** Boards of drawer boxes, and what is only in them, with the step that puts them in. */
function boxesAside(build: FurnitureBuild, stepOf: ReadonlyMap<string, number>): Map<string, number> {
  const keyOf = (p: Part) => [p.unit, p.section, p.drawer].join("/");
  const fronts = new Map(build.parts.filter((p) => p.name === "drawer-front").map((p) => [keyOf(p), stepOf.get(p.id)!]));
  const away = new Map<string, number>();
  for (const p of build.parts) {
    const until = BOX.has(p.name) ? fronts.get(keyOf(p)) : undefined;
    if (until !== undefined) away.set(p.id, until);
  }
  for (const { places } of build.hardwareItems)
    for (const { id, joins } of places) {
      const own = joins.map((a) => (a.kind === "part" ? away.get(a.id) : undefined));
      if (own.length > 0 && own.every((until) => until !== undefined)) away.set(id, own[0]!);
    }
  return away;
}

/** The same for a few pieces shown alone: from each fitting to the board it holds, where that board is now. */
export function waysAmong(build: FurnitureBuild, together: Assembly, no: number, only: ReadonlySet<string>): [Vec3, Vec3][] {
  return build.hardwareItems.flatMap((item) =>
    item.places.flatMap(({ id, box, joins }): [Vec3, Vec3][] => {
      const board = joins.flatMap((a) => (a.kind === "part" && only.has(a.id) ? [a.id] : []))[0];
      // The middle of a pair of runners is between them: their screws show the way.
      const [now, there] = [only.has(id) && item.type !== "slide-pair" ? together.at(id, no, 1) : null, board ? together.at(board, no, 1) : null];
      if (!now || !there || Math.hypot(now[0] - there[0], now[1] - there[1], now[2] - there[2]) < 60) return [];
      const at = [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2];
      return [[[at[0]! + now[0], at[1]! + now[1], at[2]! + now[2]], [at[0]! + there[0], at[1]! + there[1], at[2]! + there[2]]]];
    }),
  );
}

/** Nearer than this a way ends on a board, mm. */
const TOUCH = 24;

/** Ways of the pieces of a step from where they wait to where they go, as pairs of points. */
export function waysOf(build: FurnitureBuild, plan: ExplodePlan, together: Assembly, no: number, t: number): [Vec3, Vec3][] {
  const fresh = plan.steps[no - 1];
  if (!fresh) return [];
  const out: [Vec3, Vec3][] = [];
  // Where the boards are now: a way that ends in the air, because what it leads to waits as well, says nothing.
  const boards = build.parts.flatMap((p) => {
    const o = together.at(p.id, no, t);
    return o ? [{ id: p.id, lo: [p.x + o[0], p.y + o[1], p.z + o[2]], hi: [p.x + p.w + o[0], p.y + p.h + o[1], p.z + p.d + o[2]] }] : [];
  });
  const meets = (p: Vec3, id: string) => boards.some((own) => own.id !== id && p.every((v, i) => v >= own.lo[i]! - TOUCH && v <= own.hi[i]! + TOUCH));
  const add = (at: Vec3, id: string) => {
    const [now, home] = [together.at(id, no, t), together.at(id, no, 0)];
    if (!now || !home || Math.hypot(now[0] - home[0], now[1] - home[1], now[2] - home[2]) < 40) return;
    if (!meets([at[0] + home[0], at[1] + home[1], at[2] + home[2]], id)) return;
    out.push([[at[0] + now[0], at[1] + now[1], at[2] + now[2]], [at[0] + home[0], at[1] + home[1], at[2] + home[2]]]);
  };
  const ids = new Set(fresh.partIds);
  for (const { id, name, drawer, x, y, z, w, h, d } of build.parts) {
    // The sides of a drawer box first go to its floor, and that has its own lines.
    if (!ids.has(id) || (drawer !== undefined && name !== "drawer-bottom" && name !== "drawer-front")) continue;
    const [now, home] = [together.at(id, no, 1), together.at(id, no, 0)];
    if (!now || !home) continue;
    const move = [0, 1, 2].map((i) => Math.abs(now[i]! - home[i]!));
    const along = move.indexOf(Math.max(...move));
    // Sides stand on what they are screwed to; above there is nothing yet.
    for (const end of name === "side" && along === 0 ? [0] : [0, 1]) {
      const corner = [0, 1, 2].map((i) => (i === along ? 0.5 : end));
      add([x + w * corner[0]!, y + h * corner[1]!, z + d * corner[2]!], id);
    }
  }
  if (fresh.partIds.length > 0) return out;
  const spots = new Map(build.hardwareItems.flatMap((item) => item.places.map(({ id, box }) => [id, [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2] as Vec3] as const)));
  for (const id of fresh.hardware.flatMap((own) => own.placeIds)) add(spots.get(id)!, id);
  return out;
}

/** Only the stretches of a way that nothing stands in front of: a line across a board reads as a crack in it. */
export function openWays([a, b]: [Vec3, Vec3], covered: (p: Vec3) => boolean): [Vec3, Vec3][] {
  const parts = 24;
  const point = (k: number): Vec3 => [a[0] + ((b[0] - a[0]) * k) / parts, a[1] + ((b[1] - a[1]) * k) / parts, a[2] + ((b[2] - a[2]) * k) / parts];
  const out: [Vec3, Vec3][] = [];
  let from: number | null = null;
  for (let k = 0; k <= parts; k++) {
    const open = k < parts && !covered(point(k + 0.5));
    if (open) from ??= k;
    else if (from !== null) {
      out.push([point(from), point(k)]);
      from = null;
    }
  }
  return out;
}
