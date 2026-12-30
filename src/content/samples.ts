import { FURNITURE_KINDS, kindOf, type FurnitureKind, type Sample } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";

/**
 * Ready designs. Sizes come from ordinary flats: ceilings of 2.5 to 2.7 m,
 * bedroom walls of 3 to 4 m, corridors where 400 mm of depth is all there is.
 * Every one is built by the engine without errors (samples.test.ts).
 */
const ALL: Sample[] = [
  // Wardrobes
  {
    slug: "eman-yotoqxona-shkafi",
    title: "Eman naqshli yotoqxona shkafi",
    text: "Ikki kishilik yotoqxona uchun. Bir tomonda osiladigan kiyim, oʻrtada tokchalar, oʻngda toʻrtta tortma.",
    room: "light",
    style: "zamonaviy",
    spec: { width: 2200, height: 2300, depth: 600, sections: ["rail", "shelves", "drawers"], doors: true, mount: "freestanding" },
    selection: { tier: "economy", variant: 2 },
  },
  {
    slug: "devordan-devorgacha-oq",
    title: "Devordan devorgacha oq shkaf",
    text: "Tokchaga oʻrnatiladi va devor rangida yoʻqolib ketadi. Eni aniq joyida oʻlchanadi.",
    room: "terracotta",
    style: "sokin",
    spec: { width: 2700, height: 2500, depth: 600, sections: ["rail", "drawers", "shelves"], doors: true, mount: "wall-to-wall" },
    selection: { tier: "economy", variant: 1 },
  },
  {
    slug: "ochiq-eman-shkaf",
    title: "Eshiksiz eman naqshli shkaf",
    text: "Kichik xona uchun: eshik ochilishiga joy kerak emas va hamma narsa koʻrinib turadi.",
    room: "sage",
    style: "zamonaviy",
    spec: { width: 1800, height: 2200, depth: 550, sections: ["shelves", "rail", "drawers"], doors: false, mount: "freestanding" },
    selection: { tier: "economy", variant: 3 },
  },
  {
    slug: "mat-yashil-shkaf",
    title: "Mat yashil shkaf",
    text: "Mat plyonkada barmoq izi kam bilinadi. Ikki boʻlimda osma, bittasida tokcha.",
    room: "light",
    style: "sokin",
    spec: { width: 2400, height: 2400, depth: 600, sections: ["rail", "shelves", "rail"], doors: true, mount: "freestanding" },
    selection: { tier: "medium", variant: 1 },
  },
  {
    slug: "kozguli-yolak-shkafi",
    title: "Koʻzguli yoʻlak shkafi",
    text: "Tor yoʻlak uchun 450 mm chuqurlik. Koʻzgu joyni keng koʻrsatadi va chiqishdan oldin asqotadi.",
    room: "loft",
    style: "zamonaviy",
    spec: { width: 1600, height: 2300, depth: 450, sections: ["shelves", "shelves"], doors: true, mount: "freestanding" },
    selection: { tier: "medium", variant: 3 },
  },
  {
    slug: "shpon-kechki-shkaf",
    title: "Tabiiy shponli shkaf",
    text: "Eshiklari haqiqiy eman shponidan. Ichi ham yogʻoch rangida.",
    room: "night",
    style: "klassik",
    spec: { width: 2000, height: 2350, depth: 600, sections: ["rail", "shelves"], doors: true, mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  {
    slug: "shisha-eshikli-garderob",
    title: "Shisha eshikli garderob",
    text: "Alyumin romli shisha ortida kiyim chang tortmaydi, lekin koʻrinib turadi.",
    room: "loft",
    style: "loft",
    spec: { width: 2400, height: 2400, depth: 600, sections: ["rail", "drawers", "shelves", "rail"], doors: true, mount: "freestanding" },
    selection: { tier: "premium", variant: 3 },
  },
  {
    slug: "bolalar-shkafi",
    title: "Bolalar xonasi shkafi",
    text: "Boʻyi 1900 mm, eni 1200 mm. Pastdagi tortmalarga bola oʻzi yetadi.",
    room: "sage",
    style: "sokin",
    spec: { width: 1200, height: 1900, depth: 500, sections: ["drawers", "rail"], doors: true, mount: "freestanding" },
    selection: { tier: "medium", variant: 2 },
  },
  {
    slug: "toq-kulrang-shkaf",
    title: "Toʻq kulrang baland shkaf",
    text: "Boʻyalgan mat MDF, shiftgacha 2650 mm. Eng yuqori tokcha mavsumiy narsalar uchun.",
    room: "loft",
    style: "klassik",
    spec: { width: 2600, height: 2650, depth: 620, sections: ["rail", "drawers", "shelves", "rail"], doors: true, mount: "wall-to-wall" },
    selection: { tier: "premium", variant: 1 },
  },
  // Open wardrobes
  {
    slug: "kiyim-xonasi-eman",
    title: "Eman naqshli kiyim xonasi",
    text: "Alohida xona yoki tokcha uchun ochiq tizim. Uzun kiyim, koʻylak, tortma va tokcha alohida.",
    room: "light",
    style: "zamonaviy",
    spec: { kind: "walk-in", width: 2700, height: 2400, depth: 500, sections: ["rail", "drawers", "shelves", "rail"], mount: "wall-to-wall" },
    selection: { tier: "economy", variant: 3 },
  },
  {
    slug: "kiyim-xonasi-oq",
    title: "Oq kiyim xonasi",
    text: "3,2 metrli devorni toʻliq egallaydi. Ikki kishining kiyimi ikki tomonda.",
    room: "terracotta",
    style: "sokin",
    spec: { kind: "walk-in", width: 3200, height: 2300, depth: 480, sections: ["rail", "shelves", "drawers", "shelves", "rail"], mount: "freestanding" },
    selection: { tier: "economy", variant: 2 },
  },
  {
    slug: "kichik-kiyim-burchagi",
    title: "Kichik kiyim burchagi",
    text: "Kirish xonasidagi 1,4 metr joyga: osma, poyabzal va sumka uchun tokchalar.",
    room: "night",
    style: "loft",
    spec: { kind: "walk-in", width: 1400, height: 2100, depth: 420, sections: ["rail", "shelves"], mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  // Chests
  {
    slug: "sakkiz-tortmali-komod",
    title: "Sakkiz tortmali komod",
    text: "Ikki ustunda sakkizta tortma. Ustiga chiroq yoki koʻzgu qoʻyiladi.",
    room: "sage",
    style: "sokin",
    spec: { kind: "chest", width: 1400, height: 850, depth: 450, columns: ["drawers", "drawers"], rows: 4, base: "legs", mount: "freestanding" },
    selection: { tier: "medium", variant: 2 },
  },
  {
    slug: "yotoq-tumbasi",
    title: "Yotoq yoni tumbasi",
    text: "Eni 450 mm. Ikkita tortma, ustida kitob va chiroqqa joy bor.",
    room: "terracotta",
    style: "klassik",
    spec: { kind: "chest", width: 450, height: 520, depth: 400, columns: ["drawers"], rows: 2, base: "legs", mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  {
    slug: "yashil-komod",
    title: "Mat yashil komod",
    text: "Chapda tortmalar, oʻrtada ochiq tokcha, oʻngda eshik. Mehmonxona yoki yoʻlakka mos.",
    room: "light",
    style: "zamonaviy",
    spec: { kind: "chest", width: 1600, height: 800, depth: 420, columns: ["drawers", "open", "door"], rows: 3, base: "legs", mount: "freestanding" },
    selection: { tier: "medium", variant: 1 },
  },
  // TV
  {
    slug: "past-tv-tumba",
    title: "Past TV tumba",
    text: "2,4 metrli past tumba. Oʻrtadagi ochiq joy qurilmalar uchun, ikki yonda tortma.",
    room: "loft",
    style: "loft",
    spec: { kind: "tv", width: 2400, height: 450, lowHeight: 450, depth: 400, columns: ["drawer", "open", "drawer"], upper: "none", base: "legs", screen: 55, mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  {
    slug: "tokchali-tv-devor",
    title: "Tokchali TV devori",
    text: "Pastda tortmalar, ekran tepasida uzun tokcha. 55 dyuymli televizorga joy hisoblangan.",
    room: "light",
    style: "zamonaviy",
    spec: { kind: "tv", width: 2600, height: 2000, lowHeight: 480, depth: 420, columns: ["drawer", "drawer", "open", "drawer"], upper: "shelf", base: "plinth", screen: 55, mount: "freestanding" },
    selection: { tier: "economy", variant: 2 },
  },
  {
    slug: "yopiq-tv-devor",
    title: "Yopiq shkafli TV devori",
    text: "Tepadagi shkaflar mehmonxonadagi mayda narsani yashiradi. Boʻyalgan toʻq kulrang MDF.",
    room: "night",
    style: "klassik",
    spec: { kind: "tv", width: 3000, height: 2200, lowHeight: 500, depth: 450, columns: ["drawer", "door", "door", "drawer"], upper: "cabinets", base: "plinth", screen: 65, mount: "freestanding" },
    selection: { tier: "premium", variant: 1 },
  },
  // Bookcases
  {
    slug: "uy-kutubxonasi",
    title: "Uy kutubxonasi",
    text: "2,4 metr enda oltita qator. Pastki qator eshikli: hujjat va oʻyinchoq uchun.",
    room: "sage",
    style: "klassik",
    spec: { kind: "bookcase", width: 2400, height: 2300, depth: 320, columns: 4, rows: 6, closedRows: 1, base: "plinth", mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  {
    slug: "tor-kitob-javoni",
    title: "Tor kitob javoni",
    text: "Eni 800 mm: eshik va deraza orasidagi devorga sigʻadi.",
    room: "terracotta",
    style: "sokin",
    spec: { kind: "bookcase", width: 800, height: 2000, depth: 280, columns: 1, rows: 6, closedRows: 0, base: "plinth", mount: "freestanding" },
    selection: { tier: "economy", variant: 1 },
  },
  {
    slug: "past-javon",
    title: "Past keng javon",
    text: "Deraza tagiga yoki divan orqasiga. Ustiga gul va chiroq qoʻyiladi.",
    room: "sage",
    style: "zamonaviy",
    spec: { kind: "bookcase", width: 1800, height: 900, depth: 350, columns: 4, rows: 2, closedRows: 0, base: "legs", mount: "freestanding" },
    selection: { tier: "economy", variant: 3 },
  },
  // Desks
  {
    slug: "ish-stoli-tortmali",
    title: "Tortmali ish stoli",
    text: "Eni 1400 mm. Oʻngdagi tortmalar hujjat va kabel uchun.",
    room: "light",
    style: "zamonaviy",
    spec: { kind: "desk", width: 1400, height: 750, depth: 650, left: "panel", right: "drawers", hutch: false, mount: "freestanding" },
    selection: { tier: "economy", variant: 2 },
  },
  {
    slug: "maktab-oquvchisi-stoli",
    title: "Oʻquvchi stoli, ustki javonli",
    text: "Darslik qoʻl yetadigan joyda. Bir tomonda tortma, bir tomonda tokcha.",
    room: "sage",
    style: "sokin",
    spec: { kind: "desk", width: 1500, height: 750, depth: 600, left: "shelves", right: "drawers", hutch: true, mount: "freestanding" },
    selection: { tier: "medium", variant: 1 },
  },
  {
    slug: "katta-kabinet-stoli",
    title: "Katta kabinet stoli",
    text: "2 metrli stol, ikki yonida tortma. Shpon yuzali, uydagi kabinet uchun.",
    room: "night",
    style: "klassik",
    spec: { kind: "desk", width: 2000, height: 760, depth: 800, left: "drawers", right: "drawers", hutch: false, mount: "freestanding" },
    selection: { tier: "premium", variant: 2 },
  },
  // Kitchens
  {
    slug: "yashil-oshxona",
    title: "Mat yashil oshxona",
    text: "2,8 metrli toʻgʻri oshxona: moyka, idish yuvgich, pech va plita bitta qatorda.",
    room: "light",
    style: "zamonaviy",
    spec: {
      kind: "kitchen", width: 2800, height: 2250, depth: 600, counterHeight: 870, upperDepth: 320, mount: "wall-to-wall",
      // Between walls: the drawers keep the hob an arm away from the side wall.
      lower: [{ type: "sink", width: 600 }, { type: "dishwasher", width: 600 }, { type: "oven", width: 600 }, { type: "hob", width: 600 }, { type: "drawers", width: 400 }],
      upper: [{ type: "door", width: 600 }, { type: "open", width: 600 }, { type: "door", width: 600 }, { type: "hood", width: 600 }, { type: "door", width: 400 }],
    },
    selection: { tier: "medium", variant: 1 },
  },
  {
    slug: "kichik-oq-oshxona",
    title: "Kichik oq oshxona",
    text: "Bir xonali uy uchun 2 metr. Moyka, plita va ikkita tortmali shkaf.",
    room: "terracotta",
    style: "sokin",
    spec: {
      kind: "kitchen", width: 2000, height: 2200, depth: 600, counterHeight: 860, upperDepth: 320, mount: "freestanding",
      lower: [{ type: "sink", width: 600 }, { type: "drawers", width: 800 }, { type: "hob", width: 600 }],
      upper: [{ type: "door", width: 600 }, { type: "door", width: 800 }, { type: "hood", width: 600 }],
    },
    selection: { tier: "economy", variant: 1 },
  },
  {
    slug: "eman-oshxona-tosh-usti",
    title: "Eman shponli, tosh naqshli stol ustli oshxona",
    text: "3,4 metr. Ustki qatorda ochiq tokcha bor, idish koʻrinib turadi.",
    room: "sage",
    style: "klassik",
    spec: {
      kind: "kitchen", width: 3400, height: 2300, depth: 600, counterHeight: 880, upperDepth: 340, mount: "freestanding",
      lower: [{ type: "door", width: 400 }, { type: "sink", width: 600 }, { type: "dishwasher", width: 600 }, { type: "drawers", width: 600 }, { type: "hob", width: 600 }, { type: "oven", width: 600 }],
      upper: [{ type: "door", width: 400 }, { type: "door", width: 600 }, { type: "open", width: 600 }, { type: "door", width: 600 }, { type: "hood", width: 600 }, { type: "door", width: 600 }],
    },
    selection: { tier: "premium", variant: 2 },
  },
];

/** Kinds the engine cannot make yet are left out, so nobody can open a sample that fails. */
export const samples: readonly Sample[] = ALL.filter((sample) => readyKinds.includes(kindOf(sample.spec)));
export const findSample = (slug: string): Sample | null => samples.find((sample) => sample.slug === slug) ?? null;

/** Pictures of a sample in public/render, for <RenderImage id>. */
export const sampleRender = (slug: string) => ({ room: `namuna-${slug}`, apart: `namuna-${slug}-ajratilgan` });

/** For tests: how many samples each kind has, finished or not. */
export const plannedSamples = (): Record<FurnitureKind, number> =>
  Object.fromEntries(FURNITURE_KINDS.map((kind) => [kind, ALL.filter((sample) => kindOf(sample.spec) === kind).length])) as Record<FurnitureKind, number>;
