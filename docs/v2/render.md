# Render: fotodek tasvirlar va materiallar

## 1. Kim va nimaga erishadi
Mijoz namunani telefonda ko'radi va 3 soniyada "shu mening xonamda ham turishi mumkin" deydi. Usta ajratilgan rasmni ko'rib "bu haqiqiy detallar" deb ishonadi.

## 2. Hozir nega oddiy (skrinshotlarga qarab)
1. `oldin/demo-desktop`: shkaf bo'shliqda turadi: xona, buyum, odam izi yo'q.
2. Yog'och 512 × 1024 naqshi bir xil to'lqin: har eshikda bir xil takrorlanadi, tolasi va teshikchasi yo'q.
3. Yorug'lik hamma tomondan bir xil: soya va qirra yaltirashi ko'rinmaydi, material bir-biridan ajralmaydi.

## 3. Uch yechim
| Yechim | Kuchli | Zaif |
|---|---|---|
| Studiya: hamma mebel bitta oq fonda | Tez, shovqinsiz, bir xil | Yana "bo'shliqdagi shkaf", katalogga o'xshaydi |
| 24 ta qo'lda yig'ilgan xona | Har rasm o'ziga xos | Yangi namuna qo'shilsa yana qo'l mehnati, "bir xil kirish, bir xil rasm" buziladi |
| **Tanlandi: parametrik xona.** 5 uslub, har biri devori, poli, derazasi, soati bilan farq qiladi. Buyumlar dvigatel qaytargan bo'sh joylarga o'zi joylashadi | Yangi tur yoki namuna bitta buyruq bilan chiqadi, takrorlanadi, tekshiriladi | Xonalar bir-biriga o'xshab qolishi mumkin |

## 4. Tanlov va xavfi
- Xavf: 24 rasm bir qolipdan chiqqandek. Chora: kamera burchagi, deraza tomoni, quyosh soati, buyumlar va gilam namunaning urug'idan (seed) tanlanadi; eshiklarning bir qismi ochiq.
- Xavf: kiyim va o'simlik sun'iy chiqadi. Chora: ular kichik, orqa planda; katta kadrda mebelning o'zi.
- Xavf: rasm dvigatel bilan ajralib ketadi. Chora: Blender'da mebel o'lchami yozilmaydi, hammasi JSON'dan; sonlar test bilan solishtiriladi.

## 5. Tayyorlik mezoni
`docs/v2/topshiriq/B3-render.md` dagi ro'yxat. Baholar va farqlar shu faylning oxirida.
