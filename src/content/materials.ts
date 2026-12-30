import { TIERS, VARIANTS, variantSchema, type MaterialId, type Tier, type TierSelection } from "@/lib/contracts";

/**
 * What is commonly known about each board, in plain words. No brand, class,
 * guarantee or lifetime: those depend on what the maker buys and are left to
 * the maker. Anything uncertain is not written at all.
 */
export interface MaterialText {
  id: MaterialId;
  what: string;
  good: string;
  bad: string;
  /** The answer in two or three words, before the sentence that explains it. */
  short: { wet: string; scratch: string };
  wet: string;
  scratch: string;
  clean: string;
}

export const FRONT_MATERIALS: readonly MaterialText[] = [
  {
    id: "ldsp-white",
    what: "Yogʻoch zarrasidan presslangan taxta, ikki yuzi oq qoplama bilan yopilgan.",
    good: "Korpus, tokcha, kiyim xonasi, bolalar xonasi. Eng koʻp ishlatiladigan taxta.",
    bad: "Suv turib qoladigan joy: moyka atrofi, hammom poli.",
    short: { wet: "Yuzi chidaydi", scratch: "Oʻrtacha chidaydi" },
    wet: "Nam latta zarar qilmaydi. Suv kesilgan chetidan kirsa, taxta shishadi, shuning uchun chetiga kromka yopishtiriladi.",
    scratch: "Kundalik ishlatishga chidaydi. Oʻtkir narsa iz qoldiradi, tirnalgan joyi boʻyalmaydi.",
    clean: "Nam yumshoq latta, keyin quruq latta.",
  },
  {
    id: "ldsp-oak",
    what: "Yogʻoch zarrasidan presslangan taxta, yuziga eman naqshi bosilgan. Haqiqiy yogʻoch emas.",
    good: "Shkaf, javon, ish stoli. Ichi va old tomoni bir xil boʻlsa, eng arzon yechim.",
    bad: "Suv turib qoladigan joy. Haqiqiy yogʻoch kutgan odamga ham mos emas.",
    short: { wet: "Yuzi chidaydi", scratch: "Izi kam bilinadi" },
    wet: "Yuzi nam lattaga chidaydi. Chetidan suv kirsa, taxta shishadi, shuning uchun chetiga kromka yopishtiriladi.",
    scratch: "Mayda iz naqsh ustida kam bilinadi. Chuqur tirnalgan joyi tuzatilmaydi.",
    clean: "Nam yumshoq latta, keyin quruq latta.",
  },
  {
    id: "mdf-film-matte",
    what: "MDF, yogʻoch tolasidan presslangan zich taxta. Old yuzi mat plyonka bilan qoplangan.",
    good: "Shkaf eshigi, komod, oshxona old tomoni. Cheti ham silliq chiqadi.",
    bad: "Duxovka va plitaning yoniga, orasida himoya boʻlmasa: kuchli issiqda plyonka koʻchishi mumkin.",
    short: { wet: "Artilsa, chidaydi", scratch: "Oʻtkirdan ehtiyot boʻling" },
    wet: "Sachragan suvni arting, zarar qilmaydi. Plyonkasi koʻchgan joydan suv kirsa, taxta shishadi.",
    scratch: "Oʻtkir narsa plyonkani kesadi. Kesilgan plyonka tuzatilmaydi, eshik almashtiriladi.",
    clean: "Yumshoq latta va sovunli suv. Qirgʻich va kukun ishlatilmaydi.",
  },
  {
    id: "mdf-film-oak",
    what: "MDF, yogʻoch tolasidan presslangan zich taxta. Old yuzida eman naqshli plyonka.",
    good: "Yogʻoch koʻrinishi kerak, lekin shponga pul yetmasa.",
    bad: "Duxovka va plitaning yoniga, orasida himoya boʻlmasa.",
    short: { wet: "Artilsa, chidaydi", scratch: "Izi kam bilinadi" },
    wet: "Sachragan suvni arting, zarar qilmaydi. Plyonkasi koʻchgan joydan suv kirsa, taxta shishadi.",
    scratch: "Naqsh mayda izni yashiradi. Chuqur kesilgan joyi tuzatilmaydi.",
    clean: "Yumshoq latta va sovunli suv. Qirgʻich va kukun ishlatilmaydi.",
  },
  {
    id: "mirror",
    what: "Eshik oʻlchamida buyurtma qilinadigan koʻzgu.",
    good: "Tor yoʻlak va kichik xona: joyni keng koʻrsatadi, alohida koʻzgu kerak boʻlmaydi.",
    bad: "Toʻp oʻynaladigan bolalar xonasi. Koʻzgu sinadigan narsa.",
    short: { wet: "Qoʻrqmaydi", scratch: "Zarbada sinadi" },
    wet: "Yuzi suvdan qoʻrqmaydi. Orqasi va cheti quruq turgani yaxshi.",
    scratch: "Kundalik artishda tirnalmaydi. Qattiq zarbada sinadi, eshik butunlay almashtiriladi.",
    clean: "Oyna uchun vosita va quruq latta. Barmoq izi tez bilinadi, koʻp artiladi.",
  },
  {
    id: "mdf-painted",
    what: "Silliqlangan MDF, ustidan mat boʻyoq surilgan.",
    good: "Choksiz, bir tekis rang kerak boʻlgan old tomonlar.",
    bad: "Tez-tez urilib turadigan joy, masalan tor yoʻlakdagi burchak.",
    short: { wet: "Artilsa, chidaydi", scratch: "Zarbadan ehtiyot boʻling" },
    wet: "Sachragan suvni arting. Boʻyogʻi uchgan joydan suv kirsa, taxta shishadi.",
    scratch: "Qattiq zarbada boʻyogʻi uchishi mumkin. Yaxshi tomoni: qayta boʻyasa boʻladi.",
    clean: "Yumshoq nam latta. Ishqalaydigan vosita matni yaltiratib qoʻyadi.",
  },
  {
    id: "veneer-oak",
    what: "Taxta ustiga yopishtirilgan yupqa, haqiqiy eman qatlami.",
    good: "Yotoqxona, kabinet, mehmonxona. Naqshi hech qayerda takrorlanmaydi.",
    bad: "Doim nam yoki kun boʻyi oftob tushadigan joy: tabiiy yogʻoch rangi vaqt oʻtib oʻzgaradi.",
    short: { wet: "Suvdan ehtiyot boʻling", scratch: "Tuzatsa boʻladi" },
    wet: "Suvni darrov arting. Turib qolgan suv dogʻ qoldiradi.",
    scratch: "Tirnaladi, lekin haqiqiy yogʻoch boʻlgani uchun usta mayda izni tuzata oladi.",
    clean: "Quruq yoki sal nam latta. Oʻtkir kimyoviy vosita ishlatilmaydi.",
  },
  {
    id: "glass-alu",
    what: "Alyumin romga solingan shisha eshik.",
    good: "Garderob va idish shkafi: ichi koʻrinadi, chang kam kiradi.",
    bad: "Tartibsiz turadigan narsalar. Kichik bola bor uyda pastki eshiklar.",
    short: { wet: "Qoʻrqmaydi", scratch: "Zarbada sinadi" },
    wet: "Shisha ham, alyumin ham suvdan shishmaydi.",
    scratch: "Tirnalishi qiyin, lekin qattiq zarbada sinadi.",
    clean: "Oyna uchun vosita va quruq latta. Barmoq izi bilinadi.",
  },
];

export const WORKTOP_MATERIALS: readonly MaterialText[] = [
  {
    id: "worktop-oak",
    what: "Qalin taxta, yuziga eman naqshli qattiq qoplama yopishtirilgan.",
    good: "Oshxona stol usti, kundalik ovqat tayyorlash.",
    bad: "Ustida toʻgʻridan-toʻgʻri kesish va issiq qozon qoʻyish.",
    short: { wet: "Yuzi chidaydi", scratch: "Taxtasiz kesmang" },
    wet: "Yuzi chidaydi. Moyka kesigi va choklari germetik bilan yopilishi shart.",
    scratch: "Pichoq iz qoldiradi, kesish taxtasi ishlating.",
    clean: "Nam latta va idish yuvadigan vosita.",
  },
  {
    id: "worktop-stone",
    what: "Qoplama yoki sunʼiy tosh ekanini usta aytadi.",
    good: "Och yoki toʻq oshxona old tomoniga mos betaraf rang.",
    bad: "Ustida toʻgʻridan-toʻgʻri kesish va issiq qozon qoʻyish.",
    short: { wet: "Yuzi chidaydi", scratch: "Taxtasiz kesmang" },
    wet: "Moyka kesigi va choklari germetik bilan yopilishi shart.",
    scratch: "Mayda iz naqsh ustida kam bilinadi. Kesish taxtasi baribir kerak.",
    clean: "Nam latta va idish yuvadigan vosita.",
  },
];

/** Behind everything: named, so that nobody is surprised to find it. */
export const BACK_MATERIAL: { id: MaterialId; text: string } = {
  id: "hdf",
  text: "Orqa devor va tortma tagi 3 mm HDF dan. U korpusni toʻgʻri burchakda ushlaydi va devorga qaragani uchun koʻrinmaydi. Hamma byudjetda bir xil.",
};

const variants = variantSchema.options.map((option) => option.value);

/** Budgets that use a material on the outside. */
export function tiersOf(id: MaterialId): Tier[] {
  return TIERS.filter((tier) => variants.some((variant) => Object.values(VARIANTS[tier][variant]).includes(id)));
}

/** Budgets whose doors and drawer fronts are of this material; the rest use it for the box behind them. */
export const frontTiersOf = (id: MaterialId): Tier[] => TIERS.filter((tier) => variants.some((variant) => VARIANTS[tier][variant].door === id));

/** The first of the nine variants whose doors are of this material. null: never a door. */
export function doorVariantOf(id: MaterialId): TierSelection | null {
  for (const tier of TIERS) for (const variant of variants) if (VARIANTS[tier][variant].door === id) return { tier, variant };
  return null;
}
