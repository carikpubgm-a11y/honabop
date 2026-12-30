# /savollar

## Kim va nima uchun
Buyurtma berishdan oldin ikkilanayotgan odam. Bitta savoliga 10 soniyada javob olishi kerak.

Odatdagi yechim nega oddiy chiqadi:
1. Yopiq akkordeonlar ro'yxati: javob borligini ko'rish uchun har birini ochish kerak.
2. Javob faqat matn: "narx nimadan yig'iladi"ni gap bilan tushuntirib bo'lmaydi.
3. Qidiruv kichik maydon bo'lib burchakda turadi, "o'lcham" va "olcham" har xil so'z hisoblanadi.

## Uch yechim
| Yechim | Kuchi | Kamchiligi |
|---|---|---|
| A. Chat yordamchi | Erkin savol | Kalit kerak, noto'g'ri javob xavfi |
| B. Akkordeon | Tez | Har saytda bor |
| **C. Sahifaning o'zi savol maydoni** | Yozgan zahoti qisqaradi, birinchi javoblar ochiq, javobda chizma bor | Savol kam bo'lsa qidiruv bo'sh chiqishi mumkin: unda "yozing" deyiladi |

**Tanlandi: C.** Javobdagi har son (narx tarkibi, muddat, chegara, zazor) dvigatel yoki shartnomadan. **Xavf:** matn dastur bilan ajralib ketishi, shuning uchun sonlar qo'lda yozilmaydi.

## Tayyorlik mezoni
- [x] JavaScript'siz ham hamma savol ko'rinadi.
- [x] Apostrofsiz yozilgan so'z ham topiladi (test).
- [x] "namuna narx" va "3D tasvir" belgilari bor.

## Baholar
O'rtacha 8 va undan yuqori, hech biri 7 dan past emas, avtomatik rad yo'q: shunda sahifa o'tadi. Bahoni alohida `design-critic` qo'ygan.

| Aylana | O'rtacha | Eng past | Nima tuzatildi |
|---|---|---|---|
| 1 | 7,6 | qayd etilmagan | Maydon, kesilgan taxta renderi, bo'limlar har xil tuzilishda |
| 2 | 7,9 | 7 (aniqlik) | "Boshqa mebel" javobi saytga zid edi, tik o'lcham yozuvi chiziqqa tekkan |
| 3 | **8,0, o'tdi** | 8 | Javobda yettala konstruktorga havola |

Ochiq: "Konstruktorni ochish" hali `/demo` ga olib boradi (`ORDER_PATH`, lead qarori).
