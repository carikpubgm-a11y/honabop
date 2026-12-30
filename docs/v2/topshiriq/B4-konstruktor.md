# B4. Konstruktor

Prompt: **7 to'liq**, 4 (konstruktor qismi), 8 ("Brauzerdagi 3D"). Egalik: `src/features/konstruktor`, `src/app/konstruktor`, `src/features/viewer3d/room*`, `src/lib/ai`, `src/app/api/ai*`, `i18n/uz/konstruktor.ts`.

## Yasaladi
`/konstruktor/[tur]` (`KIND_SLUGS`). `?d=` bo'lsa havoladagi dizayn ochiladi (`src/lib/share.ts`, tayyor), `?namuna=` bo'lsa namuna. `readyKinds` da yo'q tur: "tez kunda", buyurtma yo'q.

1. **3D xona**: `<RoomStage build selection style openDoors ...>`: devor, pol, deraza nuri, yumshoq soya, AO, mebel haqiqiy o'lchamda. `RoomStyle` 5 xil. Panel shakli `viewer3d/boards.ts` + `createSurfaces`. `/xona` va bosh sahifa ham ishlatadi, qayta ishlatsa bo'ladigan qil.
2. **To'g'ridan-to'g'ri tahrir**: devorchani sudrab bo'lim eni, tokchani sudrab balandligi (`spec.interior`). Klaviatura (strelka 10 mm, Shift bilan 1 mm) va raqam yozish. Chegaraga kelganda dvigatel sababini aytadi.
3. Orqaga / oldinga, avtomatik saqlash, variantlarni yonma-yon taqqoslash, havola bilan ulashish.
4. Ko'rinishlar: tayyor, ichi, o'lchamlar, **detallarga ajratish** (B2: `ExplodeView`, `ExplodeStage` `@/features/explode` dan; imzosi `B2-explode.md` da. Kelguncha tugmani ko'rsatma).
5. **Yordamchi**: "2 metrli shkaf, ko'p kiyim uchun" desa savol beradi va quradi. `Assistant` (`contracts/ai.ts`): qoidalar bilan ishlaydigan variant + `ClaudeProvider` (faqat serverda, faqat `ANTHROPIC_API_KEY` bo'lsa; model kodini rasmiy hujjatdan tekshir). O'lcham va narxni hech qachon AI bermaydi: u faqat spec taklif qiladi, sxema va dvigatel tekshiradi.
6. Narx va muddat doim ko'rinadi ("namuna narx"). Buyurtma: hozirgi buyurtma yo'li (`src/features/configurator`, o'lchash, tasdiq) saqlanadi. Undan nimani qayta ishlatish yoki ko'chirishni o'zing tanla, lekin eski `/demo`, `/m/[slug]`, qoralama va E2E testlar ishlab tursin.

## Bog'liqlik
`interior` hisobini va yangi turlarni B1 qo'shadi: dastlab shkaf va bir xil bo'limlar bilan boshla, tur paneli `readyKinds` dan. Teksturani B3 `createSurfaces` ichiga qo'yadi.

## Tayyorlik mezoni
- [ ] Sudrash, klaviatura va raqam bir xil natija beradi. Har holatda dvigatel xatosiz yoki sababi ko'rinadi. Orqaga qaytarish aynan oldingi holat (test).
- [ ] Sahifa yopilib ochilsa ish joyida. Havola boshqa brauzerda aynan shu dizaynni ochadi. Buzuq havola: tushunarli xabar.
- [ ] Yordamchi: kamida 30 gapli test to'plami (lotin, kirill, xato yozuv, tushunarsiz gap, zararli matn). Kalitsiz to'liq ishlaydi.
- [ ] 390 px da bir qo'l bilan: 3D ko'rinib turadi, sudrash sahifani surib yubormaydi.
- [ ] WebGL'siz: SVG ko'rinish (B2 `drawings.front`) yoki sodda chizma, forma ishlaydi.
- [ ] Yangi E2E: bo'sh sahifadan buyurtmagacha, kompyuter va telefon.
- [ ] `design-critic` ≥ 8, `oldin/demo-*` bilan yonma-yon.
