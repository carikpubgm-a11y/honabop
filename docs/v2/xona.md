# Xona rejasi (C8), `/xona`

## 1. Kim va nimaga erishadi

- **Mijoz**, uyda, telefon va ruletka bilan. Savoli: "Shu xonaga shkaf, stol va komod sigʻadimi, eshik ochiladimi, oradan oʻtib boʻladimi?"
- Natija: masshtabli reja, har mebelning devordan masofasi, xato boʻlsa aniq joyi va qancha mm yetmasligi. Chop etib ustaga beradi.

## 2. Hozir nega oddiy

Sahifa umuman yoʻq. Uning oʻrnidagi yoʻl oddiy koʻrinadi:
1. Konstruktor bitta mebelni **oʻzi oʻylab topgan** xonada koʻrsatadi. Mijozning eshigi va derazasi yoʻq.
2. Joy faqat uchta raqam bilan tekshiriladi (`docs/v2/oldin/demo-*`): boshqa mebel, eshik yoʻli koʻrinmaydi.
3. Bir nechta mebelni birga koʻrish, narxini birga bilish mumkin emas.

## 3. Uch yechim

| | Kuchli | Zaif |
|---|---|---|
| **A. Savol-javob**: oʻlcham, eshik, deraza, keyin tayyor joylashuv | Telefonda oson | "Shkafni bu yoqqa sursam-chi?" degan savolga javob yoʻq |
| **B. Oʻyin kabi 3D**: hammasi 3D da suriladi | Taʼsirli | Devor orqasi koʻrinmaydi, aniq mm qiyin, WebGL boʻlmasa hech narsa yoʻq |
| **C. Yerga yoyilgan reja.** Tepadan chizma asosiy: pol, devor kesimi, mebel dvigatel detallaridan. 3D oʻsha xonani burchakdan koʻrsatadi | Aniq, WebGL'siz toʻliq ishlaydi, chop etiladi | Tepadan qaralgan shkafni hamma ham tanimaydi |

## 4. Tanlov: C

Zaif tomoni uchun: har mebelda raqam, roʻyxatda oʻsha raqam yonida old koʻrinishi; 3D bitta bosishda.

**Bitta qoida:** barmoq, strelka va yozilgan raqam bitta funksiyadan oʻtadi (`logic/place.ts`).

**Tekshiruv qanday aniq:** hamma mebel toʻgʻri toʻrtburchak, eshik yoʻli chorak doira. Yoʻlak eshikdan mebel oldigacha 600 mm li odam yura oladimi, deb tekshiriladi. Yura olmasa, eng tor joyi **aniq mm** da topiladi va rejada boʻyaladi. Kataklarga boʻlib taxmin qilinmaydi.

**Nima buzilishi mumkin:**
- Telefonda sudrash sahifani suradi: faqat tanlangan narsada `touch-action: none`.
- Devorga yopishish strelkani ushlab qoladi: yopishish faqat sudrashda.
- Mijozning karavoti dvigatelda yoʻq, usiz yoʻlak hisobi yolgʻon chiqadi. Yechim: "band joy", mijoz oʻzi oʻlchagan toʻrtburchak. Mebel sifatida chizilmaydi, narxga kirmaydi.
- Konstruktordan qaytganda oʻzgarish yoʻqoladi. Yechim: qaysi mebel ochilgani yozib qoʻyiladi, qaytganda yangisi olinadi, bekor qilsa boʻladi.

## 5. Tayyorlik mezoni

- [ ] 10 000 tasodifiy joylashuvda ustma-ust va devordan chiqish mustaqil hisob bilan bir xil topiladi. Oʻlcham dvigateldan.
- [ ] Barmoq, strelka, raqam: bir xil natija. Orqaga qaytarish.
- [ ] Beshta tekshiruv soʻz bilan va joyida: ustma-ust, devordan chiqish, eshik yoʻli, deraza, yoʻlak 600 mm.
- [ ] A4 da oʻlchamli reja, yozuv kamida 2,5 mm.
- [ ] WebGL'siz reja toʻliq ishlaydi.
- [ ] `design-critic`: oʻrtacha 8 va undan yuqori, hech biri 7 dan past emas.
