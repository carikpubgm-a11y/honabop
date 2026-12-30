export const ar = {
  open: "Kamerada koʻrish",
  /** On a phone, the beginning of the same name. */
  short: "Kamerada",
  title: "Kamerada koʻrish",
  text: (size: string) => `Mebel telefon kamerasida, xonangizning oʻzida turadi. Oʻlchami haqiqiy: ${size}.`,
  how: ["Telefonni polga qarating va sekin aylantiring.", "Mebel chiqqach, uni barmoq bilan devor yoniga suring.", "Atrofida yurib koʻring."],
  start: "Kamerani ochish",
  preparing: "Tayyorlanyapti",
  failed: "3D fayl tayyorlanmadi. Internetni tekshirib, qayta urinib koʻring.",
  note: "3D tasvir: rang va yorugʻlik haqiqiysidan farq qilishi mumkin. Joyni buyurtmadan oldin ruletka bilan oʻlchang.",
  computer: "Buning uchun telefon kerak. Kodni telefon kamerasi bilan oching, dizayn oʻsha yerda ochiladi.",
  phone: "Bu brauzer kamerada koʻrsata olmaydi. Havolani iPhoneʼda Safari, Androidʼda Chrome bilan oching.",
  missing: "Telefoningizda buni koʻrsatadigan Google ilovasi topilmadi. Google ilovasini yangilab, qayta urinib koʻring.",
  qr: "Dizaynni telefonda ochadigan QR kod",
  copy: "Havoladan nusxa olish",
  copied: "Nusxa olindi",
  copyFailed: "Nusxa olinmadi. Brauzer ruxsat bermadi.",
} as const;
