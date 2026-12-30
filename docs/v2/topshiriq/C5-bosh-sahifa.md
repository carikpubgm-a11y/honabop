# C5. Bosh sahifa

Prompt: 3, 4 ("Bosh sahifada"), 4A (ishlash tartibi), 6 (`/`), 8, 10. Egalik: `src/features/hero` (yoki yangi `src/features/home`), `src/app/page.tsx`, `i18n/uz/hero.ts`, `scripts/capture-hero.ts`, `tests/e2e/hero.spec.ts`.

## Yasaladi
1. **Skroll hikoyasi**: tayyor shkaf (dvigateldan) xonada turadi → skroll bilan detallarga ajraladi, to'q terrakota sahnada to'xtaydi → qayta yig'ilib xonaga joylashadi. Orqaga skroll aynan teskari. `ExplodeStage` / `explode()` (B2), xona (B4 `RoomStage`), kadrlar (B3). Bitta progress qiymati hammasini boshqaradi.
2. **Divan butunlay olinadi**: kodi, matni, rasmlari. "Rasm yoki o'lcham yetadi" gapi ham (hozir rasmdan hisoblamaymiz).
3. Bo'limlar, har biri **boshqa tuzilishda**: mebel turlari (7 render), jonli konstruktor bo'lagi (o'lcham o'zgarsa detal, narx o'zgaradi), detallarga ajratish (haqiqiy raqamlangan chizma), materiallar (yuzalar katta), namunalar, ustalar uchun, savollar.
4. Birinchi ekran: 3 soniyada nima ekani va nima qilish kerakligi aniq. Bitta asosiy tugma.

## Diqqat
- Eski hero testlari divan sahnasini tekshiradi. **Ma'nosi** saqlanadi (orqaga skroll bir xil rasm, matnlar ustma-ust emas, reduced motion va WebGL'siz holat), faqat nishoni yangi sahnaga o'tadi. Qaysi test nega o'zgarganini `docs/v2/bosh-sahifa.md` da yoz.
- Tezlik: 3D birinchi harakatgacha yuklanmaydi, o'rnida render rasm. LCP rasmi `fetchpriority` bilan.
- "Tez kunda" turlar buyurtma bermaydi. Tayyor bo'lmagan sahifaga havola yo'q (`site-map.ts`).

## Tayyorlik mezoni
- [ ] `design-critic` ≥ 8 va hech biri < 7 emas; `oldin/bosh-*` bilan yonma-yon, farq birinchi qarashda ko'rinadi.
- [ ] Hikoyadagi detal va mahkamlagich soni ro'yxat bilan teng; skroll 9 nuqtada oldinga va orqaga bir xil.
- [ ] Telefon (Lighthouse, mobile): LCP < 2,5 s, CLS < 0,1, Accessibility ≥ 95. O'lchov sharti yozilgan.
- [ ] Reduced motion, WebGL'siz, JavaScript'siz: sahifa mazmunli.
