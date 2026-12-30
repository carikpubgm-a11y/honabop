/** Everything the scene needs to know, a pure function of scroll progress. */
export interface StoryState {
  /** Position between the camera shots below, 0 to 5. */
  shot: number;
  /** Outline drawn with the pencil. */
  draw: number;
  /** Edges that turn the elevation into a 3D frame. */
  edges: number;
  /** Shading that gives the frame volume. */
  volume: number;
  dims: number;
  /** Fabric rising from the floor to the top. */
  reveal: number;
  /** Position between the three fabrics, 0 to 2. */
  fabric: number;
  /** Paper turning into a room. */
  room: number;
}

/** Middle of each scene's rest, where focus and the static pictures land. */
export const REST_POINTS = [0.18, 0.43, 0.72, 0.97] as const;

/** The camera shot of each scene at rest. */
export const REST_SHOTS = [0, 1, 4, 5] as const;

/** Part of the outline that is on the sheet before any scrolling. */
export const START_DRAW = 0.44;

export const createStoryState = (): StoryState => ({
  shot: 0,
  draw: START_DRAW,
  edges: 0,
  volume: 0,
  dims: 0,
  reveal: 0,
  fabric: 0,
  room: 0,
});

interface Shot {
  /** Degrees around the sofa, positive towards its left arm side seen from the front right. */
  azimuth: number;
  elevation: number;
  /** A very long lens at first, so the drawing looks flat. */
  fov: number;
  /** [scale, vertical position of the sofa centre] per layout. */
  wide: [number, number];
  narrow: [number, number];
}

const shots: Shot[] = [
  { azimuth: 0, elevation: 0, fov: 2, wide: [1, 0.69], narrow: [1, 0.62] },
  { azimuth: 35, elevation: 17, fov: 24, wide: [0.79, 0.65], narrow: [0.79, 0.61] },
  { azimuth: 27, elevation: 13, fov: 27, wide: [1, 0.68], narrow: [0.94, 0.63] },
  { azimuth: 8, elevation: 11, fov: 28, wide: [1, 0.68], narrow: [0.94, 0.63] },
  { azimuth: -14, elevation: 11, fov: 28, wide: [1, 0.68], narrow: [0.94, 0.63] },
  { azimuth: -20, elevation: 7, fov: 32, wide: [0.76, 0.73], narrow: [0.84, 0.66] },
];

export type Layout = "wide" | "narrow" | "side";

/** The same breakpoints as in hero.module.css. */
export const layoutFor = (width: number, height: number): Layout =>
  height <= 560 && width > height ? "side" : width >= 768 ? "wide" : "narrow";

export interface Framing {
  azimuth: number;
  elevation: number;
  fov: number;
  /** Screen pixels per metre at the sofa centre. */
  scale: number;
  /** Where the sofa centre is on screen, in pixels. */
  x: number;
  y: number;
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** hero.module.css repeats the first shot for the SVG sketch: keep both in step. */
export function framingAt(shot: number, width: number, height: number, rem = 16): Framing {
  const index = Math.min(shots.length - 2, Math.floor(shot));
  const t = shot - index;
  const a = shots[index]!;
  const b = shots[index + 1]!;
  const layout = layoutFor(width, height);
  const side = layout === "side";
  const key = layout === "wide" ? "wide" : "narrow";
  const base =
    layout === "wide" ? Math.min(0.3 * width, 0.47 * height) : side ? Math.min(0.2 * width, 0.6 * height) : Math.min(0.4 * width, 0.3 * height);
  // Larger text takes more of a narrow screen: the furniture makes room for it.
  const drop = layout === "narrow" ? Math.max(0, Math.min((rem - 16) * 22, 0.16 * height)) : 0;
  return {
    azimuth: lerp(a.azimuth, b.azimuth, t),
    elevation: lerp(a.elevation, b.elevation, t),
    fov: lerp(a.fov, b.fov, t),
    scale: base * lerp(a[key][0], b[key][0], t),
    x: width * (side ? 0.73 : layout === "wide" ? 0.54 : 0.5),
    y: height * (side ? 0.56 : lerp(a[key][1], b[key][1], t)) + drop,
  };
}
