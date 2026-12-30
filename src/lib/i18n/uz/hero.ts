import type { MaterialId } from "@/lib/contracts";

/** Bosh sahifa. Sonlar dvigateldan keladi, bu yerda yozilmaydi. */
export const hero = {
  storyLabel: "Bitta shkaf: xonada, detallarga ajralgan va yana yigʻilgan",
  sceneAlt: [
    "Yorugʻ xonada turgan olti eshikli yogʻoch naqshli shkaf",
    "Shkafning eshiklari ajralgan, ichida tokchalar va tortmalar koʻrinadi",
    "Shkafning hamma detali havoda: yon devorlar, tokchalar, tortmalar va eshiklar",
    "Shkaf yana yigʻilgan, xonada chap eshiklari ochiq, ichida kiyimlar osilgan",
  ],
  story: {
    first: {
      title: "Oʻlchamingizga mos mebel",
      text: (demo: boolean) =>
        `Oʻlchamini kiriting, narxini koʻring. ${demo ? "Demo: buyurtma ustaga bormaydi." : "Usta yasab beradi."}`,
      cta: "Shkaf yigʻish",
      hint: "Shkafni ajratib koʻrish",
    },
    second: {
      title: (count: number) => `Bitta shkaf, ${count}\u00A0ta\u00A0detal`,
      text: "Oʻlchamni siz kiritasiz, detallarni dastur chiqaradi.",
    },
    third: {
      title: "Har biri hisoblangan",
      text: (count: number) => `Kesish oʻlchami va ${count}\u00A0ta mahkamlagich.`,
      unconfirmed: "Soni hali usta tasdigʻidan oʻtmagan.",
    },
    fourth: {
      title: "Xonangizda shunday turadi",
      cta: "Oʻzimnikini boshlash",
    },
    label: (qty: number) => `${qty} ta`,
  },
  kinds: {
    title: "Nima yigʻamiz?",
    all: "Hamma turlar",
    upTo: (width: string) => `eni ${width} gacha`,
    build: "Yigʻish",
    alt: (name: string, size: string) => `${name}, ${size}`,
  },
  sample: {
    title: "Enini oʻzgartirib koʻring",
    width: "Shkaf eni",
    parts: "Detallar",
    partsCount: (count: number) => `${count} ta`,
    lead: "Muddat",
    leadDays: (days: number) => `${days} ish kuni`,
    price: "Narx",
    viewerLabel: (width: string) => `Eni ${width} boʻlgan shkafning 3D koʻrinishi. Sudrab aylantirsa boʻladi.`,
    toDemo: "Oʻz oʻlchamimni kiritish",
  },
  drawing: {
    title: "Usta uchun chizma tayyor",
    text: (rows: number, parts: number) => `Yuqoridagi shkafning oʻzi: ${parts} ta detal, ${rows} ta raqam. Raqam chizmada, jadvalda va kesish listida bir xil.`,
    alt: (parts: number) => `Shkafning raqamlangan ajratilgan chizmasi, ${parts} ta detal`,
    pick: "Raqamni bosing, detal chizmada boʻyaladi.",
    more: (count: number) => `Hamma ${count} qatorni koʻrsatish`,
    no: "Raqam",
    name: "Detal",
    size: "Oʻlchami, mm",
    qty: "Soni",
  },
  materials: {
    title: "Yuzasini tanlang",
    pick: "Shu yuzada koʻrish",
    tier: (name: string) => `Byudjet: ${name.toLowerCase()}`,
    text: {
      "ldsp-white": "Eng arzoni. Silliq, tozalash oson.",
      "ldsp-oak": "Yogʻochga oʻxshaydi, parvarishi oson.",
      "mdf-film-matte": "Yaltiramaydi, barmoq izi kam bilinadi.",
      "mdf-film-oak": "LDSPʼdan silliq va chidamli.",
      "mdf-painted": "Tekis boʻyoq, chokisiz yuza.",
      "veneer-oak": "Haqiqiy eman, har taxtasi boshqacha.",
    } satisfies Partial<Record<MaterialId, string>>,
    all: "Hamma materiallar",
  },
  samples: {
    title: "Tayyor loyihadan boshlang",
    text: "Yoqqanini oching, keyin oʻlchamini oʻzingizniki bilan almashtiring.",
    open: "Oʻzimga moslash",
    all: "Hamma namunalar",
    alt: (title: string, size: string) => `${title}, ${size}`,
  },
  makers: {
    title: "Mebel ustasimisiz?",
    text: "Mijoz oʻlchamini oʻzi kiritadi. Sizga detallar roʻyxati va mana shunday kesish sxemasi tayyor keladi.",
    sheet: (no: number, count: number) => `${count} ta listdan ${no}-si`,
    used: (share: number) => `Listning ${share} foizi ishlatiladi`,
    sheetAlt: (pieces: number, size: string) => `Kesish sxemasi: ${size} listda ${pieces} ta boʻlak`,
    cta: "Ustalarga",
    /** What the button opens depends on where the site keeps its data. */
    note: {
      demo: "Demo rejim: namuna kabinet roʻyxatdan oʻtmasdan ochiladi, buyurtmalar faqat shu qurilmada saqlanadi.",
      supabase: "Kabinetga kirish uchun email va parolni sayt egasi beradi.",
    },
  },
  faq: {
    title: "Koʻp soʻraladi",
    all: "Hamma savollar",
    items: (facts: { kinds: string; days: readonly [number, number, number]; demo: boolean }) => [
      {
        q: "Nimalarni buyurtma qilsa boʻladi?",
        a: `Hozir: ${facts.kinds}. Burchakli shkaf va yumshoq mebel yoʻq.${facts.demo ? " Sayt demo rejimda: buyurtma ustaga bormaydi, faqat shu qurilmada saqlanadi." : ""}`,
      },
      {
        q: "Koʻrsatilgan narx yakuniymi?",
        a: "Yoʻq. Usta oʻz narxlarini tasdiqlamaguncha har summa yonida “namuna narx” yozuvi turadi. Yakuniy narxni usta bilan kelishasiz.",
      },
      {
        q: "Oʻlchashda adashsam-chi?",
        a: "Buyurtmadan oldin oʻlchamlarni yana bir marta tekshirib, tasdiqlaysiz: usta shu oʻlchamda kesadi. Shkaf devordan devorgacha boʻlsa, usta avval joyida oʻzi oʻlchaydi.",
      },
      {
        q: "Qancha kutaman?",
        a: `Taxminan ${facts.days[0]}, ${facts.days[1]} yoki ${facts.days[2]} ish kuni, tanlangan byudjetga qarab. Ustaning navbati bunga qoʻshiladi.`,
      },
    ],
  },
  final: {
    title: "Oʻlchamingiz tayyormi?",
    measure: "Qanday oʻlchash kerak",
  },
} as const;
