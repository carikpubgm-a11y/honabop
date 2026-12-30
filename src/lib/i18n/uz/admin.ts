import type { DemoRequest } from "@/lib/contracts";

/** /admin: only the owner of the site ever reads this. */
export const admin = {
  title: "Sayt egasi",
  demoText: "Demo rejim, faqat ishlab chiqish serverida ochiladi. Haqiqiy saytda bu sahifa kirishsiz “topilmadi” deb chiqadi.",
  privacy: "Bu yerda ustalarning narxi va mijozlari koʻrinmaydi.",
  tabs: "Boʻlimlar",
  requests: "Demo soʻrovlar",
  makers: "Ustalar",
  samples: "Namunalar",
  open: (count: number) => (count ? `${count} ta soʻrov javob kutmoqda.` : "Javob kutayotgan soʻrov yoʻq."),
  statuses: { new: "Yangi", called: "Qoʻngʻiroq qilindi", closed: "Yopildi" } satisfies Record<DemoRequest["status"], string>,
  setStatus: "Holat",
  noRequests: "Demo soʻrov hali kelmagan. “Ustalar uchun” sahifasidagi formadan kelgan soʻrovlar shu yerda chiqadi.",
  maker: "Usta",
  city: "Shahar",
  since: "Qoʻshilgan",
  shop: "Sahifasi",
  sampleMaker: "namuna",
  noMakers: "Usta hali yoʻq.",
  makersCount: (count: number) => `${count} ta usta`,
  samplesText: "Namunalar kodda turadi (src/content/samples.ts). Har biri dvigatel qoidalari bilan qayta hisoblanadi.",
  samplesCount: (count: number) => `${count} ta namuna`,
  parts: (count: number) => `${count} ta detal`,
  rendered: "Render bor",
  drawn: "Render yoʻq, jonli 3D",
  broken: "Bugungi qoidalar bilan yasalmaydi",
} as const;
