import type { DrillHole, FurnitureBuild, HardwareItem, HardwarePlace, HardwareType, Part } from "@/lib/contracts";
import { CAM, HINGE } from "./fasten";

type V = [number, number, number];
const FACES = [["x-", "x+"], ["y-", "y+"], ["z-", "z+"]] as const;

/** Drill for the board under the head and for the board the tip goes into. */
const BITS: Partial<Record<HardwareType, readonly [head: number, tip: number]>> = {
  confirmat: [7, 5],
  dowel: [8, 8],
  "shelf-pin": [5, 5],
  "board-screw": [4, 3],
  "worktop-screw": [4, 3],
  "handle-screw": [5, 5],
  "unit-bolt": [7, 7],
  "wall-bracket-screw": [6, 6],
};
/** Screws of fittings only get a mark that keeps them from wandering. */
const PILOT = 2;
const PILOT_TYPES = new Set<HardwareType>(["hinge-screw", "slide-screw", "rail-holder-screw", "leg-screw"]);

const low = (part: Part): V => [part.x, part.y, part.z];
const high = (part: Part): V => [part.x + part.w, part.y + part.h, part.z + part.d];

/** Straight hole along `axis` from `from` to `to`, where it lies inside `part`. */
function straight(
  part: Part,
  place: HardwarePlace,
  type: HardwareType,
  axis: number,
  from: number,
  to: number,
  centre: V,
  forward: boolean,
  diameter: number,
): DrillHole | null {
  // Most boards are nowhere near the fastener: leave before making anything.
  if (axis !== 0 && (centre[0] <= part.x || centre[0] >= part.x + part.w)) return null;
  if (axis !== 1 && (centre[1] <= part.y || centre[1] >= part.y + part.h)) return null;
  if (axis !== 2 && (centre[2] <= part.z || centre[2] >= part.z + part.d)) return null;
  const [lo, hi] = [low(part), high(part)];
  const [a, b] = [Math.max(from, lo[axis]!), Math.min(to, hi[axis]!)];
  if (b <= a) return null;
  const [opensLow, opensHigh] = [a === lo[axis], b === hi[axis]];
  const through = opensLow && opensHigh;
  const side = through ? (forward ? 0 : 1) : opensLow ? 0 : 1;
  const at: V = [...centre];
  at[axis] = side === 0 ? lo[axis]! : hi[axis]!;
  return { partId: part.id, placeId: place.id, type, face: FACES[axis]![side]!, at, diameter, depth: b - a, through };
}

function holesOf(item: HardwareItem, place: HardwarePlace, parts: Part[]): DrillHole[] {
  const { type } = item;
  const { box, axis: way, at } = place;
  const axis = way.findIndex((v) => v !== 0);
  const forward = way[axis]! > 0;
  const lo: V = [box.x, box.y, box.z];
  const hi: V = [box.x + box.w, box.y + box.h, box.z + box.d];
  const centre = lo.map((v, i) => (v + hi[i]!) / 2) as V;
  const id = (i: 0 | 1) => (place.joins[i].kind === "part" ? place.joins[i].id : null);
  const own = (partId: string | null) => parts.filter((p) => p.id === partId);

  if (type === "hinge") {
    const cup = own(id(1)).map((door) => straight(door, place, type, 2, at[2], at[2] + HINGE.cupDepth, [...at], true, 2 * HINGE.cupR));
    return cup.filter((h) => h !== null);
  }
  if (type === "cam") {
    // The cam in the face of one board, its bolt through the edge and into the other board.
    const [edge, face] = [own(id(0))[0]!, own(id(1))[0]!];
    const across = lo.findIndex((v, i) => i !== axis && hi[i]! - v === CAM.depth);
    const mid = [...at] as V;
    mid[across] = (low(edge)[across]! + high(edge)[across]!) / 2;
    const seam = forward ? low(face)[axis]! : high(face)[axis]!;
    const [a, b] = forward ? [at[axis]!, seam] : [seam, at[axis]!];
    const [c, d] = forward ? [seam, seam + CAM.bolt] : [seam - CAM.bolt, seam];
    return [
      straight(edge, place, type, across, lo[across]!, hi[across]!, [...at], true, 2 * CAM.r),
      straight(edge, place, type, axis, a, b, mid, forward, 8),
      straight(face, place, type, axis, c, d, mid, forward, 5),
    ].filter((h) => h !== null);
  }
  const pilot = PILOT_TYPES.has(type) || (type === "wall-bracket-screw" && box.d < 10);
  const bits = pilot ? ([PILOT, PILOT] as const) : BITS[type];
  if (!bits) return [];
  const tip = place.joins[1].kind === "part" ? place.joins[1].id : null;
  const holes: DrillHole[] = [];
  for (const part of parts) {
    const hole = straight(part, place, type, axis, lo[axis]!, hi[axis]!, centre, forward, bits[tip === part.id ? 1 : 0]);
    if (hole) holes.push(hole);
  }
  return holes;
}

const cache = new WeakMap<FurnitureBuild, DrillHole[]>();

/** Every hole follows from a fastener. Nails are driven without drilling. */
export function drillHoles(build: FurnitureBuild, partId?: string): DrillHole[] {
  let holes = cache.get(build);
  if (!holes) {
    holes = build.hardwareItems.flatMap((item) => item.places.flatMap((place) => holesOf(item, place, build.parts)));
    cache.set(build, holes);
  }
  return partId === undefined ? holes : holes.filter((hole) => hole.partId === partId);
}

export interface DrillGroup {
  /** Boards drilled exactly alike. */
  partIds: string[];
  /** Boards drilled as the mirror image: same drawing, turned over. */
  mirrored: string[];
  /** Holes of the first board. */
  holes: DrillHole[];
}

/**
 * Boards with one number have one size, but may be drilled differently: a left
 * and a right door, a drawer side on the left and on the right. This sorts
 * them by hole pattern. One group: one drawing is enough.
 */
export function drillGroups(build: FurnitureBuild, partIds: string[]): DrillGroup[] {
  const groups = new Map<string, DrillGroup>();
  for (const id of partIds) {
    const part = build.parts.find((p) => p.id === id);
    if (!part) continue;
    const holes = drillHoles(build, id);
    const plain = pattern(part, holes, null);
    const known = groups.get(plain);
    if (known) {
      known.partIds.push(id);
      continue;
    }
    const turned = [0, 1, 2].map((axis) => groups.get(pattern(part, holes, axis))).find((g) => g !== undefined);
    if (turned) turned.mirrored.push(id);
    else groups.set(plain, { partIds: [id], mirrored: [], holes });
  }
  return [...groups.values()];
}

/** Hole pattern in the axes of the board itself, optionally mirrored along one of them. */
function pattern(part: Part, holes: DrillHole[], mirror: number | null): string {
  const lo = low(part);
  const size: V = [part.w, part.h, part.d];
  return holes
    .map(({ face, at, diameter, depth, through }) => {
      const local = at.map((v, i) => (i === mirror ? size[i]! - (v - lo[i]!) : v - lo[i]!));
      const axis = "xyz".indexOf(face[0]!);
      const side = axis === mirror ? (face[1] === "-" ? "+" : "-") : face[1];
      // A through hole is the same hole from both sides.
      const where = through ? local.map((v, i) => (i === axis ? "*" : v)).join() : `${side}${local.join()}`;
      return `${axis}|${where}|${diameter}|${depth}`;
    })
    .sort()
    .join(";");
}
