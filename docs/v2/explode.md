# Detallarga ajratish va chizmalar (B2)

## 1. Foydalanuvchi va maqsad

- **Mijoz** telefonda: "Shu shkaf nimadan yasalgan?" Surgichni suradi, mebel ajraladi, detal bosiladi, oʻlchami chiqadi. Maqsad: ishonch.
- **Usta** ustaxonada: "8-raqam qaysi list, qanday kesiladi, nechta teshik, nima bilan mahkamlanadi?" Maqsad: qogʻozni chop etib, xatosiz kesish va yigʻish.

## 2. Nega hozir oddiy (3 sabab)

1. V1 da mebel faqat butun koʻrinadi (`docs/v2/oldin/demo-desktop.jpg`): ichidagi mehnat koʻrinmaydi.
2. Usta jadvalni oladi, lekin raqamni joyi bilan bogʻlaydigan rasm yoʻq (`oldin/usta-buyurtma-*`): "Tokcha 10 ta" qayerga borishini oʻzi topadi.
3. Mahkamlagich faqat narx uchun bitta qator: nechta konfirmat, qayerga, hech qayerda yoʻq.

## 3. Uchta yechim

| Yechim | Kuchli | Zaif |
|---|---|---|
| A. Tayyor animatsiya (video yoki kadrlar) | Eng chiroyli, telefonda yengil | Har buyurtma har xil: bosib boʻlmaydi, oʻlcham bilan bogʻlanmaydi |
| B. Markazdan har tomonga sochish | Bir necha qator kod | Detallar bir-birini teshib oʻtadi, yigʻish tartibi koʻrinmaydi, chizmada raqam sigʻmaydi |
| **C. Yigʻish oʻqi boʻyicha qatlamlar** | Har detal real yoʻlidan chiqadi, orqaga aynan teskari, 3D, Blender va chizma bitta rejadan | Har detal nomiga qoida kerak, yangi turda sinov shart |

## 4. Tanlov: C

`explode()` har detal va mahkamlagichga bitta vektor va vaqt oraligʻi beradi. Yon devor va oraliq devorlar eniga ochiladi, tepasi yuqoriga, tagi pastga, orqa devor orqaga, tokcha, tortma va eshik oldinga chiqadi. Tortma oʻzi ham qutiga ajraladi. Mahkamlagich oʻzi kirgan teshik oʻqi boʻylab chiqadi va shu detal bilan birga yuradi.

**Qanday buzilishi mumkin:**
- Yangi turda detal boshqasiga uriladi. Himoya: `explode()` oʻzi yoʻl boʻylab tekshiradi, urilsa ikki detalning vaqtini tenglashtiradi; sinovda har buyurtma.
- Eshiklar ichini toʻsadi. Himoya: eshik uzoqroq chiqadi, raqam faqat koʻrinadigan joyga qoʻyiladi (sinovda mustaqil nur bilan tekshiriladi).
- Minglab mahkamlagich telefonni qiynaydi. Himoya: bir turdagi hamma dona bitta chizish buyrugʻi.

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/B2-explode.md` dagi roʻyxat. Natijalar shu faylning oxirida.

## 6. Natija

Sinov sahifasi: `/demo/detallar?namuna=<namuna slug>` (`noindex`). Boshqa oynalar uchun: `import { ExplodeStage, ExplodeView } from "@/features/explode"`.

### Tanqidchi baholari

| Davra | Nima koʻrsatildi | Taassurot | Tasvir | Ierarxiya | Boʻshliq | Aniqlik | Oʻziga xos | Telefon | Oʻrtacha |
|---|---|---|---|---|---|---|---|---|---|
| 1 | maket (ishlaydigan prototip) | 8 | 7 | 8 | 7 | 6 | 8 | 5 | 7,0 |
| 2 | sahifa | 8 | 6 | 7 | 7 | 7 | 8 | 7 | 7,1 |
| 3 | sahifa | 8 | 7 | 8 | 7 | 7 | 8 | 7 | 7,4 |
| 4 | sahifa | 8 | 7 | 8 | 7,5 | 7 | 8,5 | 8 | 7,7 |
| 5 | sahifa | 8 | 7 | 8 | 8 | 7 | 8 | 8 | 7,7 |
| 6 | mustaqil (bosh oyna) | – | – | – | – | – | – | – | 7,3 |
| 7 | sahifa va bosma, 1-tuzatishdan keyin | 8 | 7 | 8 | 7 | 6 | 8 | 7 | 7,3 |
| 8 | sahifa va bosma, 2-tuzatishdan keyin | 8,5 | 7,5 | 8 | 8 | 7 | 8,5 | 7,5 | 7,86 |

**Darvozadan oʻtmadi:** oʻrtacha 8 kerak, oxirgi baho 7,86. Hech biri 7 dan past emas, avtomatik yiqilish yoʻq. Bosh oyna bergan 2 aylana (7 va 8) tugadi. 8-davrada topilganlar tuzatildi, lekin **qayta baholanmagan**:

- bosmada va ekranda qadam roʻyxatidagi har raqam va harf rasmda ham bor (toʻsilgani uzuq halqa bilan), 7 turda test qilinadi;
- naqsh yoʻnalishi: detal chizmasida strelka, betda "naqsh doim A boʻylab";
- shtanga qadamda tokcha ostida yashirinmaydi, yon devor tepasidagi hech qayerga bormaydigan chiziq olib tashlandi;
- ajratilgan holatda soya yumshoqroq, mahkamlagich tabida yogʻoch ochroq;
- tanlangan mahkamlagich taxta ortida ham koʻrinadi: roʻyxatda 12 ta boʻlsa, rasmda ham 12 ta;
- telefonda sarlavha ikki qator (360 px da uch), sahnaga koʻproq joy qoldi.

Tuzatilmagani:

- oq panellar va metall `1-kayfiyat.png` darajasida emas (jonli 3D da yumshoq kontakt soya yoʻq, telefonni qiynaydi);
- 360×640 da oshxona mayda: toʻliq ekran tugmasi bor;
- teshik oʻrnida yarim millimetr (289,5; 1965,5) dvigateldan keladi: chizma uni oʻzgartirmaydi.

### Tuzatishlar roʻyxati (`topshiriq/D-tuzatishlar.md`)

1, 2, 4, 6, 7, 8-bandlar bajarildi (8: old koʻrinishda tutqichlar oʻz oʻrni va oʻlchamida). 3-band qisman: metall, xira panel va hajm bor, kontakt soya yoʻq. 5-band: tanlangan harf doim koʻrinadi, oshxona kichik telefonda hali mayda.

### Rasmlar

- `maket/explode-*-1440.jpg`, `maket/explode-390.jpg`: hozirgi holat.
- `maket/explode-chizma-solishtirish.jpg`: chapda `2-aniq-chizma.png`, oʻngda bizniki. `maket/explode-ekran-solishtirish.jpg`: chapda `3-ekran-namunasi.png`.

### `2-aniq-chizma.png` bilan farq

Oʻlcham va son farqlari `audit.md` da. Chizmaning oʻzidagi farqlar:

| Namunada | Bizda | Sababi |
|---|---|---|
| Faqat taxtalar | Har mahkamlagich oʻz teshigi oldida, turi harf bilan | 4A-boʻlim talabi |
| 15 raqam | 17 raqam | Rels taxtasi qoʻshilgan; chap chetki eshik 1 mm keng, alohida qator |
| Orqa devor uzoqda | Yaqinroq | Varaqda masshtab yiriklashadi: M 1:33 |
| Masshtab yoʻq | Har chizmada M 1:N, 1 birlik = 1 mm qogʻoz | Chizgʻich bilan oʻlchasa boʻladi |
| Bitta old koʻrinish | Eshiksiz, eshikli va yon kesim, har detal teshiklari bilan, kesish listlari | 4-boʻlim |

### Sinovlar

- `src/lib/explode`: 200 shkaf va boshqa har turdan 60 tadan. Hammasi bitta qadamda, 0 da yigʻilgan, teskarisi aynan, detallar toʻqnashmaydi, tutqich oʻz eshigi oldida.
- `src/lib/drawing`: raqam va yozuvlar ustma-ust tushmaydi (200 dan ortiq buyurtma); old koʻrinishda har tutqich bir marta, oʻz oʻlchamida.
- `src/features/explode/labels.test.ts`: 217 buyurtma, telefon va kompyuter oʻlchamida chiziq boshqa raqam, nuqta yoki begona detal ustidan oʻtmaydi; 7 turning har qadamida roʻyxatdagi har belgi rasmda bor.
- `src/features/explode/table.test.ts`: 27 namunada har mahkamlagich va detal soni 3D, roʻyxat, chizma, qadamlar va CSV da bir xil.
- `tests/e2e/explode.spec.ts`: tanlash ikki tomonga, klaviatura, qadamlar, fayllar, WebGL'siz koʻrinish, 360/390/768/1440 px.
- A4: shkaf, komod, stol, oshxona PDF qilinib betlari koʻrildi.

### Tezlik

Bu serverda video karta yoʻq: kadr vaqti protsessorda chizilgan, haqiqiy telefonda **oʻlchanmagan**.

| Ekran | Buyurtma | Chizish buyrugʻi | Uchburchak | Kod vaqti | Kadr, video kartasiz |
|---|---|---|---|---|---|
| Telefon (yengil rejim) | shkaf, 654 dona | 33 | 170 ming | 1,6 ms | 45 ms |
| Telefon (yengil rejim) | oshxona | 36 | 220 ming | 1,9 ms | 54 ms |
| Kompyuter | shkaf | 60 | 1,14 mln | 2,1 ms | 409 ms |
| Kompyuter | oshxona | 66 | 1,55 mln | 2,2 ms | 322 ms |

Raqamlarni joylash (harakat toʻxtaganda bir marta): telefonda oʻrtacha 7 ms, eng koʻpi 25 ms; kompyuterda 31 va 101 ms.

Ketma-ket 6 kadr 55 ms dan sekin boʻlsa, sahna oʻzi nuqtalar sonini 4 marta kamaytiradi.

### Dvigatel egasiga savollar

- Tokcha eni ochiq joyga aynan teng (712 va 712): amalda 1 mm tirqish kerakmi?
- "Orqa devor mixi" tortma tagida ham ishlatiladi: "Mix 2×25" aniqroq boʻlardi.
- Tortma oldi kartasida tutqich vinti yoʻq, chunki u ichki oldi detaliga yozilgan. Usta buni kutadimi?
- Teshik oʻrni yarim millimetr chiqadi (289,5 va 290 yonma-yon). Butun mm ga keltirish dvigatelda, juft detal bilan birga boʻlishi kerak.
