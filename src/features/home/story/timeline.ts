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
export const REST_POINTS = [0, 0.35, 0.62, 0.99] as const;
/** Share of the way apart in the second scene: the doors are off, the inside can be seen. */
export const HALF_APART = 16 / 47;

const ramp = (p: number, from: number, to: number) => Math.min(1, Math.max(0, (p - from) / (to - from)));
/** In between `a` and `b`, out between `c` and `d`. */
const window4 = (p: number, a: number, b: number, c: number, d: number) => Math.min(ramp(p, a, b), 1 - ramp(p, c, d));

export function storyAt(progress: number): StoryState {
  const p = Math.min(1, Math.max(0, progress));
  const away = HALF_APART * smooth(ramp(p, 0.13, 0.31)) + (1 - HALF_APART) * smooth(ramp(p, 0.39, 0.55));
  const home = smooth(ramp(p, 0.7, 0.87));
  return {
    apart: away * (1 - home),
    room: p < 0.5 ? 1 - smooth(ramp(p, 0.06, 0.16)) : smooth(ramp(p, 0.86, 0.93)),
    doors: smooth(ramp(p, 0.92, 0.97)),
    labels: window4(p, 0.54, 0.57, 0.68, 0.7),
    copies: [1 - ramp(p, 0.06, 0.09), window4(p, 0.19, 0.22, 0.38, 0.4), window4(p, 0.5, 0.53, 0.68, 0.7), ramp(p, 0.91, 0.94)],
  };
}

/** The scene whose words belong to this progress. */
export const sceneAt = (p: number) => (p < 0.13 ? 0 : p < 0.45 ? 1 : p < 0.8 ? 2 : 3);
