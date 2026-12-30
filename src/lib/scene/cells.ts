import type { FurnitureBuild, Part } from "@/lib/contracts";
import type { Box } from "./types";

/** Free room above one shelf, where something can stand or hang. */
export interface Cell extends Box {
  /** The board it stands on. */
  on: string;
  /** Doors in front of it. */
  doors: string[];
  /** Nothing above: the top of the furniture. */
  open: boolean;
  /** Middle of a hanging rail in this cell. */
  rail?: { y: number; z: number; x: number; w: number };
  section?: number;
}

type Span = readonly [number, number];
const overlap = (a0: number, a1: number, b0: number, b1: number) => Math.min(a1, b1) - Math.max(a0, b0);

function subtract(spans: Span[], [from, to]: Span): Span[] {
  return spans.flatMap(([a, b]): Span[] => (to <= a || from >= b ? [[a, b]] : [[a, Math.max(a, from)], [Math.min(b, to), b]])).filter(([a, b]) => b - a > 1);
}

/** Boards somebody could put a thing on. Boxes of drawers are not looked into. */
const isShelf = (part: Part) =>
  part.h < part.w && part.h < part.d && part.d >= 120 && part.role !== "back" && part.role !== "metal" && part.drawer === undefined;

/**
 * Every free cell of a build, worked out from its boards alone, so it holds for
 * all kinds of furniture. Boards standing on a shelf split it left to right;
 * boards along its back or front only make it shallower.
 */
export function cellsOf(build: FurnitureBuild): Cell[] {
  const boards = build.parts.filter((part) => part.name !== "rail");
  const doors = boards.filter((part) => part.name === "door");
  const solid = boards.filter((part) => part.name !== "door");
  const cells: Cell[] = [];
  for (const shelf of solid.filter(isShelf)) {
    const floor = shelf.y + shelf.h;
    let spans: Span[] = [[shelf.x, shelf.x + shelf.w]];
    let near = shelf.z + shelf.d;
    let far = shelf.z;
    const standing = solid.filter(
      (part) => part !== shelf && part.y < floor + 60 && part.y + part.h > floor + 1 && overlap(part.x, part.x + part.w, shelf.x, shelf.x + shelf.w) > 1 && overlap(part.z, part.z + part.d, shelf.z, shelf.z + shelf.d) > 1,
    );
    for (const part of standing) {
      const thin = part.d <= 40 && part.w > part.d && part.drawer === undefined && overlap(part.x, part.x + part.w, shelf.x, shelf.x + shelf.w) > shelf.w * 0.5;
      if (!thin) spans = subtract(spans, [part.x, part.x + part.w]);
      else if (part.z + part.d / 2 < shelf.z + shelf.d / 2) far = Math.max(far, part.z + part.d);
      else near = Math.min(near, part.z);
    }
    for (const [from, to] of spans) {
      const above = solid
        .filter((part) => part !== shelf && part.y >= floor + 1 && overlap(part.x, part.x + part.w, from, to) > 1 && overlap(part.z, part.z + part.d, far, near) > 1)
        .reduce((low, part) => Math.min(low, part.y), Infinity);
      const open = above === Infinity;
      const height = open ? 600 : above - floor;
      if (to - from < 60 || height < 60 || near - far < 80) continue;
      const rail = build.parts.find((part) => part.name === "rail" && part.y >= floor && part.y <= floor + height && overlap(part.x, part.x + part.w, from, to) > 50);
      cells.push({
        on: shelf.id,
        x: from,
        y: floor,
        z: far,
        w: to - from,
        h: height,
        d: near - far,
        open,
        doors: doors.filter((door) => overlap(door.x, door.x + door.w, from, to) > 20 && overlap(door.y, door.y + door.h, floor, floor + height) > 20).map((door) => door.id),
        ...(rail && { rail: { y: rail.y + rail.h / 2, z: rail.z + rail.d / 2, x: Math.max(from, rail.x), w: Math.min(to, rail.x + rail.w) - Math.max(from, rail.x) } }),
        ...(shelf.section !== undefined && { section: shelf.section }),
      });
    }
  }
  return cells;
}
