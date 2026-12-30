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

- [ ] Nomlash, nusxa, oʻchirish va qaytarish. Taqqoslashdagi har son konstruktordagidek (E2E).
- [ ] Shu brauzerdagi buyurtmalar va `/b/[token]` havolasi bilan qoʻshilgani koʻrinadi.
- [ ] Toʻla va boʻsh holat, 390 va 1440.
- [ ] `design-critic`: oʻrtacha 8 va undan yuqori, hech biri 7 dan past emas.
