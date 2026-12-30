import type { FurnitureKind } from "@/lib/contracts";

/** What stands in the picture but is not made by the maker. */
const without: Partial<Record<FurnitureKind, string>> = {
  kitchen: "Moyka, plita va boshqa texnika narxga kirmaydi.",
  tv: "Televizor narxga kirmaydi.",
};

/** Ustaning oʻz doʻkoni: /m/[slug]. */
export const shop = {
  loading: "Usta sahifasi ochilmoqda",
  order: "Shkaf buyurtma berish",
  telegram: "Telegramda yozish",
  resume: "Boshlagan shkafingizni davom ettirish",
  lastOrder: (number: string) => `${number} buyurtmangiz holati`,
  window: {
    title: "Namunalar",
    count: (n: number) => `${n} ta namuna`,
    previous: "Oldingi namuna",
    next: "Keyingi namuna",
    piece: (title: string, size: string) => `${title}, ${size}`,
    drawing: (title: string) => `${title}: xonada koʻrinishi`,
  },
  piece: {
    size: "Oʻlchami",
    sizeOrder: "eni × boʻyi × chuqurligi",
    front: "Old tomoni",
    days: "Muddati",
    daysValue: (days: number) => `${days} ish kuni`,
    daysNote: "ustaning navbati bilan",
    without,
    pricing: "Narx hisoblanmoqda",
    fit: "Oʻzimga moslash",
    fitNote: "Oʻlchami, ichi va rangini oʻzgartirasiz, narx darrov qayta hisoblanadi.",
  },
  about: { hours: "Ish vaqti", city: "Shahar", telegram: "Telegram" },
  how: {
    title: "Qanday boʻladi",
    lines: (maker: string) => [
      "Joyni oʻzingiz oʻlchaysiz, narxni darrov koʻrasiz.",
      `${maker} kelib qayta oʻlchaydi, keyin kesadi.`,
      "Pulni ustaning oʻziga toʻlaysiz.",
    ],
    measure: "Qanday oʻlchash kerak",
  },
  made: "Sahifa Xonabop dasturida ishlaydi",
};
