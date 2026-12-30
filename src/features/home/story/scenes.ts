import { findSample } from "@/content/samples";
import { type Design } from "@/lib/contracts";
import { explode } from "@/lib/explode";
import { emberScene, madeOf, roomScene, type Scene, type SceneFitting } from "@/lib/scene";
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
  const size = image(shape, samplesAt(shape, s));
  const camera = { ...cameraAt(storyBuild, storyPlan, shape, s), aperture: 8 };
  const base = emberScene({ id, design: storyDesign, plan: storyPlan, t: s, seed: SEED, spread: SPREAD[shape], shape: size });
  return { ...base, camera, fittings: atHome(base.fittings, s, shape), image: size };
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

/** The same room before the furniture comes: the empty wall that is measured. */
export function placeScene(id: string, shape: Shape): Scene {
  return { ...homeScene(id, shape, 0), pieces: [], fittings: [], holes: [], things: [] };
}

/** Narrow boards far from the lamp stay grainy with few samples: the still frames and the tall ones near the end get more. */
const samplesAt = (shape: Shape, s: number) => ([24, APART_FRAMES - 1].some((frame) => s === frame / (APART_FRAMES - 1)) || (shape === "tall" && s > 0.68) ? 144 : 32);

/** Every screw stays with its board: the scene builder sends some ahead for its own camera, and near this one they are only blots. */
function atHome(fittings: SceneFitting[], s: number, shape: Shape): SceneFitting[] {
  return fittings.map(({ tumble, ...item }) => (tumble ? { ...item, offset: placeOf(storyPlan, item.id, shape, s) } : item));
}
