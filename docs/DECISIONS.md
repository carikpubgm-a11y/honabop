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
