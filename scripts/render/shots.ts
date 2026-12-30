import { FURNITURE_KINDS, KIND_SLUGS, MATERIALS, kindOf, type Design, type FurnitureKind, type MaterialId } from "@/lib/contracts";
import { samples } from "@/content/samples";
import { explode } from "@/lib/explode";
import { SHAPES, emberScene, madeOf, roomScene, swatchScene, type RoomOptions, type Scene } from "@/lib/scene";

/** One picture: made only when it is needed, the scene is the only input of Blender. */
export interface Shot {
  id: string;
  scene: () => Scene;
}

/** What each sample shows best; everything not named here is chosen from its slug. */
const STAGING: Record<string, Partial<RoomOptions>> = {
  "eman-yotoqxona-shkafi": { doors: "some", window: "left" },
  "devordan-devorgacha-oq": { doors: "some", window: "left", floor: ["rug", "bench"] },
  "ochiq-eman-shkaf": { window: "right", floor: ["rug", "chair", "plant"] },
  "mat-yashil-shkaf": { doors: "closed", window: "right", floor: ["rug", "pouf", "plant"] },
  "kozguli-yolak-shkafi": { doors: "closed", window: "right", yaw: -24, floor: ["bench", "basket"] },
  "shpon-kechki-shkaf": { doors: "some", window: "right", floor: ["rug", "lamp"] },
  "shisha-eshikli-garderob": { doors: "closed", window: "right" },
  "bolalar-shkafi": { doors: "open", window: "left", yaw: 8, floor: ["rug", "basket"] },
  // Built between walls: from too far aside the near wall hides its end.
  "kiyim-xonasi-eman": { window: "left", yaw: 10 },
  "kichik-kiyim-burchagi": { window: "left", yaw: 3, floor: ["rug", "lamp"] },
  "yashil-oshxona": { window: "left", yaw: 9 },
  // Too narrow to share its place with a chair.
  "tor-kitob-javoni": { floor: ["rug", "lamp", "plant"] },
  // The chair must not stand between the camera and the drawers.
  "ish-stoli-tortmali": { window: "left", yaw: 22 },
  "yotoq-tumbasi": { window: "right", floor: ["bed"], seed: 12 },
  "past-tv-tumba": { window: "right", floor: ["rug", "plant"] },
  "past-javon": { yaw: 2, window: "left", floor: ["rug", "plant", "mirror"] },
  "toq-kulrang-shkaf": { doors: "some", window: "left", floor: ["rug", "lamp"] },
  "kiyim-xonasi-oq": { window: "left", yaw: 12, floor: ["rug", "bench"] },
  "uy-kutubxonasi": { window: "right", yaw: -4, floor: ["rug", "plant"] },
  "yashil-komod": { window: "right", floor: ["rug", "plant"] },
};

/** The picture of a kind: one of its samples with another crop, seen from another side. */
const FACES: Record<FurnitureKind, string> = {
  wardrobe: "mat-yashil-shkaf",
  "walk-in": "kiyim-xonasi-eman",
  chest: "sakkiz-tortmali-komod",
  tv: "tokchali-tv-devor",
  bookcase: "uy-kutubxonasi",
  desk: "ish-stoli-tortmali",
  kitchen: "yashil-oshxona",
};

/** The wardrobe of the story on the front page. */
export const STORY = "eman-yotoqxona-shkafi";

export function allShots(): Shot[] {
  const shots: Shot[] = [];
  const add = (id: string, scene: (id: string) => Scene) => shots.push({ id, scene: () => scene(id) });
  const ember = (design: Design, t: number, extra: Partial<Parameters<typeof emberScene>[0]> = {}) => (id: string) =>
    emberScene({ id, design, shape: SHAPES.wide, plan: explode(madeOf(design)), t, ...extra });

  const story = samples.find((sample) => sample.slug === STORY)!;
  for (const [suffix, shape] of [["", SHAPES.screen], ["-telefon", SHAPES.phone]] as const) {
    // Same camera in all three, so one picture turns into the next.
    const steady = { shape, steady: true, seed: 5, ...(suffix && { spread: [0.85, 1.7, 0.72] as [number, number, number], yaw: -61, pitch: 22 }) };
    add(`bosh-1-yigilgan${suffix}`, ember(story, 0, steady));
    add(`bosh-2-yarim${suffix}`, ember(story, 0.5, steady));
    add(`bosh-3-ajratilgan${suffix}`, ember(story, 1, steady));
    add(`bosh-4-xonada${suffix}`, (id) => roomScene({ id, design: story, shape, room: "light", doors: "some", window: "left", yaw: 18, seed: 5 }));
  }

  for (const sample of samples) {
    add(`namuna-${sample.slug}`, (id) => roomScene({ id, design: sample, shape: SHAPES.wide, room: sample.room, ...STAGING[sample.slug] }));
    // Kitchens are long: with the whole way of every board they would be small in the picture.
    add(`namuna-${sample.slug}-ajratilgan`, ember(sample, 1, kindOf(sample.spec) === "kitchen" ? { spread: [0.55, 0.35, 0.75] } : {}));
  }

  for (const kind of FURNITURE_KINDS) {
    for (const [suffix, shape] of [["", SHAPES.screen], ["-telefon", SHAPES.phone]] as const) {
      // On a phone the long kitchen would lose both ends, the small one fits.
      const slug = suffix && kind === "kitchen" ? "kichik-oq-oshxona" : FACES[kind];
      const sample = samples.find((item) => item.slug === slug && kindOf(item.spec) === kind);
      if (!sample) continue;
      add(`tur-${KIND_SLUGS[kind]}${suffix}`, (id) =>
        roomScene({ id, design: sample, shape, room: sample.room, ...STAGING[sample.slug], ...(kind === "wardrobe" && { doors: "some" as const }), window: "left", yaw: sample.spec.mount === "wall-to-wall" ? 9 : 16, seed: 40 }),
      );
    }
  }

  for (const finish of Object.keys(MATERIALS) as MaterialId[]) add(`material-${finish}`, (id) => swatchScene({ id, finish, shape: SHAPES.square }));
  return shots;
}
