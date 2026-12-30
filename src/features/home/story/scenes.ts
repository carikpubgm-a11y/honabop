import { findSample } from "@/content/samples";
import { type Design, type Vec3 } from "@/lib/contracts";
import { explode } from "@/lib/explode";
import { emberScene, madeOf, roomScene, type Camera, type Scene, type SceneFitting } from "@/lib/scene";
import { APART_FRAMES, DOOR_FRAMES } from "./files";
import { cameraAt, FRAME, placeOf, smooth, SPREAD, type Shape } from "./camera";

/** The wardrobe of the story: one of the samples, so a visitor can open it in the constructor. */
export const STORY_SLUG = "eman-yotoqxona-shkafi";
export const storyDesign: Design = findSample(STORY_SLUG)!;
export const storyBuild = madeOf(storyDesign);
export const storyPlan = explode(storyBuild);

export { APART_FRAMES, DOOR_FRAMES };

const SEED = 5;
const image = (shape: Shape, samples: number, scale = 1) => {
  const [width, height] = [FRAME[shape].width * scale, FRAME[shape].height * scale];
  return { width, height, widths: [width], samples };
};

/** `s`, 0..1: share of the way from the room to all pieces in the air. */
export function apartScene(id: string, shape: Shape, s: number): Scene {
  const camera = { ...cameraAt(storyBuild, storyPlan, shape, s), aperture: 8 };
  const last = cameraAt(storyBuild, storyPlan, shape, 1);
  const base = emberScene({ id, design: storyDesign, plan: storyPlan, t: s, seed: SEED, spread: SPREAD[shape], shape: image(shape, 32) });
  return { ...base, camera, fittings: flyPast(base.fittings, s, last, shape), image: image(shape, 32) };
}

/** Right edge of the first section: a leaf open further right would keep the window light off the closed doors. */
const FIRST = storyBuild.spec.width / 3 + 20;

/** `open`, 0..1: how far the doors of the first section stand open. */
export function homeScene(id: string, shape: Shape, open: number): Scene {
  const camera = cameraAt(storyBuild, storyPlan, shape, 0);
  const base = roomScene({
    id,
    design: storyDesign,
    shape: image(shape, 32),
    room: "light",
    doors: open > 0 ? "open" : "closed",
    window: "right",
    yaw: -27,
    seed: SEED,
    floor: shape === "wide" ? ["rug", "bench", "lamp"] : ["rug"],
  });
  const swing = <T extends { turn?: { angle: number; x: number; z: number } }>({ turn, ...item }: T) => {
    const mine = turn && (turn.x < 20 || (turn.x < FIRST && turn.angle > 0));
    return mine ? { ...item, turn: { ...turn, angle: Math.round(Math.sign(turn.angle) * 108 * smooth(open) * 100) / 100 } } : item;
  };
  const things = base.things.filter((thing) => thing.x < FIRST);
  return { ...base, camera, pieces: base.pieces.map(swing), fittings: base.fittings.map(swing), things, image: image(shape, 44, shape === "wide" ? 1.2 : 1) };
}

/** Places in the last frame without words or sizes, -1..1 from its middle, and the share of the way to the furniture. */
const SPOTS: Record<Shape, readonly (readonly [number, number, number])[]> = {
  wide: [
    [0.34, -0.9, 0.12],
    [0.9, 0.74, 0.1],
    [-0.42, 0.86, 0.15],
    [0.93, -0.68, 0.08],
    [-0.93, 0.2, 0.16],
  ],
  tall: [
    [-0.92, -0.62, 0.12],
    [0.88, 0.32, 0.1],
  ],
};

/**
 * A few of the real screws travel on towards the viewer and are out of focus
 * there. They are moved, not added: every frame holds the counts of the list.
 */
function flyPast(fittings: SceneFitting[], s: number, last: Camera, shape: Shape): SceneFitting[] {
  const long = fittings.filter((item) => item.type === "confirmat");
  const spots = SPOTS[shape];
  const chosen = new Map(spots.map((spot, i) => [long[Math.floor(((i + 0.5) * long.length) / spots.length)]!.id, { spot, i }]));
  const way = smooth(Math.min(1, Math.max(0, (s - 0.3) / 0.7)));
  const back = [last.at[0] - last.to[0], last.at[2] - last.to[2]] as const;
  const distance = Math.hypot(...back);
  const [nx, nz] = [back[0] / distance, back[1] / distance];
  const half = 18 / last.lens;
  const shift = (last.to[1] - last.at[1]) / distance;
  const { width, height } = FRAME[shape];
  return fittings.map((item) => {
    const pick = chosen.get(item.id);
    if (!pick && !item.tumble) return item;
    // The scene builder sends some screws ahead for its own camera: those go back to their boards.
    const { tumble: _, ...plain } = item;
    const offset = placeOf(storyPlan, item.id, shape, s);
    if (!pick) return { ...plain, offset };
    const [u, v, share] = pick.spot;
    const depth = distance * share;
    const goal: Vec3 = [
      last.at[0] - nx * depth + nz * u * half * depth,
      last.at[1] + (shift + v * half * (height / width)) * depth,
      last.at[2] - nz * depth - nx * u * half * depth,
    ];
    const moved = offset.map((from, a) => {
      const middle = item.at[a]! + (item.axis[a]! * item.length) / 2;
      return Math.round((from + (goal[a]! - middle - from) * way) * 100) / 100;
    }) as unknown as Vec3;
    const turn = (n: number) => Math.round(way * n * 10) / 10;
    return { ...plain, offset: moved, tumble: [turn(130 + 37 * pick.i), turn(-80 + 61 * pick.i), turn(60 - 45 * pick.i)] };
  });
}
