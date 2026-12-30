import { smooth } from "./camera";

/** Everything on the stage, a pure function of how far the story is scrolled. */
export interface StoryState {
  /** 0 furniture together, 1 all pieces in the air. */
  apart: number;
  /** 1 the room, 0 the terracotta stage. */
  room: number;
  /** How far the doors stand open in the finished room. */
  doors: number;
  /** Sizes beside the pieces. */
  labels: number;
  /** Opacity of the words of each scene. Never two at once. */
  copies: readonly [number, number, number, number];
}

/** Middle of the rest of each scene: where a focused button and the tests land. */
export const REST_POINTS = [0, 0.35, 0.65, 0.99] as const;
/** Share of the way apart in the second scene: the doors are off, the inside can be seen. */
export const HALF_APART = 24 / 47;

const ramp = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));
/** In between `a` and `b`, out between `c` and `d`. */
const window4 = (p: number, a: number, b: number, c: number, d: number) => Math.min(ramp(p, a, b), 1 - ramp(p, c, d));

export function storyAt(progress: number): StoryState {
  const p = Math.min(1, Math.max(0, progress));
  const away = HALF_APART * smooth(ramp(p, 0.12, 0.31)) + (1 - HALF_APART) * smooth(ramp(p, 0.4, 0.57));
  const home = smooth(ramp(p, 0.72, 0.87));
  return {
    apart: away * (1 - home),
    room: p < 0.5 ? 1 - smooth(ramp(p, 0.05, 0.15)) : smooth(ramp(p, 0.86, 0.93)),
    doors: smooth(ramp(p, 0.92, 0.97)),
    labels: window4(p, 0.56, 0.59, 0.7, 0.72),
    // One sentence hands over to the next: no stretch of the scroll is without words.
    copies: [1 - ramp(p, 0.07, 0.1), window4(p, 0.11, 0.14, 0.5, 0.52), window4(p, 0.53, 0.55, 0.85, 0.87), ramp(p, 0.88, 0.91)],
  };
}

/** The scene whose words belong to this progress. */
export const sceneAt = (p: number) => (p < 0.105 ? 0 : p < 0.525 ? 1 : p < 0.875 ? 2 : 3);
