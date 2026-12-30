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
