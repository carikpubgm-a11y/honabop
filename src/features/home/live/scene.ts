import type { Design } from "@/lib/contracts";
import { boards } from "../sections/boards";
import { roomScene, type Scene } from "@/lib/scene";
import { cameraFor, SIZE, specOf, WIDTHS } from "./view";

const SEED = 5;
/** The leaf at the side of the camera is opened far, towards the wall: it neither hides the inside nor leaves the picture. */
const FAR = -138;

/** One wardrobe of the try-it section in its room: the first section stands open, the other doors show their surface. */
export function liveScene(id: string, design: Design): Scene {
  const { width } = design.spec;
  const base = roomScene({ id, design, shape: { ...SIZE, widths: [SIZE.width] }, room: "light", doors: "open", window: "right", yaw: -20, seed: SEED, floor: ["rug", "plant"] });
  const edge = Math.min(...base.pieces.filter(({ name }) => name === "divider").map(({ x }) => x), width) + 20;
  const shut = <T extends { turn?: { x: number; angle: number } }>(item: T): T => {
    const mine = item.turn && (item.turn.x < 20 || (item.turn.x < edge && item.turn.angle > 0));
    if (mine) return { ...item, turn: { ...item.turn!, angle: item.turn!.angle < 0 ? FAR : item.turn!.angle } };
    if (!item.turn) return item;
    const { turn: _, ...rest } = item;
    return rest as T;
  };
  return {
    ...base,
    camera: cameraFor(width),
    pieces: base.pieces.map(shut),
    fittings: base.fittings.map(shut),
    things: base.things.filter((thing) => thing.x < edge),
    image: { ...SIZE, widths: [SIZE.width], samples: 20 },
  };
}

/** Every width with every surface. Those seen first come first. */
export const liveFrames = () =>
  WIDTHS.toSorted((a, b) => Math.abs(a - 1800) - Math.abs(b - 1800)).flatMap((width) =>
    boards.map(({ id: board, selection }) => {
      const id = `eni-${board}-${width}`;
      return { id, scene: () => liveScene(id, { spec: specOf(width), selection }) };
    }),
  );
