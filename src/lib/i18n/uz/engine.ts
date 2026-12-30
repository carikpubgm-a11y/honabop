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
  kitchen: {
    lower: "Pastki qator",
    upper: "Ustki qator",
    or: " yoki ",
    modules: {
      door: "Eshikli shkaf",
      drawers: "Tortma",
      sink: "Moyka",
      hob: "Plita",
      oven: "Duxovka",
      dishwasher: "Idish yuvgich",
      open: "Ochiq tokcha",
      hood: "Havo tortgich",
    },
  },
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
      message: "Mebel maʼlumotlari toʻliq emas",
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
    columnTooWide: {
      message: (max: string) => `Bitta boʻlim ichi ${max} dan keng chiqyapti: tokcha egiladi, eshik osilib qoladi`,
      fix: (min: number) => `Boʻlimlar sonini kamida ${min} ta qiling`,
    },
    kneeRoom: (knees: string, width: string) => ({
      message: `Oyoq uchun joy qolmayapti: tortmalar orasida kamida ${knees} kerak`,
      fix: `Enini kamida ${width} qiling yoki bir tomoniga oddiy yon devor tanlang`,
    }),
    tvOnlyLow: (low: string) => ({
      message: "Yuqori qismi tanlanmagan, boʻyi pastki tumba boʻyidan farq qilyapti",
      fix: `Boʻyini ${low} qiling yoki yuqoriga tokcha yo shkafcha qoʻshing`,
    }),
    tvTooLow: (min: string) => ({
      message: "Tumba, televizor va yuqori qism bu boʻyga sigʻmaydi",
      fix: `Boʻyini kamida ${min} qiling yoki yuqori qismini olib tashlang`,
    }),
    lowTooThin: (min: string) => ({
      message: "Tumba juda past: ichiga tortma ham, eshik ham sigʻmaydi",
      fix: `Tumba boʻyini kamida ${min} qiling yoki uni tsokolga oʻrnating`,
    }),
    screenTooWide: (inches: number, width: string) => ({
      message: `${inches} dyuymli televizor (${width}) tumbadan keng`,
      fix: `Enini kamida ${width} qiling yoki kichikroq televizor tanlang`,
    }),
    modulesSum: (row: string, sum: string, width: string) => ({
      message: `${row} modullari jami ${sum}, oshxona eni esa ${width}`,
      fix: `Modullar enini qoʻshganda ${width} chiqsin`,
    }),
    noUpper: (height: string) => ({
      message: "Ustki shkaflar yoʻq, boʻyi stol usti balandligidan farq qilyapti",
      fix: `Boʻyini ${height} qiling yoki ustki shkaf qoʻshing`,
    }),
    upperTooLow: (min: string) => ({
      message: "Ustki shkaflarga joy yetmaydi",
      fix: `Boʻyini kamida ${min} qiling yoki ustki shkaflarni olib tashlang`,
    }),
    onlyOne: (name: string) => ({
      message: `${name} bittadan koʻp boʻlmasligi kerak`,
      fix: "Ortiqchasini oddiy shkaf yoki tortmaga almashtiring",
    }),
    moduleTooNarrow: (name: string, min: string) => ({
      message: `${name} moduli juda tor`,
      fix: `Enini kamida ${min} qiling`,
    }),
    moduleExact: (name: string, size: string) => ({
      message: `${name} moduli aynan ${size} boʻlishi kerak`,
      fix: `Enini ${size} qiling, qolganini qoʻshni modulga bering`,
    }),
    ovenHeight: (min: string) => ({
      message: "Duxovka bu balandlikka sigʻmaydi",
      fix: `Stol usti balandligini kamida ${min} qiling`,
    }),
    dishwasherWidth: (sizes: string, atEnd: boolean) => ({
      message: atEnd
        ? "Chetdagi idish yuvgich yoniga stol ustini ushlaydigan taxta qoʻyiladi, joy eni shunga mos emas"
        : "Idish yuvgich joyining eni mos emas",
      fix: `Enini ${sizes} qiling`,
    }),
    needsCabinet: {
      message: "Stol ustini ushlaydigan shkaf yoʻq",
      fix: "Kamida bitta eshikli yoki tortmali modul qoʻshing",
    },
    hobBySink: {
      message: "Plita moykaga yopishib turibdi: suv sachraydi va xavfli",
      fix: "Orasiga kamida bitta modul qoʻying",
    },
    hoodAside: {
      message: "Havo tortgich plita ustida emas",
      fix: "Havo tortgichni plita yoki duxovka ustiga suring",
    },
    invalidModules: {
      message: "Buyurtma maʼlumotlari toʻliq emas",
      fix: "Oʻlcham, boʻlim va qatorlarni qayta tanlang",
    },
    drawersTooLow: (max: number) => ({
      message: "Tortmalar juda past chiqyapti, qutisiga joy qolmayapti",
      fix: `Qatorlar sonini ${max} tagacha kamaytiring yoki boʻyini oshiring`,
    }),
    drawersTooHigh: (height: string, min: number) => ({
      message: `Tortma oldining boʻyi ${height} chiqyapti: ogʻir boʻladi va oldinga ogʻadi`,
      fix: `Qatorlar sonini kamida ${min} ta qiling`,
    }),
    rowsTooLow: (min: string, max: number) => ({
      message: `Qatorlar juda past chiqyapti, orasida kamida ${min} kerak`,
      fix: `Qatorlar sonini ${max} tagacha kamaytiring yoki boʻyini oshiring`,
    }),
    closedRows: (rows: number) => ({
      message: "Eshikli qatorlar soni jami qatorlardan koʻp",
      fix: `Eshikli qatorlarni ${rows} tagacha kamaytiring`,
    }),
    drawerTooNarrow: {
      message: (section: number, width: string, min: string) =>
        `${section}-boʻlim tortma uchun tor: ichi ${width}, eshik ortidagi tortmaga kamida ${min} kerak`,
      fix: (maxSections: number, minWidth: string) =>
        `Boʻlimlar sonini ${maxSections} tagacha kamaytiring, enini kamida ${minWidth} qiling yoki tortma oʻrniga tokcha tanlang`,
    },
    drawerDepth: {
      message: "Tortma uchun chuqurlik yetmaydi",
      fix: (depth: string) => `Chuqurligini kamida ${depth} qiling yoki tortma oʻrniga tokcha tanlang`,
      fixBy: (more: string) => `Chuqurligini ${more} ga oshiring yoki tortma oʻrniga tokcha tanlang`,
    },
    partTooBig: {
      message: (part: string, a: string, b: string) => `${part} (${a} × ${b}) bitta listga sigʻmaydi`,
      fix: "Boʻlim qoʻshing, shunda detallar kichrayadi",
    },
    placeTooSmall: {
      message: (size: string, min: string) => `Joy mebel uchun kichik: ${size.toLowerCase()} kamida ${min} boʻlishi kerak`,
      fix: "Boshqa joyni oʻlchang",
      fixWidth: "Boshqa joyni oʻlchang yoki joy ikki devor orasida boʻlsa, devordan devorgacha turini tanlang",
    },
    exceedsRoom: {
      message: (size: string, max: string) => `Mebel joyga sigʻmaydi: ${size.toLowerCase()} ${max} dan oshmasligi kerak`,
      messageCeiling: (max: string) => `Mebel shiftdan baland: shift balandligi ${max}, mebel bundan oshmasligi kerak`,
      messageClearance: (max: string, clearance: string) =>
        `Mebel joyga sigʻmaydi: eni ${max} dan oshmasligi kerak, ikki yondan ${clearance} boʻsh joy qoladi`,
      fix: (size: string, max: string) => `${size}ni ${max} yoki undan kichik qiling`,
    },
    wallGap: {
      message: (gap: string) => `Mebel ikki devor orasiga kirmay qolishi mumkin, eniga jami ${gap} boʻsh joy kerak`,
    },
    cannotTilt: {
      message: "Mebel yotqizib yigʻiladi, tik turgʻizishda shiftga tegib qoladi",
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
