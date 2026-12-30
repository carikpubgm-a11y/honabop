import { LEAD_DAYS, LIMITS, SIDE_CLEARANCE_MM, WALL_FIT_GAP_MM, TIERS } from "@/lib/contracts";
import { readyKinds } from "@/lib/engine";
import { t } from "@/lib/i18n";
import { formatMm } from "@/lib/format";
import { dataMode } from "@/lib/data/mode";

export type GroupId = "price" | "size" | "material" | "order";
export type VisualId = "price" | "days" | "sheet" | "edge";
export interface Question {
  id: string;
  group: GroupId;
  q: string;
  a: string;
  visual?: VisualId;
  link?: { page: "measure" | "makers" | "privacy" | "contact" | "build"; text: string };
}

const demo = dataMode === "demo";
const kinds = readyKinds.map((kind) => t.engine.kinds[kind].toLowerCase()).join(", ");
const days = TIERS.map((tier) => LEAD_DAYS[tier]);

/** Questions that stand open: the first of each group, and the one whose picture carries its group. */
export const OPEN = new Set(["narx", "chegara", "haqiqiy"]);

/** Every number comes from the engine or the contracts, so an answer cannot disagree with the program. */
export const QUESTIONS: Question[] = [
  {
    id: "narx",
    group: "price",
    q: "Shkaf qancha turadi?",
    a: "Oʻlchamiga, ichiga va materialiga bogʻliq. Konstruktorda oʻlchamni yozsangiz, narx darrov chiqadi va har oʻzgarishda yangilanadi. Hozirgi narxlar namuna: ularni usta hali tasdiqlamagan.",
    visual: "price",
    link: { page: "build", text: "Oʻz shkafim narxini koʻrish" },
  },
  {
    id: "narx-ozgarish",
    group: "price",
    q: "Narx keyin oʻzgaradimi?",
    a: "Buyurtma berilganda narx yozib qoʻyiladi. U faqat zamerda oʻlcham oʻzgarsa yoki siz biror narsani almashtirsangiz qayta hisoblanadi, buni usta sizga aytadi.",
  },
  {
    id: "muddat",
    group: "price",
    q: "Qancha kutaman?",
    a: `Taxminan ${days.at(0)} dan ${days.at(-1)} ish kunigacha, variantga qarab. Ustaning navbati boʻlsa, u ham qoʻshiladi. Yakshanba sanalmaydi.`,
    visual: "days",
  },
  {
    id: "tolov",
    group: "price",
    q: "Toʻlovni qayerda qilaman?",
    a: "Sayt orqali toʻlov yoʻq, karta raqami soʻralmaydi. Oldindan toʻlov va hujjatni usta bilan kelishasiz.",
  },
  {
    id: "chegara",
    group: "size",
    q: "Qanday oʻlchamda yasatsa boʻladi?",
    a: `Eni ${formatMm(LIMITS.width.min)} dan ${formatMm(LIMITS.width.max)} gacha, boʻyi ${formatMm(LIMITS.height.max)} gacha, chuqurligi ${formatMm(LIMITS.depth.min)} dan ${formatMm(LIMITS.depth.max)} gacha. Chegarani list oʻlchami belgilaydi: detal listga sigʻishi kerak.`,
    visual: "sheet",
  },
  {
    id: "olchash",
    group: "size",
    q: "Oʻzim oʻlchasam boʻladimi?",
    a: "Ha. Enini va boʻyini uch joydan, chuqurligini va shiftni bir martadan oʻlchaysiz. Dastur eng kichigini oladi. Chop etiladigan varaq ham bor.",
    link: { page: "measure", text: "Qanday oʻlchash kerak" },
  },
  {
    id: "zamer",
    group: "size",
    q: "Usta baribir kelib oʻlchaydimi?",
    a: "Devordan devorgacha turadigan shkafda albatta: usta joyida oʻlchamagunicha kesish ochilmaydi. Alohida turadigan shkafda ham kesishdan oldin tekshirib olgani yaxshi.",
  },
  {
    id: "zazor",
    group: "size",
    q: "Nega shkaf men yozgan oʻlchamdan kichik chiqdi?",
    a: `Joylashishi uchun zaxira qoldiriladi. Alohida turadigan shkafning ikki yonidan ${formatMm(SIDE_CLEARANCE_MM)} dan, devordan devorgacha boʻlsa enidan jami ${formatMm(WALL_FIT_GAP_MM)}. Boʻyi esa shkaf turgʻizilganda shiftga tegmaydigan qilib olinadi.`,
    link: { page: "measure", text: "Shift qoidasini chizmada koʻrish" },
  },
  {
    id: "ldsp",
    group: "material",
    q: "LDSP va MDF nimasi bilan farq qiladi?",
    a: "LDSP payrahadan presslanadi, ustida tayyor qoplama bor. Arzonroq, korpusga yaxshi. MDF mayda toladan, zich va silliq: boʻyasa, plyonka yopishtirsa boʻladi, shuning uchun eshikka koʻproq ishlatiladi. Suvdan ikkalasini ham asrash kerak.",
  },
  {
    id: "kromka",
    group: "material",
    q: "Kromka nima?",
    a: "Taxtaning kesilgan qirrasini yopadigan tasma. U namlikni toʻsadi va qirrani uchishdan saqlaydi. Eshikka qalinrogʻi, ichki detallarga yupqasi yopishtiriladi.",
    visual: "edge",
  },
  {
    id: "rang",
    group: "material",
    q: "Rang ekrandagidek chiqadimi?",
    a: "Yaqin, lekin aynan emas: ekran rangni oʻzicha koʻrsatadi. Usta kelganda namunani qoʻlga olib, xonangiz yorugʻida tanlang.",
  },
  {
    id: "haqiqiy",
    group: "order",
    q: "Hozir haqiqiy buyurtma bersa boʻladimi?",
    a: demo
      ? "Hali yoʻq. Sayt demo rejimda: buyurtma hech kimga yuborilmaydi, faqat shu qurilmada saqlanadi. Hamma qadamni sinab koʻrsangiz boʻladi."
      : "Ha. Buyurtma siz tanlagan ustaning kabinetiga tushadi, u sizga qoʻngʻiroq qiladi.",
    link: { page: "build", text: "Konstruktorni ochish" },
  },
  {
    id: "holat",
    group: "order",
    q: "Buyurtmam qayerga yetganini qanday bilaman?",
    a: "Buyurtma bergach, sizga havola ochiladi. Unda qabul qilindi, kesildi, yigʻildi, yoʻlda degan bosqichlar koʻrinadi. Havolani saqlab qoʻying va begonaga bermang.",
  },
  {
    id: "mebel",
    group: "order",
    q: "Shkafdan boshqa mebel ham boʻladimi?",
    a: `Hozir tayyori: ${kinds}. Boshqa turlar hisobi minglab tasodifiy buyurtmada sinovdan oʻtgach ochiladi: xato kesilgan taxta qimmatga tushadi.`,
  },
  {
    id: "malumot",
    group: "order",
    q: "Telefonim va manzilim kimga koʻrinadi?",
    a: demo ? "Hozir hech kimga: demo rejimda ular shu brauzerdan chiqmaydi." : "Siz tanlagan ustaga va buyurtma havolasini ochgan odamga.",
    link: { page: "privacy", text: "Nima saqlanishini koʻrish" },
  },
];

const plain = (s: string) => s.toLowerCase().replace(/[ʻʼ'`‘’]/g, "");
/** "olchov", "o'lcham" and "oʻlcham" are the same word to a person who is typing. */
export function findQuestions(query: string): Question[] {
  const words = plain(query).split(/\s+/).filter((word) => word.length > 1);
  if (words.length === 0) return QUESTIONS;
  return QUESTIONS.filter(({ q, a }) => {
    const text = plain(`${q} ${a}`);
    return words.every((word) => text.includes(word));
  });
}
