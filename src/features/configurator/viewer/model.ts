import { MATERIALS, VARIANTS, type BuildResult, type MaterialId, type TierSelection } from "@/lib/contracts";
import { addBar, addBox, emptyMesh, hingeOffsets, type Box, type MeshData } from "./geometry";
import type { Finish } from "./materials";

type Meshes = Partial<Record<Finish, MeshData>>;

export interface DoorModel {
  id: string;
  hinge: "left" | "right";
  /** Hinge line: x and z in mm. Meshes are relative to it. */
  pivot: [number, number];
  maxAngle: number;
  width: number;
  meshes: Meshes;
}

export interface WardrobeModel {
  fixed: Meshes;
  /** Top drawer of every drawer section: slides out when the doors open. */
  drawers: { id: string; pull: number; meshes: Meshes }[];
  doors: DoorModel[];
}

const HANDLE_LENGTH = 192;
const GLASS_FRAME = 36;

/** Turns engine parts into vertex data, adding only what is bought: handles, hinges, slides. */
export function buildModel(build: BuildResult, selection: TierSelection): WardrobeModel {
  const { width: W, height: H, depth: D } = build.spec;
  const variant = VARIANTS[selection.tier][selection.variant];
  const doorsParts = build.parts.filter((p) => p.name === "door");
  const handleFor = (material: MaterialId): Finish =>
    material === "mdf-painted" || material === "veneer-oak" ? "metal-light" : "metal-dark";

  const into = (meshes: Meshes, finish: Finish) => (meshes[finish] ??= emptyMesh());
  const metal = (meshes: Meshes, finish: Finish, box: Box) => addBox(into(meshes, finish), box, { id: "m", grain: "x" });

  /** Outside faces stay bright, everything inside falls off towards the back. */
  const shade = ([x, y, z]: readonly number[], axis: 0 | 1 | 2, sign: 1 | -1) => {
    const outside =
      (axis === 0 && (sign === 1 ? x! >= W : x! <= 0)) || (axis === 1 && sign === 1 && y! >= H) || (axis === 2 && sign === -1);
    return outside ? 1 : 0.62 + 0.38 * Math.min(1, z! / D);
  };

  const fixed: Meshes = {};
  const drawers = new Map<number, { id: string; pull: number; meshes: Meshes }>();
  const topDrawer = new Map<number, number>();
  for (const p of build.parts)
    if (p.section !== undefined && p.drawer !== undefined)
      topDrawer.set(p.section, Math.max(p.drawer, topDrawer.get(p.section) ?? 0));

  for (const part of build.parts) {
    if (part.name === "door") continue;
    if (part.name === "rail") {
      const bar = { x: part.x, y: part.y + part.h / 2, z: part.z + part.d / 2, length: part.w, radius: Math.min(part.h, part.d) / 2 };
      const rail = into(fixed, "metal-light");
      addBar(rail, bar);
      // Flanges it is screwed on with.
      for (const x of [part.x, part.x + part.w - 6])
        addBox(rail, { x, y: bar.y - 24, z: bar.z - 24, w: 6, h: 48, d: 48 }, { id: "m", grain: "x" });
      continue;
    }
    let target = fixed;
    if (part.drawer !== undefined && part.section !== undefined && part.drawer === topDrawer.get(part.section)) {
      let group = drawers.get(part.section);
      if (!group) drawers.set(part.section, (group = { id: `${part.section}`, pull: 0, meshes: {} }));
      target = group.meshes;
      if (part.name === "drawer-side") group.pull = Math.round(part.d * 0.42);
    }
    const material = part.role === "back" ? "hdf" : part.role === "front" ? variant.front : variant.body;
    addBox(into(target, material), part, { id: part.id, grain: part.grain, shade });

    if (part.name === "drawer-front") {
      const length = Math.min(HANDLE_LENGTH, part.w * 0.5);
      metal(target, handleFor(variant.front), {
        x: part.x + (part.w - length) / 2,
        y: part.y + part.h - 46,
        z: part.z + part.d,
        w: length,
        h: 12,
        // Behind a door there is only about 20 mm of room.
        d: doorsParts.length > 0 ? 14 : 24,
      });
    }
    // Slides: one rail on the drawer, one on the cabinet, in the 13 mm gap.
    if (part.name === "drawer-side") {
      const left = build.parts.some((o) => o.name === "drawer-side" && o.section === part.section && o.drawer === part.drawer && o.x > part.x);
      const y = part.y + part.h / 2 - 20;
      metal(target, "metal-light", { x: left ? part.x - 5 : part.x + part.w, y: y + 6, z: part.z, w: 5, h: 28, d: part.d });
      metal(fixed, "metal-light", { x: left ? part.x - 11 : part.x + part.w + 6, y, z: part.z, w: 5, h: 40, d: part.d });
    }
  }

  const uprights = build.parts.filter((p) => p.name === "side" || p.name === "divider");
  const hingesPerDoor = doorsParts.length ? Math.round(build.hardware.hinges / doorsParts.length) : 0;
  const doors = doorsParts.map((part) => {
    const hinge = part.hinge ?? "left";
    const meshes: Meshes = {};
    const pivot: [number, number] = [hinge === "left" ? part.x : part.x + part.w, part.z + part.d];
    const local: Box = { x: hinge === "left" ? 0 : -part.w, y: part.y, z: -part.d, w: part.w, h: part.h, d: part.d };
    const material = variant.door ?? variant.front;

    if (MATERIALS[material].look === "glass") {
      const f = GLASS_FRAME;
      const inner = { x: local.x + f, y: local.y + f, z: local.z + 6, w: local.w - 2 * f, h: local.h - 2 * f, d: 4 };
      addBox(into(meshes, material), inner, { id: part.id, grain: "y" });
      metal(meshes, "glass-frame", { ...local, w: f });
      metal(meshes, "glass-frame", { ...local, x: local.x + local.w - f, w: f });
      metal(meshes, "glass-frame", { ...local, x: inner.x, w: inner.w, h: f });
      metal(meshes, "glass-frame", { ...local, x: inner.x, w: inner.w, y: local.y + local.h - f, h: f });
    } else {
      addBox(into(meshes, material), local, { id: part.id, grain: part.grain });
    }

    const handleX = hinge === "left" ? local.x + local.w - 44 : local.x + 32;
    const handleY = Math.min(part.y + part.h - HANDLE_LENGTH - 60, Math.max(part.y + part.h * 0.42, 860));
    const finish = handleFor(material);
    metal(meshes, finish, { x: handleX, y: handleY, z: 20, w: 12, h: HANDLE_LENGTH, d: 9 });
    for (const dy of [14, HANDLE_LENGTH - 26]) metal(meshes, finish, { x: handleX + 1, y: handleY + dy, z: 0, w: 10, h: 12, d: 20 });

    // Plate on the upright the door hangs on, cup and arm on the door.
    const upright = uprights.find((u) =>
      hinge === "left" ? u.x <= part.x + 10 && u.x + u.w >= part.x - 2 : u.x + u.w >= part.x + part.w - 10 && u.x <= part.x + part.w + 2,
    );
    for (const offset of hingeOffsets(part.h, hingesPerDoor)) {
      const y = part.y + offset;
      const x = hinge === "left" ? 14 : -14 - 52;
      metal(meshes, "metal-light", { x, y: y - 9, z: -part.d - 9, w: 52, h: 18, d: 9 });
      metal(meshes, "metal-light", { x: hinge === "left" ? 24 : -24 - 36, y: y - 24, z: -part.d - 2, w: 36, h: 48, d: 2 });
      if (upright)
        metal(fixed, "metal-light", {
          x: hinge === "left" ? upright.x + upright.w : upright.x - 11,
          y: y - 24,
          z: part.z - 74,
          w: 11,
          h: 48,
          d: 62,
        });
    }

    // Doors hung on the same upright would hit each other past 90 degrees.
    const outer = hinge === "left" ? part.x < 20 : part.x + part.w > W - 20;
    return { id: part.id, hinge, pivot, maxAngle: ((outer ? 108 : 88) * Math.PI) / 180, width: part.w, meshes };
  });

  return { fixed, drawers: [...drawers.values()], doors };
}

/** Everything that must stay in frame, as points in mm. */
export function frameBox(build: BuildResult, dimensions: boolean, person: boolean) {
  const { width: W, height: H, depth: D } = build.spec;
  const pad = dimensions ? 150 : 40;
  return { min: [person ? -840 : -pad, 0, 0], max: [W + pad, Math.max(H, person ? 1700 : 0) + pad, D + (dimensions ? 60 : 0)] } as const;
}

