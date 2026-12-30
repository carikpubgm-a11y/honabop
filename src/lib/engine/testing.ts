import { hardwareRulesSchema, type HardwareRules, type Interior, type SectionKind, type WardrobeSpec } from "@/lib/contracts";

/** Seeded generators shared by the engine tests. */
export function seeded(seed: number) {
  let state = seed;
  const next = () => (state = (state * 16807) % 2147483647) / 2147483647;
  const int = (min: number, max: number) => Math.floor(min + next() * (max - min + 1));
  return { next, int };
}
export type Random = ReturnType<typeof seeded>;

const KINDS: SectionKind[] = ["shelves", "rail", "drawers"];
export const randomKind = ({ int }: Random) => KINDS[int(0, 2)]!;

/** Any order inside the limits, as in reference/test.js. */
export function anySpec(random: Random): WardrobeSpec {
  const { int, next } = random;
  return {
    width: int(400, 2740),
    height: int(600, 2700),
    depth: int(300, 800),
    doors: next() < 0.7,
    sections: Array.from({ length: int(1, 6) }, () => randomKind(random)),
    mount: next() < 0.5 ? "freestanding" : "wall-to-wall",
  };
}

/** A typical wardrobe with doors, as in reference/nest.js. */
export function typicalSpec(random: Random): WardrobeSpec {
  const { int } = random;
  return {
    width: int(80, 270) * 10,
    height: int(180, 260) * 10,
    depth: int(45, 65) * 10,
    doors: true,
    sections: Array.from({ length: int(1, 4) }, () => randomKind(random)),
    mount: "freestanding",
  };
}

/** Any rules the schema allows. */
export function anyRules({ int, next }: Random): HardwareRules {
  return hardwareRulesSchema.parse({
    carcassJoint: { outerSides: next() < 0.5 ? "cam" : "confirmat", endMm: int(20, 120), maxStepMm: int(100, 500), min: int(2, 4) },
    dowels: { perJoint: int(0, 4), minJointMm: int(100, 1000) },
    shelfPins: { perShelf: int(4, 8), extraFromMm: int(600, 1300) },
    hinges: {
      byHeight: [
        { upToMm: int(600, 900), count: 2 },
        { upToMm: int(901, 1500), count: int(2, 3) },
        { upToMm: int(1501, 2000), count: int(3, 5) },
        { upToMm: 3000, count: int(4, 8) },
      ],
      heavyKg: int(5, 60),
      endMm: int(60, 200),
      screwsPerHinge: int(2, 6),
    },
    slides: { screwsPerPair: int(6, 24) },
    handles: { screwsPerHandle: int(1, 4) },
    hangingRail: { holdersPerRail: int(2, 3), screwsPerHolder: int(1, 4) },
    nails: { stepMm: int(50, 300), endMm: int(10, 60) },
    legs: { maxStepMm: int(400, 1200), screwsPerLeg: int(1, 6) },
    wallBrackets: { fromHeightMm: int(600, 2700), maxStepMm: int(300, 1500), min: int(1, 4), screwsPerBracket: int(2, 6) },
    unitBolts: { perJoint: int(2, 8) },
    worktopScrews: { perStretcher: int(1, 4) },
    boardScrews: { perJoint: int(2, 8) },
    confirmed: false,
  });
}

/** Widths, shelves and drawers moved about at random. Mostly possible, sometimes not. */
export function anyInterior({ int, next }: Random, { width, height, sections }: WardrobeSpec): Interior {
  const n = sections.length;
  const inner = width - (n + 1) * 16;
  const room = height - 112;
  const widths = Array.from({ length: n }, () => Math.floor(inner / n));
  for (let i = 1; i < n; i++) {
    const move = int(0, Math.max(0, Math.min(300, widths[i]! - 200)));
    widths[i]! -= move;
    widths[i - 1]! += move;
  }
  widths[0]! += inner - widths.reduce((s, w) => s + w, 0);
  const heights = () => {
    const list: number[] = [];
    for (let y = int(100, 700); y < room - 116; y += 16 + int(100, 900)) list.push(y);
    return list.slice(0, 12);
  };
  return {
    ...(next() < 0.7 && { widths }),
    ...(next() < 0.7 && { shelves: sections.map((kind) => (next() < 0.3 ? null : kind === "drawers" ? heights().filter((y) => y > 700) : heights())) }),
    ...(next() < 0.5 && { drawers: sections.map(() => (next() < 0.5 ? null : int(1, 5))) }),
  };
}
