import type { SectionKind, WardrobeSpec } from "@/lib/contracts";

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
