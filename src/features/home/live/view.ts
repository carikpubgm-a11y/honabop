import type { MaterialId, SectionKind, WardrobeSpec } from "@/lib/contracts";
import type { Camera } from "@/lib/scene";
import { project } from "../story/camera";

/** Pixels of one picture. A wide screen cuts its sides, a phone its floor and ceiling. */
export const SIZE = { width: 1170, height: 900 } as const;

export const MIN = 800;
export const MAX = 2700;
export const STEP = 100;
export const START = 1800;
export const WIDTHS = Array.from({ length: (MAX - MIN) / STEP + 1 }, (_, i) => MIN + i * STEP);

/** From the left; a wider wardrobe gets the next one. */
const INSIDE: SectionKind[] = ["rail", "shelves", "drawers", "rail"];

export const specOf = (width: number): WardrobeSpec => ({
  width,
  height: 2300,
  depth: 600,
  sections: INSIDE.slice(0, Math.ceil(width / 700)),
  doors: true,
  mount: "freestanding",
});

const LENS = 34;
const YAW = (-20 * Math.PI) / 180;
const EYE = 1300;

/** Always from the same side; only the widest ones are seen from a little further. */
export function cameraFor(width: number): Camera {
  const across = Math.max(4500, (width + 330) * 1.54);
  const distance = (across * LENS) / 36;
  const [x, z] = [width / 2 - 100, 300];
  const at = (away: number, y: number) => [x + Math.sin(YAW) * away, y, z + Math.cos(YAW) * away] as const;
  return { at: at(distance, EYE), to: at(0, 1290), level: true, lens: LENS, aperture: 0, focus: Math.round(distance) };
}

/** Made by scripts/home-frames.ts from the scene of the same wardrobe. */
export const pictureOf = (board: MaterialId, width: number) => `/hero/eni/${board}-${width}.webp`;

/** Between the wardrobe and the line with its width, mm. */
const ABOVE = 110;

/** The width drawn above the front edge, in pixels of the picture. */
export function sizeLine(width: number) {
  const camera = cameraFor(width);
  const { height, depth } = specOf(width);
  const see = (x: number, y: number) => {
    const spot = project(camera, SIZE.width / SIZE.height, [x, y, depth]);
    return { x: Math.round(spot.x * SIZE.width * 10) / 10, y: Math.round(spot.y * SIZE.height * 10) / 10 };
  };
  return { from: see(0, height + ABOVE), to: see(width, height + ABOVE), feet: [see(0, height), see(width, height)] as const };
}
