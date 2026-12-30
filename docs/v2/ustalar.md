# /ustalar: ustalarga sotuv sahifasi

## Kim va nima uchun
2–10 kishilik sexi bor mebel ustasi. Telefondan ochadi, ko'pincha Telegram havolasidan. Bitta savoli bor: "Bu menga nechchi pul beradi va ishimni qiyinlashtirmaydimi?"

Oldin bunday sahifa yo'q edi. Odatdagi yechim nega oddiy chiqadi:
1. "Imkoniyatlar" kartalari qatori: har qanday dastur shunday maqtanadi, usta o'z ishini ko'rmaydi.
2. Foiz va "500+ usta" raqamlari: isboti yo'q, ishonchni o'ldiradi (bizda taqiqlangan).
3. Kabinet skrinshoti: ustaga jadval rasmi hech narsa demaydi, ushlab ko'rib bo'lmaydi.

## Uch yechim
| Yechim | Kuchi | Kamchiligi |
|---|---|---|
| A. "Bir kuning": ertalabdan kechgacha hikoya | Taniqli hayot | Uzun, isbot yo'q |
| B. Kabinet skrinshotlari va imkoniyatlar ro'yxati | Tez yasaladi | Boshqa saytlardan farqi yo'q |
| **C. Bitta son: 15 list emas, 12 list** | Isbot shu sahifada, tekshirsa bo'ladi, son dvigateldan | Tejash buyurtmalar tarkibiga bog'liq, shart halol yozilishi kerak |

**Tanlandi: C.** List ustaning eng katta xarajati va u listni ko'z bilan sanaydi. Bosh rasmda stolda 12 ta kesilgan list, devorda ortib qolgan 3 tasi turadi: rasmdagi son ham, sarlavha ham, hisoblagich ham bitta hisobdan chiqadi.

**Xavf:** har buyurtmada qoldiqni ishlatadigan ustada farq kamroq. Shuning uchun hisoblagich ostida shart ochiq yozilgan va usta shkaflarni, list narxini o'zi almashtiradi.

## Bo'limlar
1. Bosh rasm (render), bitta gap, ikki tugma.
2. Hisoblagich: 8 ta haqiqiy nisbatdagi shkaf, belgilanganlari alohida va birga kesiladi, listlar haqiqiy sxema bilan yonma-yon.
3. Jonli kabinet bo'lagi: eni surgichi, 3D, detallar jadvali va kesish sxemasi (usta kabinetidagi komponentlarning o'zi).
4. "Ish kuningizda nima o'zgaradi": odatda va Xonabop bilan.
5. Ustalar so'raydigan narsalar: narx e'lon qilinmagani ham ochiq.
6. Demo so'rovi. Demo rejimda hech kimga ketmasligi yuborishdan oldin va keyin aytiladi.

## Tayyorlik mezoni
- [x] Sonlar `planCutting` dan (test: `logic/savings.test.ts`): 15 alohida, 12 birga, 3 ta tejaladi.
- [x] Narx yonida "namuna narx", rasmda "3D tasvir".
- [ ] Shakl: xato telefon, ikki marta bosish, klaviatura (E2E).
- [ ] 360, 390, 768, 1440 da yon surilish yo'q (E2E).
- [ ] `design-critic` ≥ 8, hech biri < 7 emas.

## Baholar
Rasmlar: `maket/ustalar-1440.webp`, `maket/ustalar-390.webp`.

O'rtacha 8 va undan yuqori, hech biri 7 dan past emas, avtomatik rad yo'q: shunda sahifa o'tadi. Bahoni alohida `design-critic` qo'ygan.

| Aylana | O'rtacha | Eng past | Nima tuzatildi |
|---|---|---|---|
| 1-5 | 7,6 · 7,86 · 7,6 · 7,86 · 7,86 | qayd etilmagan | Sarlavhadagi hisob, kabinet bo'lagi, render, ritm |
| 6 | 8,0 | 7 | Avtomatik rad: "Pastga aylantiring" yozuvi jadval qatori ustiga tushgan |
| 7 | **8,0, o'tdi** | 7 (tasvir sifati) | Yozuv o'z qatorida. Keyin: ko'rinish almashsa oyna boshidan ochiladi, oxirida "Jami N ta detal" |

Zaxira yo'q. Eng past ball jonli shkafdan: `WardrobeViewer` da orqa devorda och dog' va eshik ustidagi "2 300 mm" chizig'i. Telefonda kesish sxemasi yonga suriladi. Ikkalasi boshqa modul fayli.
