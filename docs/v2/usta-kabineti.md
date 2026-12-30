# Usta kabineti (C7)

## 1. Foydalanuvchi va maqsad

- **Usta** ustaxonada, telefonda, qoʻli band. Kabinetni ochadi va 3 soniyada biladi: *hozir nima qilishim kerak?* Bitta katta tugma bilan bajaradi.
- **Usta** kechqurun kompyuterda: buyurtmalarni suradi, birga kesadi, chizmalarni chop etadi, oy hisobini koʻradi.
- **Sayt egasi** `/admin` da: kim demo soʻradi, qaysi ustalar bor.

## 2. Hozir nega oddiy (`docs/v2/oldin/usta-*`)

1. `usta-desktop`: bitta qator va ekranning 70 foizi boʻsh. Buyurtma yozuv, mebelning oʻzi koʻrinmaydi.
2. Kabinet savolga javob bermaydi: nima kechikyapti, bugun kim kutyapti, nima kesishga tayyor. Usta har buyurtmani ochib qidiradi.
3. `usta-kesish`: atxot "%" bilan tugaydi. Haqiqiy ustaxonada qolgan boʻlak tashlanmaydi, keyingi ishga ketadi.

## 3. Uchta yechim

| Yechim | Kuchli | Zaif |
|---|---|---|
| A. Boshqaruv paneli: sonli kartalar va grafiklar | Tanish, tez yasaladi | Usta grafikka emas, ishga keladi. Bir xil kartalar qatori taqiqlangan |
| B. Suhbatga oʻxshash lenta: "X-1002 yangi", "bugun oʻlchash" | Telefonda oʻqish oson | Hamma ishni bir qarashda koʻrib boʻlmaydi, kompyuterda boʻsh |
| **C. Ustaxona sexi.** Hamma ish bitta polda, **bitta masshtabda** turibdi: har mebel oʻz detallaridan chizilgan. Ostida ishlar navbati, har biri bitta tugma bilan | Usta buyurtmani raqamidan emas, koʻrinishidan taniydi. Hech kimda yoʻq koʻrinish, bezak emas: kattaligi haqiqiy | Koʻp buyurtmada uzun: yonga suriladi. Chizma tez boʻlishi kerak |

## 4. Tanlov: C

Bitta gʻoya hamma joyda takrorlanadi: **buyurtma = mebelning oʻzi, bir xil masshtabda.** Ish stolida sex poli, taxtada kichik mebel, kalendarda kerak boʻlgan kunida turadi, mijozda uning mebellari qatori. Rasm qoʻlda chizilmaydi: `build.parts` dan.

**Menyu:** kompyuterda chapda 3 guruh (ish, hisob, doʻkon). Telefonda pastda 5 ta katta tugma, bosh barmoq yetadigan joyda.

**Nima buzilishi mumkin:**
- Koʻp buyurtma (50+): SVG ogʻirlashadi. Himoya: sexda faqat tugamagan ishlar, taxtaning oxirgi ustuni 12 tadan keyin yigʻiladi.
- Taxtada ikki oyna: biri eskirgan holatdan suradi. Himoya: surishdan oldin buyurtma qayta oʻqiladi, holati oʻzgargan boʻlsa surilmaydi va aytiladi.
- Qoldiq rejada chiroyli, arrada chiqmaydi. Himoya: qoldiq faqat boshidan oxirigacha toʻgʻri kesim bilan ajraladigan toʻrtburchak; har joylash tasodifiy test bilan tekshiriladi.
- Hisobot bilan buyurtmalar ajralib ketadi. Himoya: hisobot oʻzi hech narsa saqlamaydi, buyurtmalardan qayta hisoblaydi.

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/C7-usta-kabineti.md` dagi roʻyxat. Natijalar shu faylning oxirida.

## 6. Maket baholari (`design-critic`)

Har doirada bitta mustaqil tanqidchi hamma rasmni ochib koʻrgan. Oʻtish sharti: oʻrtacha 8 va undan yuqori, 7 dan past ball yoʻq.

| Ekran | 1-doira | 2-doira | 3-doira | 4-doira |
|---|---|---|---|---|
| Bosh stol (toʻliq va boʻsh) | 7,7 | **8,3 oʻtdi** | | |
| Taxta | 6,9 | 7,9 | **8,0 oʻtdi** | |
| Buyurtma | 7,3 | 7,7 | 7,9 | **8,0 oʻtdi** |
| Birga kesish | 7,1 | 7,6 | **8,0 oʻtdi** | |
| Kalendar | 6,7 | 7,7 | 7,9 | **8,0 oʻtdi** |

Doiralarda eng koʻp oʻzgargan joylar:
- Telefonda taxta: yonga suriladigan ustunlar oʻrniga olti bosqich tugmasi va bitta toʻliq enli ustun.
- Kesishda bir xil raqam ikki buyurtmada takrorlanardi: endi har buyurtmaning harfi va rangi bor (A1, B1).
- Hamma son engine'dan chiqadi va ekranda oʻzaro teng: detal, mahkamlagich, list, narx.

## 7. Nima qurildi

| Sahifa | Manzil |
|---|---|
| Ish stoli: sex poli, navbatdagi ishlar, hafta | `/usta` |
| Taxta: sichqon, barmoq, klaviatura, qaytarish | `/usta/buyurtmalar` |
| Buyurtma: 3D, detallar, mahkamlagich, kesish, narx, CSV | `/usta/buyurtma/[id]` |
| Ajratilgan koʻrinish (`features/explode`) | `/usta/buyurtma/[id]/detallar` |
| A4 toʻplam | `/usta/buyurtma/[id]/hujjatlar` |
| Birga kesish va qoldiqlar ombori | `/usta/kesish`, `/usta/qoldiqlar` |
| Kalendar | `/usta/kalendar` |
| Narxlar, mahkamlagich qoidalari | `/usta/narxlar`, `/usta/qoidalar` |
| Mijozlar, hisobot (CSV) | `/usta/mijozlar`, `/usta/hisobot` |
| Doʻkon sahifasi, havola va chop etiladigan QR varaq | `/usta/sahifa`, `/usta/havola` |
| Sayt egasi | `/admin` |

Tayyor holat rasmlari: `docs/v2/maket/usta-tayyor-*`.

## 8. Maketdan farqi

- Kesish: ikki ustunli koʻrinish 1280 px dan boshlanadi, 1024 da joy yetmasdi. Telefonda jami list va tugma pastda qotib turadi.
- Birga kesish oʻzi bir xil korpus listidagi eng katta guruhni belgilab qoʻyadi: maketda hammasi belgilangan edi va list tejalmasdi.
- Taxta: orqaga tugmasi nomi bilan yoziladi (“← Yangi”), kechikkan ish telefondagi bosqich tugmasida koʻrinadi.
- Kalendar: javob berilmagan buyurtmalar alohida roʻyxat.
- Hisobot: faqat usta qabul qilgan buyurtmalar qoʻshiladi, javob kutayotgani yonida alohida turadi.
- Narx yozilganda oʻzi saqlanadi. “Sahifam” esa tugma bilan: u ochiq sahifa, yarim yozilgan gap oʻzi chiqib ketmasin.

## 9. Haqiqiy sahifalar bahosi (`design-critic`)

Bitta mustaqil tanqidchi, 1440 va 390. Oʻtish: oʻrtacha 8, 7 dan past yoʻq. Har katakdagi son oʻsha davradagi ball.

| Sahifa | 1 | 2 | 3 | 4 | Natija |
|---|---|---|---|---|---|
| Ish stoli | 8,3 | 8,4 | **8,4** | | oʻtdi |
| Taxta | 7,7 | 7,9 | **8,0** | | oʻtdi |
| Buyurtma | 8,1 | 8,0 | **8,0** | | oʻtdi |
| Birga kesish | 7,1 | 8,0 | **8,0** | | oʻtdi |
| Kalendar | 8,0 | 8,0 | **8,0** | | oʻtdi |
| Boʻsh holatlar | 5,6 | 8,0 | **8,0** | | oʻtdi |
| A4 hujjatlar | **8,1** | | | | oʻtdi, birinchi ekran |
| Mahkamlagich qoidalari | 8,0 | **8,0** | | | oʻtdi, birinchi ekran |
| Mijozlar | 7,3 | **8,0** | | | oʻtdi, birinchi ekran |
| Qoldiqlar, boʻsh | 6,9 | **8,0** | | | oʻtdi, birinchi ekran |
| Qoldiqlar, toʻla | 7,4 | **8,0** | | | oʻtdi, birinchi ekran |
| Narxlar | 7,4 | 7,4 | **8,0** | | oʻtdi |
| Havola va QR | 6,7 | 7,7 | **8,0** | | oʻtdi |
| Hisobot | 7,3 | 7,4 | 7,9 | **8,0** | oʻtdi |
| Sahifam | 7,7 | 7,9 | 7,9 | **8,0** | oʻtdi |
| `/admin` | 7,0 | 7,7 | **8,0** | | oʻtdi |

8,0 olganlarda zaxira yoʻq. Oxirgi bahodan keyin mayda tuzatishlar kirdi (hisobot jadvali eni, “1 tasi ishlatildi” tugmasi, `/admin` matnlari): ular qayta baholanmagan. Tanqidchi “Kun tanlash” oynasini va A4 toʻplamning ichki betlarini koʻrmagan; betlarni men PDF qilib oʻzim koʻrdim (18 bet).

## 10. Tekshirildi

- `npm run lint`, `typecheck`, `build` toza. `npm test`: 1001 ta oʻtdi.
- `test:e2e`: 130 ta oʻtdi, 6 tasi oʻzi oʻtkazib yuboradi (boshqa modullar, faqat bitta qurilma uchun). Toʻliq yurishda 128 tasi oʻtgan edi; qolgan bitta test (telefon va kompyuter) tugmaning yangi nomiga moslandi va qayta yurgizilganda oʻtdi.
- 27 namunada detal soni 3D, jadval, CSV va chop etiladigan betlarda teng; har detal bir marta kesiladi (`order-work.test.ts`).
- Qoldiq bilan kesish: 300 ta tasodifiy ishda joylash xatosi 0.
- Taxta: sichqon, barmoq, klaviatura, ikki oyna. Hisobot = qabul qilingan buyurtmalar yigʻindisi.
- `/admin` production build'da 404.
- QR varaq PDF qilinib, kod dastur bilan oʻqildi: manzil toʻgʻri.

## 11. Ochiq qolgani

- Haqiqiy telefon va haqiqiy printerda sinalmagan.
- Haqiqiy Supabase bilan sinalmagan. Server rejimida `/admin` egasi boʻlmaganga “topilmadi” koʻrsatadi, lekin HTTP kodi 200: kirish brauzerda saqlanadi, server uni bilmaydi. Maʼlumot RLS bilan yopiq. Egasi avval `/usta` da kiradi.
- Sana maydonlarining koʻrinishi brauzer tiliga bogʻliq.
- Mahkamlagich sonlarini duradgor tasdiqlamagan (`docs/v2/engine.md`, 7-boʻlim), shuning uchun “tasdiqlanmagan” yozuvi turadi.
- Boshqa modullarga: 3D da devordagi soya 1440 da donador; ajratilgan koʻrinishda 390 da “3D tasvir” yozuvi va buyurtma raqami yoʻq.

## 12. Ikkinchi bosqich: hujjatlar va “Bugun” (30.12.2026)

Manba: `docs/v2/solishtirish/chizma.md`, `qolganlari.md` (3-band).

### Nima oʻzgardi
- **Umumiy varaq.** “Ichi” va “yon kesim” varaqlari oʻrnida bitta yotiq A4 (`generalSheet`): old, ichi, kesim, tepadan koʻrinish, izohlar va burchak jadvali. Qolgan varaqlarda bir qatorli bosh: raqam, mebel, sana, oʻzgarish, varaq soni. Bilinmagan maydon boʻsh qoladi, “Tasdiqladi”ni usta qoʻlda imzolaydi.
- **Varaqlar.** Kichik detallar qatorda ikkitadan (`partPatterns`), har teshish turi alohida, raqam tartibida. 2 200 mm shkaf 18 oʻrniga 15, oshxona (X-2024) 22 varaq (belgilari tegib qoladigan detal butun enni oladi). Yarmi boʻsh qolayotgan varaqqa yaqindagi yakka detal koʻchadi (`AHEAD`), ortgan joy chizmalar orasiga taqsimlanadi (`SPREAD`). Teshiksiz detallar bitta jadvalda, 1-2 ta boʻlsa roʻyxat ostida bir qatorda. Varaq raqami oʻng burchakda yirik, chunki roʻyxat ustani raqam bilan yuboradi. Roʻyxatdagi “Varaq” ustuni chizma qayerdaligini aytadi.
- **Harflar.** Oʻlchami bir, teshigi har xil detal roʻyxatda “2a–h”, ostida harfni qachon yozish kerakligi. Bitta turi teshiksiz boʻlsa, chizmada “teshigi yoʻq”.
- **Qoldiq qogʻozda ham bor.** Kesish listida yaroqli qoldiq oq, oʻlchami bilan. Shtrix faqat chiqindida.
- **Telefon.** Varaq ekranga butun sigʻadi, “Kattalashtirish” uni oʻqiladigan qiladi va u qoʻl bilan suriladi.
- **“Bugun”.** 3 tadan kam buyurtmada sahna past, “Navbatdagi ishlar” 1440 × 900, 1024 × 768 va 390 × 844 da birinchi ekranda toʻliq. Boʻsh hafta bitta qator.

### Oʻzgarish raqami (`Order.revision`)
0 dan boshlanadi. Joyida bir marta oʻlchangandan **keyin** oʻlcham yana oʻzgarsa, bittaga oshadi. Birinchi oʻlchash oshirmaydi: undan oldin chizma chiqmaydi. Oʻlcham oʻzgarmay saqlansa ham oshmaydi. Raqamni server sanaydi. Undan oldingi buyurtmada maydon boʻsh: hech kim sanamagan. Mahkamlagich qoidasi oʻzgarsa raqam oshmaydi.

### Kesilgan buyurtma oʻz qoidasini saqlaydi (`Order.cutRules`)
“Kesildi”gacha hisob ustaning hozirgi qoidasidan. “Kesildi”ga oʻtganda qoida, tasdiq belgisi bilan, buyurtmaga yoziladi, shundan keyin hujjat, 3D va roʻyxat faqat undan. Orqaga qaytarilsa oʻchadi. Serverda buni `set_order_status()` qiladi, brauzer yoza olmaydi, mijoz koʻrmaydi. Bu maydondan oldin kesilgan buyurtma bugungi qoidadan hisoblanadi va hujjatning oʻzida shunday yozilgan. `DEFAULT_HARDWARE_RULES` oʻzgarsa, bazadagi `default_hardware_rules()` ham yangi migratsiyada oʻzgarishi kerak (test eslatadi).

Umumiy varaq ham, mahkamlagich roʻyxati ham bitta tasdiqni oʻqiydi (`rulesConfirmed`).

### Baho (`design-critic`, darvoza: oʻrtacha kamida 8, 7 dan past yoʻq)

| | 1 | 2 | 3 | 4 | 5 | 6 | Holat |
|---|---|---|---|---|---|---|---|
| “Bugun”, kam buyurtma | 7,4 | 7,9 | 8,0 | **8,1** | | | oʻtdi |
| A4 hujjatlar | 7,0 | 7,6 | 7,6 | 7,7 | **8,0** | **8,0** | oʻtdi, zaxirasiz |

“Bugun” bir ball zaxira bilan oʻtdi (telefon 9, qolgani 8). Baholashdan keyin bitta buyurtmaning 1024 dagi joylashuvi va toʻla sahnada pol chizigʻi tuzatildi, ular qayta baholanmagan.

5- va 6-davrada yetti mezonning hammasi 8, xato son topilmadi. Keyin varaq raqami burchakka chiqdi, roʻyxat varagʻi toʻldirildi (qayta baholanmagan). 9 ga yetmaslik sababi `src/lib/drawing` da edi (16a dagi yopilgan Ø15, “kromka 0,4” birligi, umumiy oʻlcham, qora kvadrat izohi); B2 ularni PR 22 da tuzatdi, shu holat hali baholanmagan.

### Ochiq qolgani
- Haqiqiy printer, haqiqiy telefon va haqiqiy Supabase'da sinalmagan. Migratsiya faqat PGlite'da yurgizilgan.
