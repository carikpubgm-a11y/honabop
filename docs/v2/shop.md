# Usta doʻkoni: `/m/[slug]` (C9)

## 1. Kim va nimaga erishadi
Mijoz QR kod yoki havoladan keladi. Ustani allaqachon biladi. Bitta savoli bor: "shu usta nima yasaydi, menga qancha boʻladi?"
Muvaffaqiyat: namunani tanladi, shu ustaning narxini koʻrdi, "Oʻzimga moslash" yoki "Shkaf buyurtma berish" ni bosdi.

## 2. Uch yechim
| | Kuchli | Zaif |
|---|---|---|
| A. Katalog: rasmli kartalar toʻri | Odatiy | Hamma doʻkon bir xil, oʻlcham sezilmaydi |
| B. Oldin forma, tagida usta haqida | Buyurtma tez | Doʻkon emas, anketa |
| **C. Ustaning devori.** Uning rangidagi devor oldida namunalari bitta masshtabda turibdi | Har usta sahifasi boshqacha, oʻlcham darrov koʻrinadi | Rang har xil: yozuv oʻqilishi kerak |

**Tanlov: C.** Mebel dvigatel detallaridan chiziladi (`FlatFront`), masshtab hammasida bitta (`--mm`).

## 3. Qoidalar
- `MakerSite` yoʻq usta: `/m/[slug]` da avvalgidek buyurtma formasi. Eski havola va QR kod ishlayveradi. Doʻkon maʼlumoti kelmasa ham forma ochiladi.
- Buyurtma formasi har usta uchun `/m/[slug]/buyurtma` da ham bor. Qoralama va oxirgi buyurtma kaliti oʻzgarmagan.
- Rang ustidagi yozuv oq yoki qora, kontrast kamida 4,5:1 (test: 5 832 rang).
- Narx: shu ustaning narxlari (`getQuotes`), "namuna narx" belgisi bilan.
- Rasm: render bor boʻlsa render, yoʻq boʻlsa jonli 3D xona. Ikkalasida "3D tasvir".
- Topilmagan namuna jim tashlab ketiladi. Boʻsh maydonlar koʻrsatilmaydi.
- "Oʻzimga moslash": `/konstruktor/[tur]?namuna=&usta=` (B4).

## 4. Tekshirildi
- `src/features/shop/shop.test.ts`, `tests/e2e/shop.spec.ts` (kompyuter va telefon).
- Skrinshotlardagi matn va rang namuna: haqiqiy usta emas, sahifada ham shunday yozilgan.

## Baholar
O'rtacha 8 va undan yuqori, hech biri 7 dan past emas, avtomatik rad yo'q: shunda sahifa o'tadi. Bahoni alohida `design-critic` qo'ygan.

| Aylana | O'rtacha | Eng past | Nima tuzatildi |
|---|---|---|---|
| 1 | 7,3 | qayd etilmagan | Tartib va tekis ustunlar |
| 2 | 7,7 | 6 (tasvir) | Devor pasaytirildi. 3D da oyoq va oshxona texnikasi yo'q edi: konstruktor (B4) bilan keldi |
| 3 | 7,9 | 7 (aniqlik) | Texnika va televizor narxga kirmasligi yozilmagan edi |
| 4 | **8,0, o'tdi** | 8 | |

Ochiq: devordagi oshxonada oyoqlar sokol ustiga chizilgan (`viewer3d/room-flat.tsx`). 450 mm tumba 5 507 200 so'm, sakkiz tortmali komod 4 928 528 so'm: butun list hisobi, `docs/SAVOLLAR.md` 24-savol. Uzun nom va logotipli do'kon tanqidchiga ko'rsatilmagan.
