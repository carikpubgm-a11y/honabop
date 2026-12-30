import {
  MATERIALS,
  kindOf,
  offsetAt,
  type Design,
  type ExplodePlan,
  type Finish,
  type FurnitureBuild,
  type HardwarePlace,
  type HardwareType,
  type MaterialId,
  type Part,
  type RoomStyle,
  type TierSelection,
  type Vec3,
} from "@/lib/contracts";
import { appliancesOf, buildFurniture, drillHoles, materialCutList, numberParts, specForSelection } from "@/lib/engine";
import { cellsOf } from "./cells";
import { corners, frame } from "./camera";
import { dress } from "./dress";
import { random, seedOf, type Random } from "./random";
import type { Box, Camera, Face, RoomStage, Scene, SceneFitting, ScenePiece, Turn } from "./types";

export * from "./types";
export { cellsOf } from "./cells";

export interface Shape {
  /** Pixels of the biggest file. */
  width: number;
  height: number;
  widths: number[];
}

export const SHAPES = {
  wide: { width: 1920, height: 1280, widths: [640, 1280, 1920] },
  screen: { width: 1920, height: 1080, widths: [640, 1280, 1920] },
  phone: { width: 1080, height: 1920, widths: [640, 1080] },
  /** Pictures of samples on a phone. */
  upright: { width: 1080, height: 1350, widths: [640, 1080] },
  square: { width: 1280, height: 1280, widths: [640, 1280] },
} as const satisfies Record<string, Shape>;

interface Common {
  id: string;
  design: Design;
  shape: Shape;
  /** Another number: other clothes, other books, same furniture. */
  seed?: number;
}

/** The build exactly as it is made in this variant. */
export function madeOf({ spec, selection }: Design): FurnitureBuild {
  const build = buildFurniture(specForSelection(spec, selection));
  if (!build.ok) throw new Error(`Cannot be made: ${build.errors.map((issue) => issue.message).join(" ")}`);
  return build;
}

const STILL: Vec3 = [0, 0, 0];

/** Handles follow the front they sit on, everything that holds the furniture together is zinc. */
function finishOf(type: HardwareType, front: Finish): Finish {
  if (type === "handle") return front === "mdf-painted" || front === "veneer-oak" || front === "glass-alu" || front === "mdf-film-matte" ? "metal-light" : "metal-dark";
  if (type === "leg") return "metal-dark";
  if (type === "dowel") return "worktop-oak";
  return "zinc";
}

/** On which narrow sides the edge banding of a part lies. Read from the cut list, placed by where it is seen. */
function bandedFaces(build: FurnitureBuild, selection: TierSelection): Map<string, Face[]> {
  const byId = new Map(build.parts.map((part) => [part.id, part]));
  const faces = new Map<string, Face[]>();
  const axes = ["x", "y", "z"] as const;
  for (const item of materialCutList(build, selection).cutList)
    for (const id of item.partIds) {
      const part = byId.get(id);
      if (!part) continue;
      const size = { x: part.w, y: part.h, z: part.d };
      const thick = axes.reduce((a, b) => (size[a] <= size[b] ? a : b));
      const across = axes.find((axis) => axis !== thick && axis !== part.grain)!;
      const seen = (axis: "x" | "y" | "z"): Face => (part.drawer !== undefined && axis === "y" ? "y+" : axis === "z" ? "z+" : axis === "y" ? "y+" : "x+");
      const list: Face[] = [];
      const put = (axis: "x" | "y" | "z", first: number, second: number) => {
        if (first > 0) list.push(seen(axis));
        if (second > 0) list.push(seen(axis).replace("+", "-") as Face);
      };
      // Edge `a` runs along the grain, so it lies on a side across it.
      put(across, item.edges.a1, item.edges.a2);
      put(part.grain, item.edges.b1, item.edges.b2);
      faces.set(id, list);
    }
  // Worktops are not sawn from a sheet: they are bought in lengths, their front edge comes finished and the open ends are closed with a strip.
  for (const part of build.parts) if (part.name === "worktop" && !faces.get(part.id)?.length) faces.set(part.id, ["z+", "x-", "x+"]);
  return faces;
}

interface Pose {
  offset(id: string): Vec3;
  turn(id: string): Turn | undefined;
}

/** Id of the door a fitting turns with. */
function doorOf(place: HardwarePlace, places: Map<string, HardwarePlace>, parts: Map<string, Part>): string | undefined {
  for (const anchor of place.joins) {
    if (anchor.kind === "part" && parts.get(anchor.id)?.name === "door") return anchor.id;
    // Screws of a handle hold on to the handle, which sits on the door. A screw in the side of the body does not move.
    if (anchor.kind === "place" && !place.joins.some((other) => other.kind === "part")) {
      const next = places.get(anchor.id);
      if (next) return doorOf(next, places, parts);
    }
  }
  return undefined;
}

function furniture(build: FurnitureBuild, selection: TierSelection, pose: Pose): { pieces: ScenePiece[]; fittings: SceneFitting[] } {
  const rows = new Map(numberParts(build, selection).flatMap((row) => row.partIds.map((id) => [id, row] as const)));
  const banded = bandedFaces(build, selection);
  const parts = new Map(build.parts.map((part) => [part.id, part]));
  const pieces = build.parts.map((part): ScenePiece => {
    const row = rows.get(part.id)!;
    const turn = pose.turn(part.id);
    return {
      id: part.id,
      no: row.no,
      name: part.name,
      finish: row.material ?? "metal-light",
      grain: part.grain,
      banded: banded.get(part.id) ?? [],
      x: part.x,
      y: part.y,
      z: part.z,
      w: part.w,
      h: part.h,
      d: part.d,
      offset: pose.offset(part.id),
      ...(turn && { turn }),
    };
  });
  const finishes = new Map(pieces.map((piece) => [piece.id, piece.finish]));
  const places = new Map(build.hardwareItems.flatMap((item) => item.places.map((place) => [place.id, place] as const)));
  const fittings = build.hardwareItems.flatMap((item) =>
    item.places.map((place): SceneFitting => {
      const door = doorOf(place, places, parts);
      const turn = door ? pose.turn(door) : undefined;
      const host = place.joins.find((anchor) => anchor.kind === "part");
      return {
        id: place.id,
        type: item.type,
        size: item.size,
        diameter: item.diameter,
        length: item.length,
        finish: finishOf(item.type, (host?.kind === "part" && finishes.get(host.id)) || "ldsp-white"),
        at: place.at,
        axis: place.axis,
        box: place.box,
        offset: item.type === "handle" && host?.kind === "part" ? before(pose.offset(place.id), pose.offset(host.id)) : pose.offset(place.id),
        ...(turn && { turn }),
      };
    }),
  );
  return { pieces, fittings };
}

/** A handle flies ahead of the front it belongs to, never behind it, where nobody could see it. */
const before = ([x, y, z]: Vec3, front: Vec3): Vec3 => [x, y, front[2] > z ? Math.round((front[2] + front[2] * 0.05) * 100) / 100 : z];

const outside = ({ spec }: FurnitureBuild): Box => ({ x: 0, y: 0, z: 0, w: spec.width, h: spec.height, d: spec.depth });

export interface RoomOptions extends Common {
  room: RoomStyle;
  /** Which doors stand open: none, those of one or some sections, or all. */
  doors?: "closed" | "one" | "some" | "open";
  yaw?: number;
  window?: "left" | "right";
  floor?: RoomStage["floor"];
  /** The clothes are those of a child. */
  child?: boolean;
  /** Share of the width of the picture the furniture takes. */
  fill?: number;
}

/** Furniture standing in a lived-in room. */
export function roomScene(options: RoomOptions): Scene {
  const { id, design, shape, room: style } = options;
  const build = madeOf(design);
  const seed = options.seed ?? seedOf(id);
  const dice = random(seed);
  const { width, height } = build.spec;
  const kind = kindOf(build.spec);
  const side = options.window ?? (dice.chance(0.5) ? "left" : "right");
  // Looking slightly towards the window keeps the light on the fronts.
  const yaw = options.yaw ?? (side === "left" ? 1 : -1) * dice.pick([14, 20, 26]);

  const doors = build.parts.filter((part) => part.name === "door");
  const open = new Set<string>();
  if (options.doors === "open") for (const door of doors) open.add(door.id);
  if (options.doors === "some" || options.doors === "one") {
    // Whole sections, on the far side of the camera: an open leaf then hides nothing.
    const cells = cellsOf(build).filter((cell) => cell.doors.length > 0);
    const starts = [...new Set(cells.sort((a, b) => a.x - b.x).map((cell) => cell.doors.join()))];
    if (yaw < 0) starts.reverse();
    // Never two neighbours: their leaves would meet. A bay with a rail goes first, hanging clothes tell most.
    const hanging = (bay: string) => cells.some((cell) => cell.rail && cell.doors.join() === bay);
    const skip = starts.length > 2 && !hanging(starts[0]!) ? 1 : 0;
    const last = options.doors === "one" ? skip + 1 : Math.max(skip + 1, starts.length - (starts.length > 3 ? 1 : 0));
    for (let i = skip; i < last; i += 2) for (const door of (starts[i] ?? "").split(",")) open.add(door);
    open.delete("");
  }
  // Between walls the outer doors stop at the wall.
  const wall = build.spec.mount === "wall-to-wall";
  const turns = new Map<string, Turn>();
  for (const door of doors) {
    if (!open.has(door.id)) continue;
    const left = (door.hinge ?? "left") === "left";
    const outer = left ? door.x < 20 : door.x + door.w > width - 20;
    turns.set(door.id, { x: left ? door.x : door.x + door.w, z: door.z + door.d, angle: (left ? -1 : 1) * (outer ? (wall ? 90 : 112) : options.doors === "open" ? 88 : 108) });
  }

  const { pieces, fittings } = furniture(build, design.selection, { offset: () => STILL, turn: (partId) => turns.get(partId) });
  const seeThrough = new Set(pieces.filter((piece) => piece.finish === "glass-alu").map((piece) => piece.id));
  const things = dress(build, cellsOf(build), (cell) => cell.doors.every((door) => open.has(door) || seeThrough.has(door)), dice);
  if (options.child) for (const thing of things) if (thing.kind === "clothes") thing.small = true;

  const low = height < 1300;
  const box = outside(build);
  // Room for things standing on low furniture, or a screen on the wall over it.
  const reach = things.filter((thing) => thing.kind === "screen").reduce((most, thing) => Math.max(most, thing.y + thing.h + 120), width <= 600 ? height + 520 : Math.max(height + 800, 1250));
  const framed = low ? { ...box, h: reach } : box;
  const phone = shape.width < shape.height;
  const camera = frame(framed, {
    yaw,
    pitch: 0,
    lens: phone ? 30 : 34,
    aspect: shape.width / shape.height,
    // A phone shows a wide piece cut off at the sides rather than tiny between ceiling and floor.
    fill: options.fill ? { width: options.fill, height: 0.8 } : phone ? { width: low ? 1.12 : 1.3, height: 0.66 } : { width: kind === "kitchen" ? 0.88 : kind === "tv" ? 0.76 : low ? 0.62 : 0.66, height: 0.8 },
    eye: phone ? (low ? 900 : 1080) : low ? 1120 : 1320,
  });
  const floor = (options.floor ?? defaultFloor(kind, dice.chance(0.5)))
    // Beside the narrow picture of a phone they would be cut in half.
    .filter((item) => !phone || (item !== "lamp" && item !== "chair"));
  return {
    id,
    kind,
    size: { w: width, h: height, d: build.spec.depth },
    pieces,
    fittings,
    holes: [],
    things,
    stage: { type: "room", style, niche: build.spec.mount === "wall-to-wall", window: side, floor },
    camera,
    image: { ...shape, samples: 28 },
    seed,
  };
}

function defaultFloor(kind: Scene["kind"], other: boolean): RoomStage["floor"] {
  switch (kind) {
    case "wardrobe":
      return other ? ["rug", "pouf", "plant"] : ["rug", "bench", "basket"];
    case "walk-in":
      return ["rug", "pouf"];
    case "chest":
      return other ? ["rug", "plant", "mirror"] : ["rug", "lamp", "mirror"];
    case "tv":
      return ["rug", "plant", "lamp"];
    case "bookcase":
      return other ? ["rug", "chair", "lamp"] : ["rug", "pouf", "plant"];
    case "desk":
      return ["rug", "chair", "plant"];
    case "kitchen":
    case null:
      return ["rug"];
  }
}

export interface EmberOptions extends Common {
  plan: ExplodePlan;
  /** 0 assembled, 1 completely apart. */
  t: number;
  yaw?: number;
  pitch?: number;
  /** Share of the way the boards fly. The order stays, wide furniture stays bigger in the picture. */
  spread?: Vec3;
  /**
   * Past `from` mm towards the viewer only this share of the way counts, more if the doors would
   * else stand in front of the drawers. The order stays, the gap before the doors shrinks.
   */
  reach?: { from: number; share: number };
  /** Keep the camera of the fully exploded picture, so a sequence does not jump. */
  steady?: boolean;
}

/** No furniture needs more room to come apart. A longer way is an error in the plan, not a picture. */
const FAR = 15_000;

/** Furniture coming apart in warm light. Every board and screw is one of the engine. */
export function emberScene(options: EmberOptions): Scene {
  const { id, design, shape, plan, t } = options;
  const build = madeOf(design);
  const seed = options.seed ?? seedOf(id);
  const { spread = [1, 1, 1], reach = { from: Infinity, share: 1 }, yaw = -52 } = options;
  let share = reach.share;
  const at = (key: string, when: number): Vec3 => {
    const move = plan.moves[key];
    const [x, y, z] = move ? offsetAt(move, when) : STILL;
    const forward = z * spread[2];
    return [x * spread[0], y * spread[1], forward > reach.from ? Math.round(reach.from + (forward - reach.from) * share) : forward];
  };
  // How far to the right a point is in the picture.
  const across = (x: number, z: number) => x * Math.cos((yaw * Math.PI) / 180) - z * Math.sin((yaw * Math.PI) / 180);
  const edges = (name: string, right: 0 | 1) =>
    build.parts.filter((part) => part.name === name).map((part) => {
      const [x, , z] = at(part.id, 1);
      return across(part.x + right * part.w + x, part.z + right * part.d + z);
    });
  // The doors are nearer to the lens, which moves them further aside than this counts.
  while (reach.from < Infinity && share < 1 && Math.min(...edges("door", 0)) < Math.max(...edges("drawer-front", 1)) - 100) share += 0.02;
  const offset = (key: string) => at(key, t);
  const farthest = Math.max(...build.parts.map((part) => Math.max(...offset(part.id).map(Math.abs))));
  if (farthest > FAR) throw new Error(`${id}: a board moves ${farthest} mm, the explode plan is broken`);
  const { pieces, fittings } = furniture(build, design.selection, { offset, turn: () => undefined });
  const boards: Box[] = pieces.map((piece) => ({ ...piece, x: piece.x + piece.offset[0], y: piece.y + piece.offset[1], z: piece.z + piece.offset[2] }));
  // Legs hang lowest, so they count too. Without them the edge of the picture cuts them.
  const legs = build.hardwareItems.filter((item) => item.type === "leg").flatMap((item) => item.places);
  const apart = (when: number): Vec3[] =>
    [...build.parts.map((part) => ({ id: part.id, box: part as Box })), ...legs].flatMap(({ id: key, box }) => {
      const [x, y, z] = at(key, when);
      return corners({ ...box, x: box.x + x, y: box.y + y, z: box.z + z });
    });
  const tall = shape.width < shape.height;
  const view = {
    yaw,
    pitch: options.pitch ?? 17,
    lens: 60,
    aspect: shape.width / shape.height,
    fill: tall ? { width: 0.92, height: 0.86 } : { width: 0.9, height: 0.92 },
    // Everything of the furniture is sharp, only what flies near the lens is a little soft.
    aperture: 20,
  };
  const camera = frame(around(boards), view, apart(options.steady ? 1 : t));
  const [, up, forth] = build.parts.filter((part) => part.name === "worktop").map((part) => offset(part.id))[0] ?? STILL;
  const cutouts = appliancesOf(build).filter((item) => item.cutout).map(({ x, y, z, w, h, d }): Box => ({ x: x + 9, y: y + up, z: z + forth + 9, w: w - 18, h: h + 60, d: d - 18 }));
  return {
    id,
    kind: kindOf(build.spec),
    size: { w: build.spec.width, h: build.spec.height, d: build.spec.depth },
    pieces,
    fittings: t > 0.4 ? flyPast(fittings, boards, camera, shape, random(seed), Math.min(1, (t - 0.4) / 0.4)) : fittings,
    holes: t > 0 ? drillHoles(build).map(({ partId, face, at, diameter }) => ({ piece: partId, face, at, diameter })) : [],
    ...(cutouts.length > 0 && { cutouts }),
    things: [],
    stage: { type: "ember" },
    camera,
    image: { ...shape, samples: 64 },
    seed,
  };
}

const NEAR_TYPES: HardwareType[] = ["confirmat", "handle-screw", "hinge-screw", "dowel", "shelf-pin", "leg-screw", "board-screw"];
/** Spots along the edges of the picture, -1..1 from the middle, and the share of the way to the furniture. The first free ones are used. */
const NEAR_SPOTS = [
  [-0.8, 0.74, 0.085],
  [0.8, 0.78, 0.09],
  [-0.78, -0.72, 0.07],
  [0.84, -0.66, 0.078],
  [-0.9, -0.04, 0.13],
  [0.3, 0.86, 0.15],
  [0.3, -0.86, 0.12],
  [0.9, 0.08, 0.13],
  [-0.3, -0.88, 0.13],
  [-0.32, 0.88, 0.14],
  [0.62, -0.88, 0.12],
  [-0.92, 0.36, 0.14],
] as const;

/**
 * A few of the real fasteners fly close past the camera and are out of focus.
 * They are taken from the furniture, not added: the counts stay those of the list.
 */
function flyPast(fittings: SceneFitting[], boards: Box[], camera: Camera, shape: Shape, dice: Random, way: number): SceneFitting[] {
  const long = fittings.filter((item) => NEAR_TYPES.includes(item.type) && item.length >= 12);
  if (long.length < 40) return fittings;
  const back: Vec3 = [camera.at[0] - camera.to[0], camera.at[1] - camera.to[1], camera.at[2] - camera.to[2]];
  const distance = Math.hypot(...back);
  const n: Vec3 = [back[0] / distance, back[1] / distance, back[2] / distance];
  const flat = Math.hypot(n[0], n[2]);
  const right: Vec3 = [n[2] / flat, 0, -n[0] / flat];
  const up: Vec3 = [n[1] * right[2] - n[2] * right[1], n[2] * right[0] - n[0] * right[2], n[0] * right[1] - n[1] * right[0]];
  const half = 18 / camera.lens;
  const chosen = new Map<string, readonly [number, number, number]>();
  const kinds = [...new Set(long.map((item) => item.type))];
  const tall = (half * shape.height) / shape.width;
  /** Where a corner of a board is in the picture. */
  const seen = (point: Vec3): [number, number] => {
    const v = [0, 1, 2].map((i) => point[i]! - camera.at[i]!);
    const dot = (a: Vec3) => v[0]! * a[0] + v[1]! * a[1] + v[2]! * a[2];
    const depth = -dot(n);
    return [dot(right) / depth / half, dot(up) / depth / tall];
  };
  const shadows = boards.map((board) => corners(board).map(seen));
  // Every picture its own few, uneven: one or two close and very soft, the rest further off. A
  // screw close to the lens is big, so it needs more air around it to keep the boards in sight.
  const loose = NEAR_SPOTS.map(([u, v, share], i): [number, number, number] => [u + dice.between(-0.07, 0.07), v + dice.between(-0.07, 0.07), share * (i < 4 && dice.chance(0.4) ? 0.72 : dice.between(1, 1.9))]);
  const air = (share: number) => 0.03 + 0.5 * 50 / (Math.min(distance, 7000) * share * half);
  const free = loose.filter(([u, v, share]) => !shadows.some((points) => covers(points, u, v, air(share)))).slice(0, dice.whole(4, 6));
  free.forEach((spot, i) => {
    // Mostly the long screws, they are the ones one recognises.
    const type = kinds.includes("confirmat") && i % 3 !== 2 ? "confirmat" : kinds[i % kinds.length]!;
    const left = long.filter((item) => item.type === type && !chosen.has(item.id));
    if (left.length > 0) chosen.set(dice.pick(left).id, spot);
  });
  return fittings.map((item) => {
    const spot = chosen.get(item.id);
    if (!spot) return item;
    const [u, v, share] = spot;
    // Measured in millimetres, not in shares, so a screw is as big before a kitchen as before a chest.
    const depth = Math.min(distance, 7000) * share;
    const goal = [0, 1, 2].map((i) => camera.at[i]! - n[i]! * depth + right[i]! * u * half * depth + up[i]! * v * tall * depth);
    const middle = [0, 1, 2].map((i) => item.at[i]! + (item.axis[i]! * item.length) / 2);
    const offset = item.offset.map((from, i) => Math.round((from + (goal[i]! - middle[i]! - from) * way) * 10) / 10) as unknown as Vec3;
    return { ...item, offset, tumble: [dice.whole(-70, 70), dice.whole(-70, 70), dice.whole(-70, 70)] };
  });
}

/** Whether a spot lies on the shape around these points, or nearer to it than `air`. */
function covers(points: [number, number][], u: number, v: number, air: number): boolean {
  for (let k = 0; k < 24; k++) {
    const [c, s] = [Math.cos((k * Math.PI) / 12), Math.sin((k * Math.PI) / 12)];
    // A line with all points on one side and the spot on the other keeps them apart.
    if (points.every(([x, y]) => (x - u) * c + (y - v) * s > air)) return false;
  }
  return true;
}

/** The corner of a door with its handle and two offcuts in front, the same for every material: grain, banding and the sawn core from near. */
export function swatchScene({ id, finish, shape }: { id: string; finish: MaterialId; shape: Shape }): Scene {
  const slab = finish === "worktop-oak" || finish === "worktop-stone";
  const thick = finish === "hdf" ? 3 : slab ? 38 : finish === "mirror" ? 4 : 16;
  const door = !slab && finish !== "hdf" && finish !== "mirror";
  const piece = (no: number, box: Box, grain: ScenePiece["grain"], banded: Face[], turn?: Turn): ScenePiece => ({
    id: `${finish}-${no}`, no, name: finish === "glass-alu" ? "door" : "shelf", finish, grain, banded, ...box, offset: STILL, ...(turn && { turn }),
  });
  const offcut = (no: number, y: number, box: Omit<Box, "y" | "h">, angle: number) => piece(no, { ...box, y, h: thick }, "x", ["x+"], { x: box.x, z: box.z, angle });
  const edge = 70;
  const pieces = [
    piece(1, { x: edge - 396, y: 0, z: -thick, w: 396, h: 700, d: thick }, "y", ["x-", "x+", "y-", "y+"]),
    // The sawn sides look at the viewer. Glass and mirrors are never sawn.
    ...(finish === "glass-alu" || finish === "mirror" ? [] : [offcut(2, 0, { x: -70, z: 95, w: 240, d: 135 }, -7), ...(slab ? [] : [offcut(3, thick, { x: -20, z: 80, w: 170, d: 125 }, 13)])]),
  ];
  const x = edge - (finish === "glass-alu" ? 18 : 40);
  const fittings: SceneFitting[] = door
    ? [{ id: "handle", type: "handle", size: "128 mm", diameter: 10, length: 136, finish: finishOf("handle", finish), at: [x, 230, 0], axis: [0, 0, -1], box: { x: x - 5, y: 162, z: 0, w: 10, h: 136, d: 32 }, offset: STILL }]
    : [];
  // Glass and mirror have no offcuts in front, so the camera comes nearer.
  const box: Box = finish === "glass-alu" || finish === "mirror" ? { x: -150, y: 5, z: 0, w: 290, h: 300, d: 150 } : { x: -130, y: -10, z: 0, w: 320, h: 320, d: 255 };
  const camera = frame(box, { yaw: 30, pitch: 17, lens: 70, aspect: shape.width / shape.height, fill: { width: 1.02, height: 1.02 }, aperture: 11 });
  return {
    id, kind: null, size: { w: 396, h: 700, d: 260 }, pieces, fittings, holes: [], things: [], stage: { type: "swatch" }, camera, image: { ...shape, samples: 64 }, seed: seedOf(id),
  };
}

function around(boxes: Box[]): Box {
  const min = (f: (box: Box) => number) => boxes.reduce((low, box) => Math.min(low, f(box)), Infinity);
  const max = (f: (box: Box) => number) => boxes.reduce((high, box) => Math.max(high, f(box)), -Infinity);
  const [x, y, z] = [min((b) => b.x), min((b) => b.y), min((b) => b.z)];
  return { x, y, z, w: max((b) => b.x + b.w) - x, h: max((b) => b.y + b.h) - y, d: max((b) => b.z + b.d) - z };
}

/** Finish names Blender must know. */
export const FINISHES: Finish[] = [...(Object.keys(MATERIALS) as Finish[]), "metal-dark", "metal-light", "zinc", "glass-frame", "rubber"];
