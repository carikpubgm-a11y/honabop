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
- [ ] `design-critic`: oʻrtacha 8. **Oxirgi bahoda oʻtmadi**, 6-boʻlim.

## 6. Baho (`design-critic`)

Har davrada yangi, mustaqil tanqidchi, 1440 va 390. Oʻtish: oʻrtacha 8, 7 dan past yoʻq.

| Davra | 1 | 2 | 3 | 4 |
|---|---|---|---|---|
| Oʻrtacha | 7,6 | 7,6 | 8,0 | **7,7** |

Hech bir mezon 7 dan past boʻlmagan. 3-davrada chegarada oʻtgan edi, keyingi oʻzgarishlardan soʻng 4-tanqidchi 7,7 qoʻydi, shuning uchun sahifa **oʻtmagan deb hisoblanadi**. 4-davradan keyin tuzatildi, lekin **qayta baholanmadi** (toʻrt davra tugadi):

- 3D da ochiq eshik shaffof edi va karavot ustiga tushardi: endi devor bilan birga past kesilgan, ostona yorugʻ.
- “Mebelni bosing va suring” maslahati birinchi harakatgacha turadi, 3D da aylantirish maslahati, tanlangan mebelda klaviatura yoʻriqnomasi.
- “Band joy” yarim shaffof: pol koʻrinadi, asosiy narsa mebelning oʻzi.
- Ogohlantirish xatodan boshqa rangda (gil rang), matni qisqa: “Shkaf oldi tor: 450 mm”.
- Rejadagi hamma nom bir xil oq yorliqda. Telefonda “Nusxa / Oʻchirish” ekranga sigʻadi, boʻsh holatda avval mebel turadi.

## 7. Maketdan farqi

- Maket alohida rasm emas, sahifaning oʻzi edi: reja birinchi tanqiddan oldin kodda chizildi, keyin toʻrt davrada oʻzgardi. `docs/v2/maket/xona-*` hozirgi holat.
- Yozilgan raqamlar mebel atrofida xoch boʻlib turadi, telefonda bitta qatorda: balandlik yetmadi.
- Oʻz buyumi (karavot) uchun chizma yoʻq, faqat joyi: nima ekanini hech kim bizga aytmagan.

## 8. Ochiq qolgani

- Mustaqil qayta baho. Haqiqiy telefon va haqiqiy printerda sinalmagan.
- Oʻng tomondagi masofa ochiq eshik yoʻlidan oʻtib devorgacha oʻlchanadi, eshikkacha emas.
- Telefonda tor mebelning nomi rejada yozilmaydi (raqami bor, nomi roʻyxatda).
