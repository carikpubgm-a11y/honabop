# /olchash: joyni o'lchash sahifasi

## Kim va nima uchun
Shkaf buyurtma qilmoqchi bo'lgan odam, qo'lida ruletka va telefon. Bitta vazifasi bor: to'g'ri sonlarni olib, konstruktorga kiritish.

Odatdagi yechim nega oddiy chiqadi:
1. Matnli yo'riqnoma: 10 band o'qiladi, xonaga borguncha esdan chiqadi.
2. Belgili (ikonka) qadamlar: qayerdan qayergacha o'lchash ko'rinmaydi.
3. PDF fayl alohida turadi, saytdagi qoidadan farq qilib qoladi.

## Uch yechim
| Yechim | Kuchi | Kamchiligi |
|---|---|---|
| A. Video | Tushunarli | Haqiqiy video yo'q, internet yeydi, qo'lda ushlab turib bo'lmaydi |
| B. Birma-bir so'raydigan yordamchi | Xatoni kamaytiradi | Konstruktor o'zi shu ishni qiladi, takror |
| **C. O'lchov chiziqlari yotqizilgan haqiqiy xona + A4 varaq** | Bir qarashda tushuniladi, varaq xonaga birga boradi | Rasm va chiziq bir xil geometriyadan chiqishi shart |

**Tanlandi: C.** Rasm (Blender), ekrandagi chiziqlar va chizmalar bitta faylga (`room.ts`) tayanadi. **Xavf:** qoida o'zgarsa varaq eskirib qoladi. Shuning uchun zazorlar shartnomadan, eng baland bo'y dvigateldan olinadi, test ham bor.

## Bo'limlar
Xona rasmi va uchta en · eni va bo'yi chizmada · chuqurligi tepadan · shift va turg'izish (surgich, son dvigateldan) · devordagi to'siqlar · "240 emas, 2 400" tekshirgichi · A4 varaq.

## Tayyorlik mezoni
- [x] Zazor, shift qoidasi va o'lcham o'qish dvigatel bilan bir xil funksiyadan.
- [x] A4: 1 bet, PDF qilib ko'rildi.
- [x] Rasmda "3D tasvir".

## Baholar
O'rtacha 8 va undan yuqori, hech biri 7 dan past emas, avtomatik rad yo'q: shunda sahifa o'tadi. Bahoni alohida `design-critic` qo'ygan.

| Aylana | O'rtacha | Eng past | Nima tuzatildi |
|---|---|---|---|
| 1 | 7,43 | qayd etilmagan | Xona renderi, egilgan ruletka chizmasi, yozuv kattaligi |
| 2 | **8,0, o'tdi** | 7 dan past emas | Keyin varaqdagi "eng kichigi" kataklariga "Eni" va "Bo'yi" yozildi |

A4 varaq PDF qilib ochib ko'rilgan: 1 bet.
