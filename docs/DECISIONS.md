# Qarorlar

Har qator: nima tanlandi va nega. Hammasini keyin o'zgartirsa bo'ladi.

- **Ish branch'i** `claude/project-thread-txp0h3` (bulut sessiyasi bergan). `main` bilan umumiy tarixi yo'q edi, force push o'rniga `main` unga qo'shib olindi.
- **Butun mm.** Prototipda 778,7 kabi kasr o'lchamlar bor edi. Endi bo'lim va eshik enlari butun mm, qoldiq bo'limlarga 1 mm dan taqsimlanadi.
- **`checkFit` alohida funksiya.** `fitToRoom` faqat spec qaytaradi (brief'dagi imzo), shiftga sig'ish va "dastlabki" ogohlantirishlari `checkFit`da.
- **9 ta tayyor variant**, alohida rang tanlash yo'q. Har variantda korpus, old tomon va eshik materiali belgilangan (`contracts/materials.ts`).
- **Kromka:** 1 mm va qalinrog'i kesish o'lchamidan ayriladi, 0,4 mm li korpus kromkasi ayrilmaydi (ustalar odati).
- **Lug'at** bitta obyekt (`src/lib/i18n`), lekin bo'limlar bo'yicha fayllarga bo'lingan: parallel ishlaganda to'qnashmaydi.
- **Shrift Onest** repoda saqlanadi, chunki `oʻ gʻ` belgisi (U+02BB) borligi tekshirildi va tashqi serverga so'rov ketmaydi.
- **TypeScript 6 va ESLint 9:** Next.js 16 ning lint sozlamasi TypeScript 7 ni hali qo'llamaydi.
- **React 19.3.x ga qotirilgan:** `@react-three/fiber` 9 React 19.4 ni qo'llamaydi.
- **Bo'lim ichki eni 1200 mm dan oshmaydi.** Prototip 2660 mm shkafni bitta bo'lim va 1326 mm li eshiklar bilan qabul qilardi. Endi bunday buyurtma rad etiladi va nechta bo'lim kerakligi aytiladi.
- **Eshik ortidagi tortma.** Prototipda tortma petlyaga tegardi. Endi ikki yonda 16 mm "rels taxtasi" bor, tortma yopiq eshikdan 40 mm ichkarida (tutqich 35 mm gacha).
- **Devordan devorgacha** shkaf eng kichik o'lchovdan 10 mm tor qilinadi, aks holda joyiga kirmaydi.
- **Ko'zgu va shisha eshik** tayyor o'lchamda buyurtma qilinadi: kromka va kesish sxemasiga kirmaydi.
- **Mijoz ustaning tannarxini ko'rmaydi.** Narx serverda hisoblanadi, mijozga faqat jami summa va muddat boradi.
- **Narx o'zgarsa, buyurtma saqlanmaydi:** mijozga eski va yangi narx ko'rsatiladi, u qayta tasdiqlaydi.
- **Eski buyurtmalar:** detallar bugungi qoida bilan, narx kelishilganidek qoladi, farq bo'lsa sahifada aytiladi.
- **Bosh sahifada 3D** birinchi harakatda (skroll, bosish) yoki 2,5 soniyadan keyin yuklanadi. Ungacha xuddi shu chizma oddiy rasm bo'lib turadi.
- **Usta paroli bilan kiradi**, hisobni sayt egasi Supabase'da ochadi. Ochiq ro'yxatdan o'tish yo'q.
- **Bosh sahifadagi buyurtma tugmasi** haqiqiy serverda `NEXT_PUBLIC_HOME_MAKER_SLUG` dagi ustaga boradi.
- **CSP** faqat `frame-ancestors`, `object-src` va `base-uri` ni cheklaydi. `script-src` keyingi bosqich.
- **`@react-three/drei` olib tashlandi:** hech qayerda ishlatilmadi.
- **CI** (`.github/workflows/ci.yml`) lint, typecheck, test va build'ni yurgizadi. Brauzer testlari faqat qo'lda, `npm run test:e2e`.

## V2

- **Yangi maydonlar ixtiyoriy.** `kind` yo'q spec shkaf hisoblanadi, `interior` yo'q bo'lsa bo'limlar teng. Shuning uchun V1 buyurtma va qoralamalar o'zgarishsiz ochiladi (`fixtures/v1-storage.json` haqiqiy V1 kodi yozgan).
- **Raqamlash bitta joyda** (`numberParts`): jadval, 3D, chizma, CSV shundan oladi. Shtanga ham raqam oladi, namuna rasmdagidek.
- **Mahkamlagich qoidalari** `contracts/hardware.ts` da, `confirmed: false`. Usta ko'rmaguncha "tasdiqlanmagan" yoziladi.
- **Sarlavha shrifti:** Sofia Sans Extra Condensed, `ʻ` belgisi qo'shilgan va OFL bo'yicha nomi o'zgartirilgan. Sababi: `docs/v2/dizayn-tizimi.md`.
- **Tayyor bo'lmagan sahifa menyuda yo'q:** `src/lib/site-map.ts` dagi `ready`.
- **Havola bilan ulashish** serversiz: dizayn manzilning o'zida (`src/lib/share.ts`), ochishda sxema tekshiradi.
- **V2 `feat/v2` da**, modul PR lari ham shu branch'ga ochiladi. `main` ga faqat Jaloliddin qo'shadi.
