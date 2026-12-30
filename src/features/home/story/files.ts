import type { Shape } from "./camera";

/** Frames between "together" (0) and "in pieces" (last). Played backwards on the way home. */
export const APART_FRAMES = 48;
/** Steps in which the doors open in the finished room: one frame more than steps. */
export const DOOR_FRAMES = 4;

/** A phone held upright. A tablet has the wide picture in a box of its own. The same border as in story.module.css. */
export const TALL = "(max-aspect-ratio: 5/8), (max-aspect-ratio: 1/1) and (max-width: 599px)";
/** Where a picture is held that is larger than its place: shares of what is cut off left and above, by the shape of the screen. As .cover in story.module.css. */
export function anchorOf(shape: Shape, aspect: number): { x: number; y: number } {
  if (shape === "tall") return { x: 0.5, y: 1 };
  return { x: aspect <= 1.5 ? 0.9 : 0.75, y: 0.55 };
}

export type FrameName = `apart-${number}` | `home-${number}`;
export const framePath = (shape: Shape, name: FrameName) => `/hero/${shape}/${name}.webp`;

/** All frames, a rough story first and the steps between afterwards, so early scrolling already shows something. */
export function frameOrder(): FrameName[] {
  const order: FrameName[] = ["home-0", "apart-0", "apart-24", `apart-${APART_FRAMES - 1}`, `home-${DOOR_FRAMES}`];
  for (const step of [8, 4, 2, 1]) for (let i = 0; i < APART_FRAMES; i += step) order.push(`apart-${i}`);
  for (let i = 0; i <= DOOR_FRAMES; i++) order.push(`home-${i}`);
  return [...new Set(order)];
}

/** Rendered pictures of the four scenes, for <RenderImage> and for the time before the frames. */
export const STILLS = ["bosh-1-xona", "bosh-2-ochilgan", "bosh-3-ajratilgan", "bosh-4-xonada"] as const;
export const tallId = (id: string) => `${id}-telefon`;
/** The frame each still is made from. */
export const STILL_FRAMES: readonly FrameName[] = ["home-0", "apart-24", `apart-${APART_FRAMES - 1}`, `home-${DOOR_FRAMES}`];
