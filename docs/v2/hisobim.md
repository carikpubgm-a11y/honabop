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
- [ ] `design-critic`: oʻrtacha 8. **Oxirgi bahoda oʻtmadi**, 6-boʻlim.

## 6. Baho (`design-critic`)

Har davrada yangi, mustaqil tanqidchi, 1440 va 390. Oʻtish: oʻrtacha 8, 7 dan past yoʻq.

| Davra | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Oʻrtacha | 7,6 | 7,4 | 7,6 | **7,9** |

Hech bir mezon 7 dan past boʻlmagan, lekin 4-davrada bitta avtomatik yiqilish ham bor edi: telefonda ikkinchi mebelning oʻlchami oxirgi harfidan kesilgan. Sahifa **oʻtmagan**. Keyin tuzatildi, lekin **qayta baholanmadi** (toʻrt davra tugadi):

- Devordagi masshtab ekranga moslanadi: qator yo chetga aniq tugaydi, yo ekran ikki mebel orasida tugaydi. Surish tugmasi mebel ustida turmaydi.
- Taqqoslash oxirida har mebelga “Ochish” tugmasi, ichidagilar dvigatel sanogʻi bilan (“1 ta ilgich, 10 ta tokcha, 4 ta tortma”), ikki mebelda “arzonroq”, “tezroq”.
- Nom maydoni maydonga oʻxshaydi, tanlangan mebelning nomi tagida chiziq.
- Mebel polga soya bilan turadi, eshik oralaridagi chiziqlar yoʻqoldi.
- Usta qabul qilmagan buyurtmada sana “Taxminan”.

## 7. Maketdan farqi

- Maket alohida rasm emas, sahifaning oʻzi edi, toʻrt davrada oʻzgardi. `docs/v2/maket/hisobim-*` hozirgi holat.
- Boʻsh holatda mebellar xira emas, toʻliq rangda turadi.
- Kompyuterda ikki mebel yopiq va ochiq holda yonma-yon; uchta mebelda va telefonda bitta rasm, bir qism eshigi yopiq.

## 8. Ochiq qolgani

- Mustaqil qayta baho. Haqiqiy telefonda sinalmagan, haqiqiy Supabase bilan sinalmagan.
- Kichik xona rejalarida oʻlcham chiziqlari yoʻq, oʻlcham tagida yozilgan.
