export const maker = {
  /** Xatolar: mijozga ham, ustaga ham shu holicha koʻrsatiladi. */
  data: {
    demoMakerName: "Namuna usta",
    badName: "Ismni yozing, kamida 2 ta harf.",
    badPhone: "Telefon raqami toʻliq emas. Masalan: +998 90 123 45 67.",
    badAddress: "Manzilni toʻliqroq yozing: tuman, koʻcha, uy.",
    badFloor: "Qavat 0 dan 60 gacha butun son boʻlsin.",
    badDate: "Qulay kunni tanlang.",
    pastDate: "Tanlangan kun oʻtib ketgan. Bugungi yoki keyingi kunni tanlang.",
    badNote: "Izoh juda uzun. 1000 ta belgidan oshirmang.",
    badImages: "Rasm qabul qilinmadi. Koʻpi bilan 3 ta JPG, PNG yoki WebP rasm yuklang.",
    notConfirmed: "Oʻlchamlarni tekshirib, tasdiqlash belgisini qoʻying.",
    badSize: "Oʻlchamlardan biri notoʻgʻri. Oʻlcham bosqichini qayta tekshiring.",
    badDraft: "Kiritilgan maʼlumot toʻliq emas. Sahifani yangilab, qayta urinib koʻring.",
    cannotBuild: "Bu oʻlchamda shkaf yasab boʻlmaydi. Oʻlcham yoki boʻlimlar sonini oʻzgartiring.",
    makerNotFound: "Bunday usta topilmadi. Havolani ustadan qayta soʻrang.",
    orderNotFound: "Bu buyurtma topilmadi.",
    storageBlocked: "Brauzer bu qurilmada maʼlumot saqlashga ruxsat bermadi. Yashirin rejimdan chiqib, qayta urinib koʻring.",
    storageFull: "Bu qurilmada joy tugadi, maʼlumot saqlanmadi. Buyurtmani rasmsiz yuborib koʻring.",
    badStep: "Holat faqat bir qadam oldinga yoki orqaga oʻzgaradi. Sahifani yangilab koʻring.",
    measureFirst: "Avval joyida oʻlchab, yakuniy oʻlchamni saqlang. Shundan keyin kesish mumkin.",
    alreadyCut: "Buyurtma kesib boʻlingan, oʻlchamini endi oʻzgartirib boʻlmaydi.",
    badSlug: "Havola nomi 3 tadan 40 tagacha kichik lotin harfi, raqam va chiziqchadan iborat boʻlsin. Masalan: akmal-mebel.",
    badCity: "Shahar nomi juda uzun.",
    badQueue: "Navbat 0 dan 120 ish kunigacha butun son boʻlsin.",
    badPrice: "Narxlardan biri notoʻgʻri. Narx butun soʻmda, manfiy boʻlmagan son boʻlsin.",
    slugTaken: "Bu havola nomi band. Boshqa nom tanlang.",
    network: "Server bilan bogʻlanib boʻlmadi. Internetni tekshirib, qayta urinib koʻring.",
    rateLimited: "Juda koʻp soʻrov yuborildi. 10 daqiqadan keyin qayta urinib koʻring.",
    tooLarge: "Rasmlar hajmi juda katta. Kamroq yoki kichikroq rasm yuklang.",
    apiOff: "Sayt demo rejimda ishlayapti, server ulanmagan.",
    sampleMaker: "Bu ochiq namuna, buyurtma hech kimga yuborilmaydi. Oʻz ustangiz yuborgan havolani oching.",
    signInAgain: "Kirish muddati tugagan. Hisobingizga qayta kiring.",
    wrongPassword: "Email yoki parol notoʻgʻri.",
    noMaker: "Bu hisobga usta kabineti biriktirilmagan. Sayt egasiga murojaat qiling.",
  },
  /** RuleProvider savollari. */
  ai: {
    missing: {
      width: "Shkafning eni qancha? Masalan: eni 2,4 metr.",
      height: "Shkafning boʻyi qancha? Masalan: boʻyi 240 sm.",
      depth: "Chuqurligi qancha? Kiyim ilish uchun odatda 60 sm olinadi.",
      sections: "Nechta boʻlim kerak va har birida nima boʻladi: tokcha, kiyim ilgich yoki tortma?",
      kinds: "Boʻlimlarda nima boʻladi: tokcha, kiyim ilgich yoki tortma?",
    },
    unclear: {
      width: "Eni aniq tushunilmadi. Uni santimetrda yozing, masalan: eni 205 sm.",
      height: "Boʻyi aniq tushunilmadi. Uni santimetrda yozing, masalan: boʻyi 205 sm.",
      depth: "Chuqurligi aniq tushunilmadi. Uni santimetrda yozing, masalan: chuqurligi 60 sm.",
    },
    outOfRange: {
      width: (value: string, min: string, max: string) =>
        `Eni ${value} deb tushunildi, lekin ${min} dan ${max} gacha yasaladi. Enini qayta yozing.`,
      height: (value: string, min: string, max: string) =>
        `Boʻyi ${value} deb tushunildi, lekin ${min} dan ${max} gacha yasaladi. Boʻyini qayta yozing.`,
      depth: (value: string, min: string, max: string) =>
        `Chuqurligi ${value} deb tushunildi, lekin ${min} dan ${max} gacha yasaladi. Chuqurligini qayta yozing.`,
    },
    sectionsRange: (min: number, max: number) => `Boʻlimlar soni ${min} tadan ${max} tagacha boʻladi. Nechta boʻlim kerak?`,
    nothingFound: "Matndan oʻlcham topilmadi. Masalan shunday yozing: eni 2,4 metr, boʻyi 230 sm, 3 boʻlim.",
  },
} as const;
