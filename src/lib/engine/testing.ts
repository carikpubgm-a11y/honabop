import {
  KIND_LIMITS,
  hardwareRulesSchema,
  type FurnitureKind,
  type HardwareRules,
  type Interior,
  type KitchenSpec,
  type SectionKind,
  type SpecOf,
  type WardrobeSpec,
} from "@/lib/contracts";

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

const list = <T>(random: Random, min: number, max: number, from: readonly T[]): T[] =>
  Array.from({ length: random.int(min, max) }, () => from[random.int(0, from.length - 1)]!);

/** Any order of a kind inside its limits, possible or not. */
export const ANY_ORDER = {
  wardrobe: anySpec,
  chest: (r) => ({
    kind: "chest", ...outer(r, "chest"), columns: list(r, 1, 4, ["drawers", "drawers", "door", "open"]), rows: r.int(1, 6), base: pick(r, ["plinth", "legs"]),
  }),
  bookcase: (r) => ({
    kind: "bookcase", ...outer(r, "bookcase"), columns: r.int(1, 8), rows: r.int(2, 8), closedRows: r.int(0, 3), base: pick(r, ["plinth", "legs"]),
  }),
  "walk-in": (r) => ({ kind: "walk-in", ...outer(r, "walk-in"), sections: list(r, 1, 8, KINDS) }),
  desk: (r) => ({
    kind: "desk", ...outer(r, "desk"), left: pick(r, ["panel", "drawers", "shelves"]), right: pick(r, ["panel", "drawers", "shelves"]), hutch: r.next() < 0.4,
  }),
  tv: (r) => {
    const size = outer(r, "tv");
    const upper = pick(r, ["none", "shelf", "cabinets"] as const);
    const lowHeight = r.int(250, 700);
    return {
      kind: "tv", ...size, lowHeight, columns: list(r, 2, 6, ["drawer", "door", "open"]), upper, base: pick(r, ["plinth", "legs", "wall"]),
      height: upper === "none" && r.next() < 0.95 ? lowHeight : size.height,
      screen: r.next() < 0.4 ? 0 : r.int(24, 98),
    };
  },
  kitchen: (r) => {
    const size = outer(r, "kitchen");
    const counterHeight = r.int(800, 950);
    const lower: KitchenSpec["lower"] = fill(r, size.width, ["door", "drawers", "sink", "hob", "oven", "dishwasher"] as const);
    // The second sink or oven is mostly turned into a cupboard, so that most orders make sense.
    const once = new Set<string>();
    for (const m of lower) {
      if (m.type === "door" || m.type === "drawers") continue;
      if (once.has(m.type) && r.next() < 0.97) m.type = "door";
      once.add(m.type);
    }
    const low = r.next() < 0.2;
    return {
      kind: "kitchen", ...size, counterHeight, lower, upperDepth: r.int(280, 380),
      upper: low ? [] : fill(r, size.width, ["door", "door", "open", "hood"] as const),
      height: low ? counterHeight : r.next() < 0.9 ? r.int(counterHeight + 960, 2700) : size.height,
    };
  },
} satisfies { [K in FurnitureKind]: (random: Random) => SpecOf<K> };

/** Modules that add up to `width`, mostly of the widths that appliances need. */
function fill<T extends string>(random: Random, width: number, types: readonly T[]): { type: T; width: number }[] {
  const row: { type: T; width: number }[] = [];
  let rest = width;
  while (rest > 0 && row.length < 10) {
    const type = pick(random, types);
    const fixed = type === "oven" || type === "dishwasher" ? (type === "dishwasher" && row.length === 0 ? 616 : 600) : random.int(150, 1000);
    const w = rest - fixed < 150 ? rest : fixed;
    row.push({ type, width: Math.min(1000, w) });
    rest -= Math.min(1000, w);
  }
  return row;
}

function pick<T>(random: Random, from: readonly T[]): T {
  return from[random.int(0, from.length - 1)]!;
}

function outer(random: Random, kind: keyof typeof KIND_LIMITS) {
  const { width, height, depth } = KIND_LIMITS[kind];
  return {
    width: random.int(width.min, width.max),
    height: random.int(height.min, height.max),
    depth: random.int(depth.min, depth.max),
    mount: pick(random, ["freestanding", "wall-to-wall"] as const),
  };
}
