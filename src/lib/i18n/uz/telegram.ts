import type { OrderStatus } from "@/lib/contracts";
import { common } from "./common";

const happened: Record<OrderStatus, string> = {
  new: "buyurtmangiz yuborildi",
  accepted: "buyurtmangizni usta qabul qildi",
  cut: "buyurtmangiz kesildi",
  assembled: "buyurtmangiz yigʻildi",
  delivering: "buyurtmangiz yoʻlga chiqdi",
  installed: "buyurtmangiz oʻrnatildi",
};

export const telegram = {
  samplePrice: common.samplePrice,
  /** What the bot writes. Plain text: Telegram shows it as is. */
  bot: {
    newOrder: (number: string, kind: string, size: string, price: string) =>
      `Yangi buyurtma: ${number}\n${kind}, ${size}\nNarxi: ${price}\n\nMijozning ismi va telefoni kabinetda.`,
    status: (number: string, status: OrderStatus) => `${number} ${happened[status]}.`,
    openOrder: "Buyurtmani ochish",
    makerConnected: (name: string) => `Ulandi: ${name}. Yangi buyurtma tushsa, shu yerga yozamiz.\n\nToʻxtatish uchun /stop deb yozing.`,
    following: (number: string, title: string) =>
      `${number} buyurtmangizni kuzatyapsiz. Hozirgi holati: ${title}.\nHolat oʻzgarsa, shu yerga yozamiz.\n\nToʻxtatish uchun /stop deb yozing.`,
    badCode: "Bu havola eskirgan yoki ishlatib boʻlingan. Kabinetdagi “Havola” sahifasidan yangisini oching.",
    badOrder: "Bu buyurtmani ulab boʻlmadi. Buyurtma sahifasidagi tugmani qayta bosib koʻring.",
    stopped: "Toʻxtatildi. Bu yerga endi xabar kelmaydi.",
    help: "Bu bot buyurtma haqida xabar beradi, savollarga javob yozmaydi.\n\nMijoz: buyurtma sahifasidagi “Telegramda kuzatish” tugmasini bosing.\nUsta: kabinetdagi “Havola” sahifasidan ulang.\n\nXabarlarni toʻxtatish: /stop",
  },
  maker: {
    title: "Telegram xabarlari",
    off: "Yangi buyurtma tushsa, Telegramga xabar keladi. Hozir ulanmagan.",
    on: "Ulangan. Yangi buyurtma tushsa, Telegramga xabar keladi.",
    nudge: "Yangi buyurtma tushsa, Telegramga xabar beramiz.",
    connect: "Telegramni ulash",
    reconnect: "Boshqa Telegramga ulash",
    disconnect: "Uzish",
    hint: "Telegram ochiladi, unda “Start” tugmasini bosing. Havola 15 daqiqa ishlaydi.",
  },
  customer: {
    title: "Holat oʻzgarsa, xabar beramiz",
    text: "Telegramda “Start” tugmasini bosing. Istagan payt toʻxtatasiz.",
    example: "Xabar shunday keladi:",
    follow: "Telegramda kuzatish",
  },
} as const;
