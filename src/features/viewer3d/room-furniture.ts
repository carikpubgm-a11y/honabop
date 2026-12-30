import { CylinderGeometry, FrontSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, type BufferGeometry } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { MATERIALS, type Finish, type FurnitureBuild, type Part, type TierSelection } from "@/lib/contracts";
import { boardGeometry, centreOf } from "./boards";
import { createEquipment } from "./room-equipment";
import { handleFinish, piecesOf } from "./pieces";
import { handleBars, type Box } from "./room-furniture-handles";
import { blocksOf } from "./room-shape";
import type { Surfaces } from "./surfaces";

const GLASS_FRAME_MM = 38;

/** The bar and the two posts it stands on. */
function handleBoxes({ x, y, z, w, h, d }: Box): Box[] {
  const bar = 9;
  const upright = h > w;
  const post = (at: number): Box =>
    upright ? { x: x + 1, y: y + at, z, w: w - 2, h: 10, d: d - bar + 1 } : { x: x + at, y: y + 1, z, w: 10, h: h - 2, d: d - bar + 1 };
  const length = upright ? h : w;
  return [{ x, y, z: z + d - bar, w, h, d: bar }, post(14), post(length - 24)];
}

type Parts = Map<Finish, BufferGeometry[]>;

export interface Leaf {
  group: Group;
  hinge: "left" | "right";
  maxAngle: number;
}
export interface Box3D {
  group: Group;
  pull: number;
}

export interface RoomFurniture {
  /** Stands with its middle at x = 0 and its back at z = 0. */
  root: Group;
  doors: Leaf[];
  drawers: Box3D[];
  /** The dark lines between closed doors. Hidden as soon as one opens. */
  seams: Mesh;
  dispose(): void;
}

/** A gap is 3 mm and both edges are rounded: this much is always in the shade. */
const SEAM_MM = 6;

/**
 * Too thin for a shadow map and too thin for one pixel, yet these lines are
 * what makes three boards look like three doors.
 */
function createSeams(build: FurnitureBuild): Mesh {
  const doors = build.parts.filter((part) => part.name === "door");
  const strips = doors.flatMap((door) => {
    const front = door.z + door.d + 0.4;
    const list: BufferGeometry[] = [];
    // Between this door and the next one on the right.
    const next = doors.find((other) => other.x > door.x && other.x - door.x - door.w < 12 && other.y < door.y + door.h && other.y + other.h > door.y);
    if (next) list.push(new PlaneGeometry(SEAM_MM, door.h - 2).translate((door.x + door.w + next.x) / 2, door.y + door.h / 2, front));
    // Under the door, above the plinth.
    if (door.y > 20) list.push(new PlaneGeometry(door.w, SEAM_MM).translate(door.x + door.w / 2, door.y - SEAM_MM / 2 + 1, front - door.d / 2));
    return list;
  });
  const geometry = strips.length > 0 ? mergeGeometries(strips) : new PlaneGeometry(0, 0);
  strips.forEach((strip) => strip.dispose());
  return new Mesh(geometry, new MeshBasicMaterial({ color: "#1a120b", transparent: true, opacity: 0.62, depthWrite: false }));
}

/** Where a heavy piece stands against the floor and the wall, light hardly gets in. */
function createContact(w: number, along: number, reach: number, strength: number): Mesh {
  return new Mesh(
    new PlaneGeometry(w + 2 * reach, along + 2 * reach),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      uniforms: { halfSize: { value: [w / 2, along / 2] }, reach: { value: reach }, strength: { value: strength } },
      vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform vec2 half; uniform float reach; uniform float strength; varying vec2 p;
        void main() {
          float away = length(max(abs(p) - half, 0.0)) / reach;
          float shade = 1.0 - clamp(away, 0.0, 1.0);
          gl_FragColor = vec4(0.05, 0.035, 0.02, strength * shade * shade * shade);
        }`.replaceAll("half", "halfSize"),
    }),
  );
}

/** Engine boards as few meshes as possible: one per material and moving piece. */
export function createFurniture(build: FurnitureBuild, selection: TierSelection, surfaces: Surfaces): RoomFurniture {
  const { width: W, depth: D } = build.spec;
  const root = new Group();
  root.position.x = -W / 2;
  const geometries: BufferGeometry[] = [];

  const put = (parts: Parts, finish: Finish, geometry: BufferGeometry, at: readonly [number, number, number]) => {
    geometry.translate(...at);
    const list = parts.get(finish);
    if (list) list.push(geometry);
    else parts.set(finish, [geometry]);
  };
  const putBox = (parts: Parts, finish: Finish, id: string, box: Box, grain: Part["grain"] = "x", bevel?: number) =>
    put(parts, finish, boardGeometry({ id, w: box.w, h: box.h, d: box.d, grain }, bevel), [box.x + box.w / 2, box.y + box.h / 2, box.z + box.d / 2]);
  const meshes = (parts: Parts, into: Group) => {
    for (const [finish, list] of parts) {
      const geometry = mergeGeometries(list);
      list.forEach((g) => g.dispose());
      if (!geometry) continue;
      geometries.push(geometry);
      const material = surfaces.get(finish);
      // Shadows from the near side of a board: from its far side, 16 mm on, light seeps into the corners.
      material.shadowSide = FrontSide;
      const mesh = new Mesh(geometry, material);
      const solid = !(finish in MATERIALS) || MATERIALS[finish as keyof typeof MATERIALS].look !== "glass";
      mesh.castShadow = solid;
      mesh.receiveShadow = solid;
      into.add(mesh);
    }
  };

  const pieces = piecesOf(build, selection);
  const metal = handleFinish(build, selection);
  const handles = new Map(handleBars(build).map(({ partId, box }) => [partId, box]));

  // Only the top drawer of a stack comes out: the ones below would hide it.
  const stackOf = (part: Part) => `${part.unit ?? ""}/${part.section ?? ""}`;
  const top = new Map<string, number>();
  for (const { part } of pieces) if (part.drawer !== undefined) top.set(stackOf(part), Math.max(part.drawer, top.get(stackOf(part)) ?? 0));

  const fixed: Parts = new Map();
  const pulled = new Map<string, { parts: Parts; pull: number }>();
  const doors: Leaf[] = [];

  for (const { part, finish } of pieces) {
    if (part.name === "door") continue;
    let target = fixed;
    if (part.drawer !== undefined && part.drawer === top.get(stackOf(part))) {
      const entry = pulled.get(stackOf(part)) ?? { parts: new Map(), pull: 0 };
      pulled.set(stackOf(part), entry);
      target = entry.parts;
      if (part.name === "drawer-side") entry.pull = Math.round(part.d * 0.42);
    }
    if (part.name === "rail") {
      const bar = new CylinderGeometry(part.h / 2, part.h / 2, part.w, 20, 1, true).rotateZ(Math.PI / 2);
      put(target, "metal-light", bar, centreOf(part));
      continue;
    }
    put(target, finish, boardGeometry(part), centreOf(part));
    const handle = handles.get(part.id);
    if (handle) handleBoxes(handle).forEach((box, i) => putBox(target, metal, `${part.id}h${i}`, box, "x", 3));
  }

  for (const { part, finish } of pieces) {
    if (part.name !== "door") continue;
    const hinge = part.hinge ?? "left";
    const pivot = [hinge === "left" ? part.x : part.x + part.w, 0, part.z + part.d] as const;
    const parts: Parts = new Map();
    const local = (box: Box): Box => ({ ...box, x: box.x - pivot[0], z: box.z - pivot[2] });
    if (finish in MATERIALS && MATERIALS[finish as keyof typeof MATERIALS].look === "glass") {
      const f = GLASS_FRAME_MM;
      putBox(parts, finish, part.id, local({ x: part.x + f, y: part.y + f, z: part.z + 6, w: part.w - 2 * f, h: part.h - 2 * f, d: 4 }), "y");
      const frame: Box[] = [
        { ...part, w: f },
        { ...part, x: part.x + part.w - f, w: f },
        { ...part, x: part.x + f, w: part.w - 2 * f, h: f },
        { ...part, x: part.x + f, w: part.w - 2 * f, y: part.y + part.h - f, h: f },
      ].map(({ x, y, z, w, h, d }) => ({ x, y, z, w, h, d }));
      frame.forEach((box, i) => putBox(parts, "glass-frame", `${part.id}f${i}`, local(box)));
    } else {
      const [x, y, z] = centreOf(part);
      put(parts, finish, boardGeometry(part), [x - pivot[0], y, z - pivot[2]]);
    }
    const handle = handles.get(part.id);
    if (handle) handleBoxes(handle).forEach((box, i) => putBox(parts, metal, `${part.id}h${i}`, local(box), "x", 3));
    const group = new Group();
    group.position.set(...pivot);
    meshes(parts, group);
    root.add(group);
    // Doors hung on the same upright would hit each other past 90 degrees.
    const outer = hinge === "left" ? part.x < 20 : part.x + part.w > W - 20;
    doors.push({ group, hinge, maxAngle: ((outer ? 112 : 86) * Math.PI) / 180 });
  }

  meshes(fixed, root);
  const drawers = [...pulled.values()].map(({ parts, pull }) => {
    const group = new Group();
    meshes(parts, group);
    root.add(group);
    return { group, pull };
  });

  const seams = createSeams(build);
  const blocks = blocksOf(build);
  const lifted = blocks[0]?.y ?? 0;
  // The higher it hangs, the wider and paler the shadow under it. Legs let some light in too.
  const floor = createContact(W, D, 170 + lifted * 0.6, lifted > 120 ? 0.3 : lifted > 40 ? 0.5 : 0.62);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(W / 2, 1.5, D / 2);
  const walls = blocks.map((block) => {
    const wall = createContact(block.w, block.h, 200, 0.4);
    wall.position.set(block.x + block.w / 2, block.y + block.h / 2, 1.5);
    return wall;
  });
  const extras = [seams, floor, ...walls];
  const equipment = createEquipment(build, surfaces);
  root.add(equipment.root);
  root.add(...extras);

  return {
    root,
    doors,
    drawers,
    seams,
    dispose() {
      geometries.forEach((g) => g.dispose());
      equipment.dispose();
      for (const { geometry, material } of extras) {
        geometry.dispose();
        (material as MeshBasicMaterial).dispose();
      }
      root.removeFromParent();
    },
  };
}
