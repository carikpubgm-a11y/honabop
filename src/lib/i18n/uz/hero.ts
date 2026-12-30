/** Bosh sahifa. Sonlar dvigateldan keladi, bu yerda yozilmaydi. */
export const hero = {
  /** One name for every way into the constructor with something ready. */
  adapt: "Oʻzimga moslash",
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
        `Oʻlchamini kiriting, narxini koʻring.${demo ? "" : " Usta yasab beradi."}`,
      demo: "Demo: buyurtma ustaga bormaydi.",
      hint: "Shkafni ajratib koʻrish",
    },
    second: {
      title: "Siz faqat oʻlcham kiritasiz",
      text: (count: number) => `Shu shkafning ${count}\u00A0ta detalini dastur hisoblaydi.`,
    },
    third: {
      title: "Har biri hisoblangan",
      text: (count: number) => `Kesish oʻlchami va ${count}\u00A0ta mahkamlagich.`,
      unconfirmed: "Soni hali usta tasdigʻidan oʻtmagan.",
    },
    fourth: {
      title: "Xonangizda shunday turadi",
    },
    skip: "Oʻtkazib yuborish",
    label: (qty: number) => `${qty} ta`,
    some: (qty: number, alike: number) => `${alike} tadan ${qty} tasi`,
  },
  kinds: {
    title: "Nima yigʻamiz?",
    all: "Hamma turlar",
    /** Rounded up to ten thousand: the cheapest one never costs more than this. */
    from: (som: number) => `${(Math.ceil(som / 10_000) / 100).toFixed(2).replace(/0+$/, "").replace(/\.$/, "").replace(".", ",")}\u00A0mln\u00A0soʻmdan`,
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
    surface: "Yuzasini tanlang",
  },
  samples: {
    title: "Tayyor loyihadan boshlang",
    all: "Hamma namunalar",
    pick: "Xonani tanlang",
    names: {
      "eman-oshxona-tosh-usti": "Oshxona",
      "devordan-devorgacha-oq": "Tokchadagi shkaf",
      "shisha-eshikli-garderob": "Shisha eshikli",
      "kichik-kiyim-burchagi": "Kirish xonasi",
    },
    alt: (title: string, size: string) => `${title}, ${size}`,
  },
  steps: {
    title: "Buyurtma qanday boʻladi",
    items: (demo: boolean) => [
      { title: "Joyni oʻlchaysiz", about: "Eni, boʻyi va chuqurligi. Qayerdan oʻlchashni rasm bilan koʻrsatamiz." },
      { title: "Yigʻasiz va narxini koʻrasiz", about: "Ichini va yuzasini tanlaysiz. Narx har oʻzgarishda yangilanadi." },
      { title: "Usta tekshiradi va yasaydi", about: "Usta raqamlangan chizma va kesish listi boʻyicha yasaydi.", note: demo ? "Demo: buyurtma hozir ustaga bormaydi." : "" },
      { title: "Yetkazib oʻrnatadi", about: "Mebel xonangizda, oʻz joyida turadi." },
    ],
  },
  makers: {
    title: "Ustalar uchun: chizma tayyor keladi",
    text: (rows: number, parts: number) => `Yuqoridagi shkafning oʻzi: ${parts} ta detal, ${rows} ta raqam. Raqam chizmada, jadvalda va kesish listida bir xil.`,
    alt: (parts: number) => `Shkafning raqamlangan ajratilgan chizmasi, ${parts} ta detal`,
    list: {
      pick: "Raqamni bosing, detal chizmada boʻyaladi.",
      more: (count: number) => `Hamma ${count} raqam`,
      no: "Raqam",
      name: "Detal",
      size: "Oʻlchami, mm",
      qty: "Soni",
    },
    sheet: (no: number, count: number) => `${count} ta listdan ${no}-si`,
    used: (share: number) => `Listning ${share} foizi ishlatiladi`,
    sheetAlt: (pieces: number, size: string) => `Kesish sxemasi: ${size} listda ${pieces} ta boʻlak`,
    cta: { demo: "Namuna kabinetni koʻrish", supabase: "Usta kabineti" },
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
