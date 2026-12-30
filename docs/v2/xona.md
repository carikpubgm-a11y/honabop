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

- [x] 10 000 tasodifiy joylashuvda ustma-ust va devordan chiqish mustaqil hisob bilan bir xil topiladi (`logic/logic.test.ts`). Oʻlcham dvigateldan.
- [x] Barmoq, strelka, raqam: bir xil natija, har biri orqaga qaytadi (`tests/e2e/xona.spec.ts`).
- [x] Tekshiruvlar soʻz bilan va joyida: ustma-ust, devordan chiqish, eshik yoʻli, deraza, yoʻlak 600 mm.
- [x] A4 da oʻlchamli reja, dumaloq masshtabda. PDF qilib koʻrildi.
- [x] WebGL'siz reja toʻliq ishlaydi.
- [x] `design-critic`: oʻrtacha 8,0, chegarada, zaxirasiz (6-boʻlim).

## 6. Baho (`design-critic`)

Har davrada yangi, mustaqil tanqidchi, 1440 va 390. Oʻtish: oʻrtacha 8, 7 dan past yoʻq.

| Davra | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Oʻrtacha | 7,6 | 7,6 | 8,0 | 7,7 | 7,57 | 8,07 | 8,0 | 8,0 | 7,93 | 7,93 | 7,86 | **8,0** |

12-davra: **oʻtdi, zaxirasiz**. Eng pasti 7,5 (tasvir sifati: 3D), avtomatik yiqilish yoʻq. 11-davrada bitta avtomatik yiqilish bor edi: tanlash ramkasi devor harfini yopgan, tuzatilgan. 12-davradan keyin ikki mayda narsa qoʻshildi va **qayta baholanmadi**: “Hammasi sigʻadi” yonida belgi, telefondagi roʻyxat ustida “Eni × boʻyi × chuq., mm”.

4-davradan beri oʻzgargani:

- Rejada yumshoq yorugʻlik va soya, karavotda choyshab va yostiq. Ustma-ust tushgan joyning oʻlchami boʻsh polda, chiziq bilan. Bitta mebel tanlansa, qolganlari xiralashadi.
- Hukm raqam bilan: “Eshik ochiladi, mebel oldi kamida 800 mm boʻsh”. Xatoda asosiy (koʻk) tugma “Joy topish”, unda mebellarning raqami turadi.
- Mebel eshik yonida tursa, masofa ochiq eshikkacha oʻlchanadi.
- 3D da eshik past kesilgan, devorlar yorugʻroq. A4 da D devor boʻylab ham oʻlcham zanjiri bor.

## 7. Maketdan farqi

- Maket alohida rasm emas, sahifaning oʻzi edi: reja birinchi tanqiddan oldin kodda chizildi, keyin davrama-davra oʻzgardi. `docs/v2/maket/xona-*` hozirgi holat.
- Yozilgan raqamlar mebel atrofida xoch boʻlib turadi, telefonda bitta qatorda: balandlik yetmadi.
- Karavot, divan va shunga oʻxshash tanish buyumlar oddiy chiziladi, qolganlarining faqat joyi: nima ekanini hech kim bizga aytmagan.

## 8. Ochiq qolgani

- Haqiqiy telefon va haqiqiy printerda sinalmagan.
- 3D eng zaif joyi: gilam, chiroq, gul yoʻq, oʻrin-koʻrpa oddiy.
- Xona oʻlchami maydonida “4200” probelsiz: umumiy `NumberInput` konstruktorniki.
- Rejadan buyurtmaga toʻgʻridan-toʻgʻri yoʻl yoʻq, faqat chop etish: buyurtma har mebel uchun konstruktorda beriladi.
