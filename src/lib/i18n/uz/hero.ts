export const hero = {
  storyLabel: "Gʻoyadan tayyor mebelgacha",
  scenes: [
    { title: "Gʻoyangizni yuboring", text: "Rasm yoki oʻlcham yetadi" },
    { title: "3D modelini quramiz", text: "Har oʻlcham xonangizga mos" },
    { title: "Oʻzingizga moslang", text: "Byudjetingizga mos variantni tanlang" },
    { title: "Tayyor mebelni oling", text: "Usta yasaydi, yetkazadi va oʻrnatadi" },
  ],
  sofaNote: "Hozircha shkaflar. Divan bu yerda faqat tasvir.",
  sceneAlt: [
    "Qalamda chizilgan divan eskizi, oldidan koʻrinish",
    "Divanning uch oʻlchamli karkasi, eni, boʻyi va chuqurligi koʻrsatilgan",
    "Mato bilan qoplangan divan",
    "Iliq devorli xonada turgan tayyor divan",
  ],
  nav: { label: "Asosiy menyu", customer: "Shkaf yigʻish", maker: "Ustalar uchun" },
  steps: {
    title: "Qanday ishlaydi",
    items: [
      {
        title: "Joyni oʻlchang",
        text: "Eni va boʻyini uch joydan oʻlchaysiz. Eng kichigi olinadi, shunda shkaf joyiga sigʻadi.",
      },
      {
        title: "3D koʻring va tanlang",
        text: "Boʻlimlarni joylaysiz, byudjetga mos variantni tanlaysiz. Narx va muddat shu zahoti chiqadi.",
      },
      {
        title: "Buyurtma bering",
        text: "Buyurtma ustaga tushadi. U detallarni kesadi, shkafni yigʻadi va oʻrnatib beradi.",
      },
    ],
  },
  sample: {
    title: "Enini oʻzgartirib koʻring",
    text: "Bu rasm emas. Oʻlcham yoki byudjet oʻzgarsa, detallar va narx qaytadan hisoblanadi.",
    width: "Shkaf eni",
    tier: "Byudjet",
    tiers: { economy: "Tejamkor", medium: "Oʻrta", premium: "Premium" },
    openDoors: "Eshiklarni ochish",
    closeDoors: "Eshiklarni yopish",
    parts: "Detallar",
    partsCount: (count: number) => `${count} ta`,
    lead: "Muddat",
    leadDays: (days: number) => `${days} ish kuni`,
    price: "Narx",
    viewerLabel: (width: string) => `Eni ${width} boʻlgan shkafning 3D koʻrinishi`,
    toDemo: "Oʻz oʻlchamimni kiritish",
  },
  makers: {
    title: "Mebel ustasimisiz?",
    text: "Mijoz oʻlchamini oʻzi kiritadi. Detallar roʻyxati va kesish sxemasini dastur hisoblaydi.",
    items: [
      { title: "Oʻz havolangiz", text: "Mijozlarga yuborasiz, buyurtma faqat sizga tushadi." },
      { title: "Detallar roʻyxati", text: "Har detalning kesish oʻlchami va kromkasi hisoblangan." },
      { title: "Kesish sxemasi", text: "Bir xil materialli buyurtmalarni birga joylaydi va necha list tejalishini koʻrsatadi." },
      { title: "Oʻz narxlaringiz", text: "Material va ish haqini oʻzingiz kiritasiz." },
    ],
    cta: "Demo soʻrash",
    /** What the button opens depends on where the site keeps its data. */
    ctaNote: {
      demo: "Namuna kabinet ochiladi, roʻyxatdan oʻtish kerak emas. Undagi buyurtmalar faqat shu qurilmada saqlanadi.",
      supabase: "Usta kabinetiga kirish sahifasi ochiladi. Email va parolni sayt egasi beradi.",
    },
  },
  faq: {
    title: "Koʻp soʻraladigan savollar",
    items: (limits: { width: string; height: string; days: readonly [number, number, number]; demo: boolean }) => [
      {
        q: "Hozir nimaga buyurtma bersa boʻladi?",
        a: `Faqat toʻgʻri shkaf: eni ${limits.width} gacha, boʻyi ${limits.height} gacha. Oshxona, burchakli shkaf va divan hozircha yoʻq.${limits.demo ? " Sayt demo rejimda: buyurtma ustaga bormaydi, faqat shu qurilmada saqlanadi." : ""}`,
      },
      {
        q: "Koʻrsatilgan narx yakuniymi?",
        a: "Yoʻq. Usta oʻz narxlarini tasdiqlamaguncha har bir summa yonida “namuna narx” yozuvi turadi. Yakuniy narxni usta bilan kelishasiz.",
      },
      {
        q: "Saytda toʻlov qilinadimi?",
        a: "Yoʻq, onlayn toʻlov yoʻq. Toʻlov tartibini usta bilan oʻzingiz kelishasiz.",
      },
      {
        q: "Oʻlchashda adashsam-chi?",
        a: "Buyurtma berishdan oldin oʻlchamlarni yana bir marta tekshirib, tasdiqlaysiz: usta shu oʻlchamda kesadi. Shkaf devordan devorgacha boʻlsa, usta avval joyida oʻzi oʻlchaydi.",
      },
      {
        q: "Rasm yuborsam boʻladimi?",
        a: "Ha, rasm ustaga koʻrinadi. Lekin oʻlchamni rasmdan aniqlab boʻlmaydi, uni oʻzingiz kiritasiz.",
      },
      {
        q: "Qancha kutaman?",
        a: `Taxminan ${limits.days[0]}, ${limits.days[1]} yoki ${limits.days[2]} ish kuni, tanlangan byudjetga qarab. Ustaning navbati bunga qoʻshiladi.`,
      },
    ],
  },
  final: {
    title: "Oʻlchamni kiriting, shkafingizni koʻring",
    text: "Buyurtma berishdan oldin hammasini 3D koʻrib chiqasiz.",
  },
  footer: { label: "Sahifa pastidagi havolalar", tagline: "xonangizga mos mebel" },
} as const;
