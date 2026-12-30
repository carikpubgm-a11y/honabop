import { z } from "zod";

/** Point or direction in the axes of `Part`: x right, y up, z towards the viewer, mm. Halves are allowed: the middle of a 3 mm board is 1.5. */
export type Vec3 = readonly [number, number, number];

export const hardwareTypeSchema = z.enum([
  /** Euro screw through one board into the edge of another. */
  "confirmat",
  "dowel",
  /** Eccentric cam with its bolt, counted as one set. */
  "cam",
  "shelf-pin",
  "hinge",
  "hinge-screw",
  /** Left and right runner of one drawer, counted as one pair. */
  "slide-pair",
  "slide-screw",
  "handle",
  "handle-screw",
  "rail-holder",
  "rail-holder-screw",
  "back-nail",
  "leg",
  "leg-screw",
  "wall-bracket",
  "wall-bracket-screw",
  /** Joins two carcasses standing side by side. */
  "unit-bolt",
  /** Holds a worktop or desk top from below. */
  "worktop-screw",
  /** Face to face: a drawer front to its box, 4×30. */
  "board-screw",
  /** Holds a kitchen plinth to a front leg. */
  "plinth-clip",
]);
export type HardwareType = z.infer<typeof hardwareTypeSchema>;
export const HARDWARE_TYPES = hardwareTypeSchema.options;

/** What a fastener touches. "place" is another fastener: a hinge screw joins a hinge to a board. */
export type Anchor =
  | { kind: "part"; id: string }
  | { kind: "place"; id: string }
  | { kind: "wall" }
  | { kind: "floor" };

export interface HardwarePlace {
  /** Unique in the build: "confirmat-12". */
  id: string;
  /** From the head side to the tip side. Never the same thing twice. */
  joins: readonly [Anchor, Anchor];
  /** Centre of the head, or of the mounting face for hinges, handles, legs and brackets. */
  at: Vec3;
  /** Unit vector from the head to the tip: the way it goes in. */
  axis: Vec3;
  /**
   * Room it takes, minimum corner and size. For everything driven into wood it
   * lies inside the two joined boards: nothing may come out through a face.
   */
  box: { x: number; y: number; z: number; w: number; h: number; d: number };
  /** Copied from the parts it holds, for explode groups. */
  section?: number;
  drawer?: number;
  unit?: string;
}

/** One line of the shopping list. */
export interface HardwareItem {
  /** `${type}/${size}` */
  key: string;
  type: HardwareType;
  /** As written on the box: "7×50", "Ø5", "500 mm". */
  size: string;
  /** Diameter and length in mm, for drawing. For fittings: height or length. */
  diameter: number;
  length: number;
  /** Always `places.length`. A "slide-pair" place is one pair, a "cam" place one set. */
  qty: number;
  places: HardwarePlace[];
  /** Names of the rules that put it there, keys of `HardwareRules`. */
  rules: HardwareRuleName[];
}

/** A hole to drill, always derived from hardware places, never typed in by hand. */
export interface DrillHole {
  partId: string;
  placeId: string;
  type: HardwareType;
  /** The face it is drilled from: axis and side. */
  face: "x-" | "x+" | "y-" | "y+" | "z-" | "z+";
  /** Centre on that face, in the axes of the furniture. */
  at: Vec3;
  diameter: number;
  depth: number;
  through: boolean;
}

/* ------------------------------------------------------------------ */
/* The rules. This is the one place where counts and spacing are set.  */
/* A maker can change them; until then they are shown as unconfirmed.  */
/* ------------------------------------------------------------------ */

const count = (min: number, max: number) => z.number().int().min(min).max(max);
const mm = (min: number, max: number) => z.number().int().min(min).max(max);

export const hardwareRulesSchema = z.object({
  /** Boards that carry load, e.g. bottom to side. By joint length. */
  carcassJoint: z.object({
    /** "cam": hidden, for the outer sides. "confirmat": screwed through, head visible. */
    outerSides: z.enum(["confirmat", "cam"]),
    /** From each end of the joint to the first fastener. */
    endMm: mm(20, 120),
    /** Fasteners stand no further apart than this. */
    maxStepMm: mm(100, 500),
    min: count(2, 4),
  }),
  /** Wooden pins next to the screws that keep the boards in line. */
  dowels: z.object({ perJoint: count(0, 4), minJointMm: mm(100, 1000) }),
  /** Free shelves lie on pins. A shelf longer than `extraFromMm` gets two more. */
  shelfPins: z.object({ perShelf: count(4, 8), extraFromMm: mm(600, 1300) }),
  /** By door height, then one more above `heavyKg`. */
  hinges: z.object({
    byHeight: z.array(z.object({ upToMm: mm(300, 3000), count: count(2, 8) })).min(1).max(8),
    heavyKg: z.number().min(5).max(60),
    /** Centre of the first and last hinge from the end of the door. */
    endMm: mm(60, 200),
    screwsPerHinge: count(2, 6),
  }),
  slides: z.object({ screwsPerPair: count(6, 24) }),
  handles: z.object({ screwsPerHandle: count(1, 4) }),
  hangingRail: z.object({ holdersPerRail: count(2, 3), screwsPerHolder: count(1, 4) }),
  /** HDF backs and drawer bottoms. */
  nails: z.object({ stepMm: mm(50, 300), endMm: mm(10, 60) }),
  legs: z.object({ maxStepMm: mm(400, 1200), screwsPerLeg: count(1, 6) }),
  /** Tall or hung furniture is fixed to the wall. */
  wallBrackets: z.object({ fromHeightMm: mm(600, 2700), maxStepMm: mm(300, 1500), min: count(1, 4), screwsPerBracket: count(2, 6) }),
  unitBolts: z.object({ perJoint: count(2, 8) }),
  worktopScrews: z.object({ perStretcher: count(1, 4) }),
  /** Two boards lying face to face. */
  boardScrews: z.object({ perJoint: count(2, 8) }),
  /** false until a maker has checked them: "tasdiqlanmagan" is shown next to every list. */
  confirmed: z.boolean(),
});
export type HardwareRules = z.infer<typeof hardwareRulesSchema>;
export type HardwareRuleName = Exclude<keyof HardwareRules, "confirmed">;

/** Common shop practice for 16 mm LDSP, not yet checked by a craftsman. */
export const DEFAULT_HARDWARE_RULES: HardwareRules = {
  carcassJoint: { outerSides: "confirmat", endMm: 50, maxStepMm: 300, min: 2 },
  dowels: { perJoint: 2, minJointMm: 250 },
  shelfPins: { perShelf: 4, extraFromMm: 900 },
  hinges: {
    byHeight: [
      { upToMm: 900, count: 2 },
      { upToMm: 1600, count: 3 },
      { upToMm: 2000, count: 4 },
      { upToMm: 3000, count: 5 },
    ],
    heavyKg: 22,
    endMm: 100,
    screwsPerHinge: 4,
  },
  slides: { screwsPerPair: 12 },
  handles: { screwsPerHandle: 2 },
  hangingRail: { holdersPerRail: 2, screwsPerHolder: 2 },
  nails: { stepMm: 150, endMm: 20 },
  legs: { maxStepMm: 800, screwsPerLeg: 4 },
  wallBrackets: { fromHeightMm: 1200, maxStepMm: 900, min: 2, screwsPerBracket: 2 },
  unitBolts: { perJoint: 4 },
  worktopScrews: { perStretcher: 2 },
  boardScrews: { perJoint: 4 },
  confirmed: false,
};
