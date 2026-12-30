import type { FurnitureKind, HardwareType, MaterialId, PartName, QuoteLineKey } from "@/lib/contracts";

/** Sizes arrive already formatted ("1 800 mm"). */
export const engine = {
  parts: {
    side: "Yon devor",
    top: "Tepasi",
    bottom: "Tagi",
    plinth: "Tsokol",
    back: "Orqa devor",
    divider: "Oraliq devor",
    shelf: "Tokcha",
    rail: "Kiyim ilgich shtangasi",
    "drawer-liner": "Rels taxtasi",
    "drawer-front": "Tortma oldi",
    "drawer-side": "Tortma yoni",
    "drawer-inner-front": "Tortma ichki oldi",
    "drawer-back": "Tortma orqasi",
    "drawer-bottom": "Tortma tagi",
    door: "Eshik",
    stretcher: "Planka",
    filler: "Toʻldirgich",
    worktop: "Stol usti",
    modesty: "Orqa toʻsiq",
    backsplash: "Devor paneli",
  } satisfies Record<PartName, string>,
  materials: {
    "ldsp-white": "Oq LDSP",
    "ldsp-oak": "Yogʻoch naqshli LDSP",
    "mdf-film-matte": "Mat plyonkali MDF",
    "mdf-film-oak": "Yogʻoch naqshli MDF",
    mirror: "Koʻzgu",
    "mdf-painted": "Boʻyalgan mat MDF",
    "veneer-oak": "Tabiiy shpon",
    "glass-alu": "Shisha va alyumin",
    hdf: "HDF",
    "worktop-oak": "Yogʻoch naqshli stol usti",
    "worktop-stone": "Tosh naqshli stol usti",
  } satisfies Record<MaterialId, string>,
  quoteLines: {
    sheets: "Listlar",
    area: "Eshik materiali",
    hdf: "Orqa devor va tortma tagi (HDF)",
    edge: "Kromka",
    hardware: "Furnitura",
    fittings: "Oyoq va devor burchagi",
    cutting: "Kesish",
    labor: "Usta haqi",
    delivery: "Yetkazish",
    installation: "Oʻrnatish",
  } satisfies Record<QuoteLineKey, string>,
  sizeNames: { width: "Eni", height: "Boʻyi", depth: "Chuqurligi", ceiling: "Shift balandligi" },
  kinds: {
    wardrobe: "Shkaf",
    "walk-in": "Kiyim xonasi",
    chest: "Komod va tumba",
    tv: "TV zona",
    bookcase: "Kitob javoni",
    desk: "Yozuv stoli",
    kitchen: "Oshxona",
  } satisfies Record<FurnitureKind, string>,
  hardware: {
    confirmat: "Konfirmat",
    dowel: "Shkant",
    cam: "Ekssentrik",
    "shelf-pin": "Tokcha tutgich",
    hinge: "Petlya",
    "hinge-screw": "Petlya vinti",
    "slide-pair": "Rels jufti",
    "slide-screw": "Rels vinti",
    handle: "Tutqich",
    "handle-screw": "Tutqich vinti",
    "rail-holder": "Shtanga tutgich",
    "rail-holder-screw": "Shtanga tutgich vinti",
    "back-nail": "Orqa devor mixi",
    leg: "Oyoq",
    "leg-screw": "Oyoq vinti",
    "wall-bracket": "Devorga mahkamlash burchagi",
    "wall-bracket-screw": "Burchak vinti",
    "unit-bolt": "Korpuslarni tortuvchi vint",
    "worktop-screw": "Stol usti vinti",
    "board-screw": "Taxta vinti",
    "plinth-clip": "Sokol qisqichi",
  } satisfies Record<HardwareType, string>,
  metal: "Metall",
  /** Next to every hardware list until the maker confirms the rules. */
  rulesUnconfirmed: "qoida tasdiqlanmagan",
  issues: {
    kindNotReady: {
      message: "Bu turdagi mebel hali tayyor emas",
      fix: "Hozircha boshqa turni tanlang",
    },
    invalidSpec: {
      message: "Shkaf maʼlumotlari toʻliq emas",
      fix: "Oʻlcham, boʻlim va eshik tanlovini qayta kiriting",
    },
    notInteger: {
      message: (size: string) => `${size} butun son boʻlishi kerak`,
      fix: "Millimetrda, vergulsiz yozing, masalan 1800",
    },
    range: {
      message: (size: string, min: string, max: string) => `${size} ${min} dan ${max} gacha boʻlishi kerak`,
      fix: (min: string, max: string) => `${min} va ${max} orasidagi oʻlchamni kiriting`,
    },
    sectionsRange: {
      message: (min: number, max: number) => `Boʻlimlar soni ${min} tadan ${max} tagacha boʻlishi kerak`,
      fix: "Boʻlimlar sonini oʻzgartiring va har biriga tokcha, kiyim ilgich yoki tortma tanlang",
    },
    sectionTooNarrow: {
      message: (width: string, min: string) => `Bitta boʻlim ichi ${width} chiqyapti, ${min} dan tor boʻlmasligi kerak`,
      fix: (maxSections: number, minWidth: string) =>
        `Boʻlimlar sonini ${maxSections} tagacha kamaytiring yoki enini kamida ${minWidth} qiling`,
    },
    sectionTooWide: {
      message: (width: string, max: string) =>
        `Bitta boʻlim ichi ${width} chiqyapti. ${max} dan keng boʻlsa, eshik osilib qoladi, tokcha va shtanga egiladi`,
      fix: (minSections: number, width: string) => `Eni ${width} shkafga kamida ${minSections} ta boʻlim qiling`,
    },
    drawerTooNarrow: {
      message: (section: number, width: string, min: string) =>
        `${section}-boʻlim tortma uchun tor: ichi ${width}, eshik ortidagi tortmaga kamida ${min} kerak`,
      fix: (maxSections: number, minWidth: string) =>
        `Boʻlimlar sonini ${maxSections} tagacha kamaytiring, enini kamida ${minWidth} qiling yoki tortma oʻrniga tokcha tanlang`,
    },
    drawerDepth: {
      message: "Tortma uchun chuqurlik yetmaydi",
      fix: (depth: string) => `Chuqurligini kamida ${depth} qiling yoki tortma oʻrniga tokcha tanlang`,
    },
    partTooBig: {
      message: (part: string, a: string, b: string) => `${part} (${a} × ${b}) bitta listga sigʻmaydi`,
      fix: "Boʻlim qoʻshing, shunda detallar kichrayadi",
    },
    placeTooSmall: {
      message: (size: string, min: string) => `Joy shkaf uchun kichik: ${size.toLowerCase()} kamida ${min} boʻlishi kerak`,
      fix: "Boshqa joyni oʻlchang",
      fixWidth: "Boshqa joyni oʻlchang yoki joy ikki devor orasida boʻlsa, devordan devorgacha turini tanlang",
    },
    exceedsRoom: {
      message: (size: string, max: string) => `Shkaf joyga sigʻmaydi: ${size.toLowerCase()} ${max} dan oshmasligi kerak`,
      messageCeiling: (max: string) => `Shkaf shiftdan baland: shift balandligi ${max}, shkaf bundan oshmasligi kerak`,
      messageClearance: (max: string, clearance: string) =>
        `Shkaf joyga sigʻmaydi: eni ${max} dan oshmasligi kerak, ikki yondan ${clearance} boʻsh joy qoladi`,
      fix: (size: string, max: string) => `${size}ni ${max} yoki undan kichik qiling`,
    },
    wallGap: {
      message: (gap: string) => `Shkaf ikki devor orasiga kirmay qolishi mumkin, eniga jami ${gap} boʻsh joy kerak`,
    },
    cannotTilt: {
      message: "Shkaf yotqizib yigʻiladi, tik turgʻizishda shiftga tegib qoladi",
      fix: (height: string) => `Boʻyini ${height} yoki undan past qiling`,
      fixDepth: "Chuqurligini kamaytiring yoki shifti balandroq joy tanlang",
    },
    railDepth: {
      message: (section: number) => `${section}-boʻlim: kiyim ilgich koʻndalang sigʻishi uchun chuqurlik kam`,
      fix: (depth: string) => `Chuqurligini kamida ${depth} qiling`,
    },
    shelfSpan: {
      message: (width: string, max: string) => `Tokcha uzunligi ${width}, ${max} dan uzuni vaqt oʻtib egiladi`,
      fix: "Boʻlim qoʻshing",
    },
    interiorInvalid: {
      message: "Boʻlimlarning qoʻlda berilgan oʻlchamlari toʻliq emas",
      fix: "Oʻzgartirishni bekor qiling yoki boʻlimlarni teng boʻling",
    },
    sectionWidth: (section: number, min: string, max: string) => ({
      message: `${section}-boʻlim eni ${min} dan ${max} gacha boʻlishi kerak`,
      fix: `${min} va ${max} orasidagi oʻlchamni tanlang`,
    }),
    widthsSum: (sum: string, inner: string) => ({
      message: `Boʻlimlar eni jami ${sum}, shkaf ichi esa ${inner}`,
      fix: `Boʻlimlar enini qoʻshganda ${inner} chiqsin`,
    }),
    tooManyDrawers: (section: number, max: number) => ({
      message: `${section}-boʻlimga koʻpi bilan ${max} ta tortma sigʻadi`,
      fix: `Tortmalar sonini ${max} tagacha kamaytiring yoki shkafni balandroq qiling`,
    }),
    shelfGap: (section: number, min: string) => ({
      message: `${section}-boʻlimda tokcha juda yaqin: orasida kamida ${min} ochiq joy qolishi kerak`,
      fix: `Tokchani qoʻshnisidan, tagidan va tepasidan kamida ${min} uzoqroq qoʻying`,
    }),
    railGap: (section: number, min: string) => ({
      message: `${section}-boʻlimda kiyim osishga joy qolmadi, kamida ${min} balandlik kerak`,
      fix: "Tokchalarni kamaytiring yoki suring",
    }),
    noRoomForHardware: {
      message: (name: string) => `${name} uchun joy yetmadi: detallar bir-biriga juda yaqin`,
      fix: "Tokchalarni siyraklashtiring, oʻlchamni kattalashtiring yoki mahkamlagich qoidasini oʻzgartiring",
    },
    preliminary: {
      message: "Bu dastlabki oʻlcham. Usta joyida oʻlchamaguncha kesish boshlanmaydi",
      fix: "Buyurtmadan keyin usta kelib, joyni aniq oʻlchaydi",
    },
  },
} as const;
