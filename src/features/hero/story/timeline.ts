import { gsap } from "gsap";
import { START_DRAW, type StoryState } from "./shots";

/** [fade in from, fade in to, fade out from, fade out to] in hero progress. */
const copyWindows = [
  [0, 0, 0.206, 0.22],
  [0.225, 0.241, 0.472, 0.484],
  [0.487, 0.499, 0.75, 0.762],
  [0.766, 0.782, 1, 1],
] as const;

/** The scene whose text belongs to this progress. */
export const sceneAt = (progress: number) => {
  const scene = copyWindows.findIndex(([, , , gone]) => progress < gone);
  return scene < 0 ? copyWindows.length - 1 : scene;
};

/**
 * The whole story on one timeline of length 1. Rests: 0.145-0.206, 0.366-0.472,
 * 0.585-0.61 plus 0.695-0.75, 0.92-1.
 */
export function buildTimeline(state: StoryState, copies: HTMLElement[]): gsap.core.Timeline {
  const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
  const span = (key: keyof StoryState, from: number, to: number, start: number, end: number) =>
    tl.fromTo(state, { [key]: from }, { [key]: to, duration: end - start, immediateRender: false }, start);

  span("draw", START_DRAW, 1, 0, 0.145);

  span("shot", 0, 1, 0.22, 0.32);
  span("edges", 0, 1, 0.222, 0.3);
  span("volume", 0, 1, 0.235, 0.315);
  span("dims", 0, 1, 0.312, 0.366);

  span("dims", 1, 0, 0.476, 0.5);
  span("shot", 1, 2, 0.5, 0.585);
  span("reveal", 0, 1, 0.502, 0.585);
  span("shot", 2, 3, 0.61, 0.65);
  span("fabric", 0, 1, 0.61, 0.645);
  span("shot", 3, 4, 0.655, 0.695);
  span("fabric", 1, 2, 0.66, 0.695);

  span("shot", 4, 5, 0.76, 0.92);
  span("room", 0, 1, 0.765, 0.9);

  copies.forEach((copy, i) => {
    const [inFrom, inTo, outFrom, outTo] = copyWindows[i]!;
    if (inTo > inFrom) {
      tl.fromTo(copy, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: inTo - inFrom, immediateRender: false }, inFrom);
    }
    if (outTo > outFrom) {
      tl.fromTo(copy, { opacity: 1, y: 0 }, { opacity: 0, y: -18, duration: outTo - outFrom, immediateRender: false }, outFrom);
    }
    tl.set(copy, { pointerEvents: "auto" }, inFrom);
    if (outTo < 1) tl.set(copy, { pointerEvents: "none" }, outFrom);
  });

  // Pins the length to exactly 1 so that positions above are scroll shares.
  tl.set({}, {}, 1);
  return tl;
}
