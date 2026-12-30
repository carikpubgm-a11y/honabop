/**
 * The niche of the measuring page, in millimetres: x to the right, y up, z towards the viewer.
 * The picture (scripts/render/olchash) and the dimension lines on top of it are both drawn
 * from these numbers, so a line always ends exactly at the wall.
 */
export const NICHE = {
  /** Between the walls: at the floor, in the middle, under the beam. Old walls are never parallel. */
  widths: [1858, 1851, 1846],
  /** Floor to beam: left, middle, right. */
  heights: [2612, 2604, 2598],
  /** Back wall to the edge of the side wall. */
  depth: 640,
  ceiling: 2740,
  /** Heights and places the tape is held at. */
  widthsAt: [140, 1320, 2440],
  heightsAt: [260, 925, 1590],
  skirting: { height: 90, depth: 16 },
  /** Middle of the socket on the back wall, its size, and how far a plug stands out. */
  socket: { x: 1480, y: 300, size: 84, plug: 45 },
} as const;

type Triple = readonly [number, number, number];
/** Left wall upright, right wall leaning in towards the top. */
export const rightWall = (y: number) => along(NICHE.widthsAt, NICHE.widths, y);
export const beam = (x: number) => along(NICHE.heightsAt, NICHE.heights, x);

function along(at: Triple, value: Triple, here: number): number {
  const i = here < at[1] ? 0 : 1;
  const [a, b, from, to] = [at[i]!, at[i + 1]!, value[i]!, value[i + 1]!];
  return from + ((to - from) * (here - a)) / (b - a);
}

/** One camera looks straight at the wall, the two pictures are different crops of what it sees. */
const CAMERA = { x: 1500, y: 1430, z: 3700 };
export const VIEWS = {
  wide: { left: -2950, right: 2330, bottom: -200, width: 1920, height: 1080 },
  tall: { left: -210, right: 2130, bottom: -135, width: 1200, height: 1500 },
  low: { left: 700, right: 2080, bottom: -110, width: 1320, height: 1100 },
} as const;
export type ViewName = keyof typeof VIEWS;

export interface Point {
  x: number;
  y: number;
}

/** Where a point of the room lies on the picture, in its pixels. `bottom`, `left` and `right` are measured in the plane of the side wall edges. */
export function project(name: ViewName, [x, y, z]: Triple): Point {
  const view = VIEWS[name];
  const near = (CAMERA.z - NICHE.depth) / (CAMERA.z - z);
  const scale = view.width / (view.right - view.left);
  return {
    x: (CAMERA.x + (x - CAMERA.x) * near - view.left) * scale,
    y: view.height - (CAMERA.y + (y - CAMERA.y) * near - view.bottom) * scale,
  };
}

export const renderScene = () => ({ niche: NICHE, camera: CAMERA, views: VIEWS });
