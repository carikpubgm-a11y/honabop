# Mijoz hisobi (C8), `/hisobim`

## 1. Kim va nimaga erishadi

- **Mijoz**, bir necha kun oʻtib qaytgan. "Oʻsha shkafim qani, qaysi varianti yaxshi edi, buyurtmam qayerga keldi?"
- Natija: 5 soniyada hamma mebelini koʻradi, 2-3 tasini solishtirib bittasini tanlaydi, buyurtma holatini biladi.

## 2. Hozir nega oddiy

1. Saqlangan mebellar konstruktor ichidagi oynada, faqat bitta tur koʻrinadi.
2. Buyurtma havolasi yoʻqolsa, topib boʻlmaydi. Ikkinchi buyurtma birinchisining havolasini oʻchirib yozadi.
3. Holat sahifasi (`docs/v2/oldin/b-token-*`) yolgʻiz turadi, undan mebelga ham, xonaga ham yoʻl yoʻq.

## 3. Uch yechim

| | Kuchli | Zaif |
|---|---|---|
| **A. Kartalar toʻri** | Tanish | Taqiqlangan. Tumba bilan shkaf bir xil kattalikda koʻrinadi |
| **B. Jadval** | Taqqoslash oson | Ustaning ekrani, mijoz oʻz mebelini tanimaydi |
| **C. Devor.** Hamma mebel bitta devor tagida, bitta masshtabda turadi | Nima borligi bir qarashda, kattaligi rost | Koʻp boʻlsa yonga suriladi |

## 4. Tanlov: C

Mebelni bosgan odam uni tanlaydi: pastda narxi va amallari. Ikki-uchtasi belgilansa, oʻsha joyda taqqoslash ochiladi. Boʻsh holatda devorda yetti turning boshlangʻich mebeli xira turadi, har biri konstruktorga olib boradi.

**Nima buzilishi mumkin:**
- "Hisobim" degan soʻz server hisobini vaʼda qiladi. Shu brauzerda saqlanishi sarlavha tagida ochiq yoziladi.
- Bitta buzuq yozuv hammasini oʻldirmasin: har yozuv alohida tekshiriladi, oʻqilmagani oʻchirilmaydi.
- Narx konstruktordan farq qilmasin: oʻsha `useQuotes`, oʻsha dvigatel.

## 5. Tayyorlik mezoni

- [x] Nomlash, nusxa, oʻchirish va qaytarish. Taqqoslashdagi oʻlcham va narx konstruktordagidek (`tests/e2e/hisobim.spec.ts`).
- [x] Ketma-ket berilgan ikki buyurtma ham, `/b/[token]` havolasi bilan qoʻshilgani ham koʻrinadi. Eski “oxirgi buyurtma” yozuvi oʻz joyida.
- [x] Toʻla va boʻsh holat, 360 dan 1440 gacha.
- [x] `design-critic`: oʻrtacha 8,0, chegarada, zaxirasiz (6-boʻlim).

## 6. Baho (`design-critic`)

Har davrada yangi, mustaqil tanqidchi, 1440 va 390. Oʻtish: oʻrtacha 8, 7 dan past yoʻq.

| Davra | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13 | 14 | 15 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Oʻrtacha | 7,6 | 7,4 | 7,6 | 7,9 | 7,7 | 7,57 | 7,7 | 7,86 | 7,79 | 7,86 | 7,93 | 7,8 | 7,8 | 7,93 | **8,0** |

15-davra: **oʻtdi, zaxirasiz**. Eng pasti 7,5 (tasvir sifati), avtomatik yiqilish yoʻq. Keyin shu davraning mayda kamchiliklari tuzatildi va **qayta baholanmadi**: tanlangan mebel tagida yana narxi turadi, taqqoslashda boʻy farqi ham yozilgan (“200 mm keng, 100 mm baland”), koʻk rangli tartib raqamlari qora boʻldi.

4-davradan beri oʻzgargani:

- Buyurtma boʻlsa, sahifa u bilan ochiladi: sarlavha holatini aytadi, mebel konstruktordagi 3D xonada turadi (`RoomStage`), eshigi tugma bilan ochiladi. WebGL boʻlmasa oʻrnida tekis chizma.
- Sinov buyurtmasi ekani sanadan oldin aytiladi.
- Telefonda mebellar roʻyxatda, tanlangani oʻsha joyda tahrirlanadi; ikkitasi belgilansa, pastda “Yonma-yon koʻrish” tugmasi turadi.
- Taqqoslashda har rasm ustida “Eshigi yopiq” yoki “Ichi”, farqlar yozilgan (“+2 tokcha, +4 tortma”).
- Xona rejalarida oʻlcham chiziqlari bor, hammasi bitta masshtabda.

## 7. Maketdan farqi

- Maket alohida rasm emas, sahifaning oʻzi edi, davrama-davra oʻzgardi. `docs/v2/maket/hisobim-*` hozirgi holat.
- Boʻsh holatda mebellar xira emas, toʻliq rangda turadi.
- Kompyuterda ikki mebel yopiq va ochiq holda yonma-yon, telefonda ustma-ust; uchta mebelda bittadan rasm.

## 8. Ochiq qolgani

- Haqiqiy telefonda va haqiqiy Supabase bilan sinalmagan.
- Kuchsiz telefonda 3D rasm kamroq nuqta bilan chiziladi, shuning uchun yumshoqroq koʻrinadi.
- Devordagi mebel chizma, 3D emas: beshta 3D sahna telefonga ogʻir.
- Sayt menyusida “Hisobim” hali yoʻq (`site-map.ts` lead'niki).
