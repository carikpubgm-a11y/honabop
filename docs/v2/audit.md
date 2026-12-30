# Audit: V1 qanday holatda edi

Rasmlar: `docs/v2/oldin/` (390 va 1440 px, 2026-12-30). Asos branch: `claude/project-thread-txp0h3`. O'zgartirishdan oldin lint, typecheck, 272 test va build o'tgan.

## Nega oddiy ko'rinadi

1. **Tasvir kam, bo'sh joy ko'p.** Bosh sahifada divandan boshqa narsa ko'rinmaydi (`bosh-3`, `bosh-6`). Divan esa sotilmaydi. Undan keyin tekis pushti fon va uchta bir xil ustun.
2. **Hamma narsa bir xil kattalikda.** Sarlavha, matn va tugma bitta shriftda, bir xil chapga tekislangan. Ko'zni ushlaydigan bitta joy yo'q.
3. **3D "o'yinchoq" ko'rinadi.** Yog'och naqshi bir xil takrorlanadi, qirralar o'tkir, soya sust, shkaf bo'shliqda turadi (`demo-desktop`).
4. **Usta kabineti jadval xolos.** `usta-desktop`: bitta qator va ekranning 70 foizi bo'sh. `usta-kesish`: faqat "buyurtma yo'q". Bugun nima qilish kerakligi ko'rinmaydi.
5. **Faqat bitta mebel turi va bitta yo'l.** Katalog, namuna, material, ustalar uchun sahifa yo'q.

## Nima yaxshi, saqlanadi

- Hisob to'g'ri: 1 mm xato yo'q, kesish joylashuvi haqiqiy.
- Buyurtma yo'li boshidan oxirigacha yuradi, matnlar sodda va halol.
- Telefonda sinmaydi, klaviatura bilan ishlaydi.

## `2-aniq-chizma.png` bilan farq

Bir xil buyurtma (2200 × 2300 × 600; kiyim ilgich, tokcha, tortma; eshikli) bugungi dvigatelda 52 detal, 17 raqam. Rasmda 50 detal, 15 raqam. Rasm eski prototipdan, sonlar unga majburan moslanmaydi.

| Rasmda | Hozir | Sababi |
|---|---|---|
| Yo'q | 10-raqam: tortma yon taxtasi, 802 × 509, 2 ta | Prototipda tortma eshik petlyasiga tegardi. Ikki yonda 16 mm taxta bor, rels shunga mahkamlanadi |
| Tortma oldi 708 × 196 | 676 × 196 | Yon taxtalar 2 × 16 mm joy oladi |
| Tortma ichki oldi va orqasi 654 × 140 | 622 × 140 | O'sha sabab |
| Tortma tagi 686 × 500 | 654 × 500 | O'sha sabab |
| Eshik 2216 × 363,2, 6 ta | 2216 × 364 (1 ta) va 2216 × 363 (5 ta) | O'lchamlar faqat butun mm. Yig'indi aniq chiqadi, usta 0,2 mm kesa olmaydi |

Qolgan 10 qator (yon devor, tepa, past, sokol, ikkita orqa devor, oraliq devor, tokcha, shtanga, tortma yoni) o'lchami va soni bilan bir xil. Petlya 30, rels 4 juft: bir xil. Tekshiradigan test: `src/lib/contracts/v1.test.ts`.

## Namuna rasmlar haqida

`docs/v2/namuna/1-kayfiyat.png` birovning mahsuloti. U faqat yorug'lik va kayfiyat uchun namuna: saytga qo'yilmaydi, shakli ko'chirilmaydi.
