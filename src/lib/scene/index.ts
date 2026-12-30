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
  type Part,
  type RoomStyle,
  type TierSelection,
  type Vec3,
} from "@/lib/contracts";
import { buildFurniture, materialCutList, numberParts, specForSelection } from "@/lib/engine";
import { cellsOf } from "./cells";
import { frame } from "./camera";
import { dress } from "./dress";
import { random, seedOf } from "./random";
import type { Box, Face, RoomStage, Scene, SceneFitting, ScenePiece, Turn } from "./types";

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
        offset: pose.offset(place.id),
        ...(turn && { turn }),
      };
    }),
  );
  return { pieces, fittings };
}

const outside = ({ spec }: FurnitureBuild): Box => ({ x: 0, y: 0, z: 0, w: spec.width, h: spec.height, d: spec.depth });

export interface RoomOptions extends Common {
  room: RoomStyle;
  /** Which doors stand open: none, those of some sections, or all. */
  doors?: "closed" | "some" | "open";
  yaw?: number;
  window?: "left" | "right";
  floor?: RoomStage["floor"];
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
  if (options.doors === "some") {
    // Whole sections, on the far side of the camera: an open leaf then hides nothing.
    const cells = cellsOf(build).filter((cell) => cell.doors.length > 0);
    const starts = [...new Set(cells.map((cell) => cell.doors.join()))];
    if (yaw < 0) starts.reverse();
    const skip = starts.length > 2 ? 1 : 0;
    for (const group of starts.slice(skip, skip + Math.max(1, Math.floor(starts.length / 2)))) for (const door of group.split(",")) open.add(door);
  }
  const turns = new Map<string, Turn>();
  for (const door of doors) {
    if (!open.has(door.id)) continue;
    const left = (door.hinge ?? "left") === "left";
    const outer = left ? door.x < 20 : door.x + door.w > width - 20;
    turns.set(door.id, { x: left ? door.x : door.x + door.w, z: door.z + door.d, angle: (left ? -1 : 1) * (outer ? 104 : 88) });
  }

  const { pieces, fittings } = furniture(build, design.selection, { offset: () => STILL, turn: (partId) => turns.get(partId) });
  const seeThrough = new Set(pieces.filter((piece) => piece.finish === "glass-alu").map((piece) => piece.id));
  const things = dress(build, cellsOf(build), (cell) => cell.doors.every((door) => open.has(door) || seeThrough.has(door)), dice);

  const low = height < 1300;
  const box = outside(build);
  // Room for things standing on low furniture.
  const framed = low ? { ...box, h: Math.max(height + 650, 1250) } : box;
  const camera = frame(framed, {
    yaw,
    pitch: 0,
    lens: shape.width < shape.height ? 30 : 34,
    aspect: shape.width / shape.height,
    fill: shape.width < shape.height ? { width: 0.86, height: 0.62 } : { width: low ? 0.62 : 0.66, height: 0.8 },
    eye: low ? 1120 : 1320,
  });
  const floor = options.floor ?? defaultFloor(kind, dice.chance(0.5));
  return {
    id,
    kind,
    size: { w: width, h: height, d: build.spec.depth },
    pieces,
    fittings,
    things,
    stage: { type: "room", style, niche: build.spec.mount === "wall-to-wall", window: side, floor },
    camera,
    image: { ...shape, samples: 144 },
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
      return ["rug"];
  }
}

export interface EmberOptions extends Common {
  plan: ExplodePlan;
  /** 0 assembled, 1 completely apart. */
  t: number;
  yaw?: number;
  pitch?: number;
  /** Keep the camera of the fully exploded picture, so a sequence does not jump. */
  steady?: boolean;
}

/** Furniture coming apart in warm light. Every board and screw is one of the engine. */
export function emberScene(options: EmberOptions): Scene {
  const { id, design, shape, plan, t } = options;
  const build = madeOf(design);
  const seed = options.seed ?? seedOf(id);
  const offset = (key: string): Vec3 => {
    const move = plan.moves[key];
    return move ? offsetAt(move, t) : STILL;
  };
  const { pieces, fittings } = furniture(build, design.selection, { offset, turn: () => undefined });
  const boards: Box[] = pieces.map((piece) => ({ ...piece, x: piece.x + piece.offset[0], y: piece.y + piece.offset[1], z: piece.z + piece.offset[2] }));
  const at100: Box = {
    x: plan.bounds.min[0],
    y: plan.bounds.min[1],
    z: plan.bounds.min[2],
    w: plan.bounds.max[0] - plan.bounds.min[0],
    h: plan.bounds.max[1] - plan.bounds.min[1],
    d: plan.bounds.max[2] - plan.bounds.min[2],
  };
  const tall = shape.width < shape.height;
  const camera = frame(options.steady ? at100 : around(boards), {
    yaw: options.yaw ?? -32,
    pitch: options.pitch ?? 13,
    lens: 62,
    aspect: shape.width / shape.height,
    fill: tall ? { width: 1.02, height: 0.8 } : { width: 0.9, height: 0.9 },
    aperture: 2.2,
  });
  return {
    id,
    kind: kindOf(build.spec),
    size: { w: build.spec.width, h: build.spec.height, d: build.spec.depth },
    pieces,
    fittings,
    things: [],
    stage: { type: "ember" },
    camera,
    image: { ...shape, samples: 128 },
    seed,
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
