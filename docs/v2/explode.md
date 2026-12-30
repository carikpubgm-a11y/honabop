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

- haqiqiy telefonda sinalmagan.

Teshik markazidagi yarim millimetr (289,5; 1 965,5) xato emas: petlya kosasi chetdan 22,5 mm, tokcha tutgich tokchadan 2,5 mm pastda. Yumaloqlanmaydi.

3-aylana (8-davradan keyin, **hali baholanmagan**):

- poldagi soya: tegib turgan joyda ingichka toʻq chiziq, balandroqda yumshoqroq, chiroqdan nariga uzun och soya. Bir marta chiziladi (4 ms, telefonda kichikroq), faqat turgan narsa oʻzgarsa yangilanadi (`shade.ts`);
- ikki taxta uchrashgan har ichki burchakda soya, taxtalar ajralsa yoʻqoladi: hammasi bitta chizish buyrugʻi;
- taxtaning tor cheti yuzidan toʻqroq, qadamda turgan korpus endi kulrang emas;
- 360×640 da oshxona: "Pastki qator / Tepa qator", raqamlari bilan sahna enining 80% dan koʻpi (testda), roʻyxatdan tanlangan detal oʻz qatorini ochadi, tanlangan tur ikkala qatorda boʻlsa soni yonida yoziladi.

### Jahon qoidalari boʻyicha chizma (`solishtirish/chizma.md`, 1–8-bandlar; **hali baholanmagan**)

- **Umumiy varaq** (`general.ts`): eshikli old koʻrinish, ichi, A–A kesim va tepadan koʻrinish bitta yotiq A4 da, bitta masshtabda, bitta pol chizigʻida; tepadan koʻrinish old koʻrinishning tagida. Devor shtrixi, tsokol, eshik ochilish joyi, devorga mahkamlash balandligi, materiallar bor. Eshik yoʻq boʻlsa "Ichi" alohida chizilmaydi: ikkalasi bir xil.
- Kesim tortmali boʻlimdan oʻtadi, tortma boʻlmasa shtangalidan, u ham boʻlmasa eng kengidan.
- **Oʻlcham** ISO 129-1 boʻyicha: son chiziq ustida, tik son oʻngdan oʻqiladi. Son sigʻmaydigan tor joyda oʻlcham yozilmaydi (detallar jadvalida bor).
- **Burchak jadvali** (`title-block.ts`): ISO 7200 maydonlari. Bilinmagani boʻsh turadi, "Tasdiqladi" ni usta qoʻl bilan toʻldiradi.
- **Bosma**: birinchi bet umumiy varaq; ajratilgan rasmda faqat detal raqamlari, toʻrt chiziqda, chiziqlar kesishmaydi (`around.ts`); harflar faqat qadamlarda; teshiksiz detallar bitta jadvalda. Shkaf 18 oʻrniga 15 bet, oshxona 45 oʻrniga 39 bet.

Boshqa oynalar uchun (`@/lib/drawing`):

| Eksport | Nima beradi |
|---|---|
| `generalSheet(input, info?)` | umumiy varaq, 273×186 mm. Chop etishda yotiq sahifa kerak: `@page nom { size: A4 landscape }` va elementga `page: nom` |
| `explodedSheet({ ...input, plan })` | raqamlari tekis qatorda turgan ajratilgan chizma, harfsiz |
| `titleBlock(info, width?)` | burchak jadvalining oʻzi, SVG |
| `titleLine(info)` | bitta qator: raqam, nom, sana, oʻzgarish, varaq |
| `DocumentInfo` | hammasi ixtiyoriy: `owner, number, title, type, date, drawnBy, approvedBy, revision, sheet, scale, status, room` |

`<ExplodeView about={info} />`: shu maʼlumot bosmaga tushadi. Oʻzgarish raqamini va joyda oʻlchangan eni-boʻyini usta kabineti beradi, hozir ular boʻsh.

### Tuzatishlar roʻyxati (`topshiriq/D-tuzatishlar.md`)

1, 2, 4, 6, 7, 8-bandlar bajarildi (8: old koʻrinishda tutqichlar oʻz oʻrni va oʻlchamida). 3-band: metall, xira panel va hajm bor, kontakt soya 3-aylanada qoʻshildi. 5-band: tanlangan harf doim koʻrinadi, oshxona kichik telefonda qator-qator.

### Rasmlar

- `maket/explode-*-1440.jpg`, `maket/explode-390.jpg`, `maket/explode-oshxona-360.jpg`: hozirgi holat.
- `maket/explode-umumiy-varaq.jpg` (oshxona, PDF dan), `maket/explode-bosma-raqamlar.jpg`: bosma.
- `maket/explode-chizma-solishtirish.jpg`: chapda `2-aniq-chizma.png`, oʻngda bizniki. `maket/explode-ekran-solishtirish.jpg`: chapda `3-ekran-namunasi.png`.

### `2-aniq-chizma.png` bilan farq

Oʻlcham va son farqlari `audit.md` da. Chizmaning oʻzidagi farqlar:

| Namunada | Bizda | Sababi |
|---|---|---|
| Faqat taxtalar | Har mahkamlagich oʻz teshigi oldida, turi harf bilan | 4A-boʻlim talabi |
| 15 raqam | 17 raqam | Rels taxtasi qoʻshilgan; chap chetki eshik 1 mm keng, alohida qator |
| Orqa devor uzoqda | Yaqinroq | Varaqda masshtab yiriklashadi: M 1:33 |
| Masshtab yoʻq | Har chizmada M 1:N, 1 birlik = 1 mm qogʻoz | Chizgʻich bilan oʻlchasa boʻladi |
| Bitta old koʻrinish | Umumiy varaqda eshikli, ichi, A–A kesim va tepadan; har detal teshiklari bilan, kesish listlari | 4-boʻlim |

### Sinovlar

- `src/lib/explode`: 200 shkaf va boshqa har turdan 60 tadan. Hammasi bitta qadamda, 0 da yigʻilgan, teskarisi aynan, detallar toʻqnashmaydi, tutqich oʻz eshigi oldida.
- `src/lib/drawing`: raqam va yozuvlar ustma-ust tushmaydi (200 dan ortiq buyurtma); old koʻrinishda har tutqich bir marta, oʻz oʻlchamida.
- `src/lib/drawing/general.test.ts`: har turdan 40 ta buyurtma va eng kichik, eng katta oʻlchamlar. Varaqdagi har son dvigatel chetlari orasidagi masofaga teng va masshtabda chizilgan, yozuvlar tegmaydi, hammasi ramka ichida, jadval ustiga chiqmaydi.
- `src/features/explode/labels.test.ts`: 217 buyurtma, telefon va kompyuter oʻlchamida chiziq boshqa raqam, nuqta yoki begona detal ustidan oʻtmaydi; 7 turning har qadamida roʻyxatdagi har belgi rasmda bor.
- `src/features/explode/table.test.ts`: 27 namunada har mahkamlagich va detal soni 3D, roʻyxat, chizma, qadamlar va CSV da bir xil.
- `src/features/explode/shade.test.ts`: burchak soyasi oʻz taxtasidan chiqmaydi, pol soyasi chetda yoʻqoladi, oshxona qatorlari har detal va mahkamlagichni oladi.
- `tests/e2e/explode.spec.ts`: tanlash ikki tomonga, klaviatura, qadamlar, fayllar, WebGL'siz koʻrinish, 360/390/768/1440 px.
- A4: shkaf, komod, stol, oshxona PDF qilinib betlari koʻrildi.

### Tezlik

Bu serverda video karta yoʻq: kadr vaqti protsessorda chizilgan, haqiqiy telefonda **oʻlchanmagan**.

| Ekran | Buyurtma | Chizish buyrugʻi | Uchburchak | Kod vaqti | Kadr, video kartasiz |
|---|---|---|---|---|---|
| Telefon (yengil rejim) | shkaf, 654 dona | 34 | 172 ming | 2 ms | 46 ms |
| Telefon (yengil rejim) | oshxona | 37 | 222 ming | 2,3 ms | 56 ms |
| Kompyuter | shkaf | 61 | 1,14 mln | 2,5 ms | 433 ms |
| Kompyuter | oshxona | 67 | 1,55 mln | 2,8 ms | 331 ms |

Raqamlarni joylash (harakat toʻxtaganda bir marta): telefonda oʻrtacha 7 ms, eng koʻpi 25 ms; kompyuterda 31 va 101 ms.

Ketma-ket 6 kadr 55 ms dan sekin boʻlsa, sahna oʻzi nuqtalar sonini 4 marta kamaytiradi.

### Dvigatel egasiga savollar

- Tokcha eni ochiq joyga aynan teng (712 va 712): amalda 1 mm tirqish kerakmi?
- "Orqa devor mixi" tortma tagida ham ishlatiladi: "Mix 2×25" aniqroq boʻlardi.
- Tortma oldi kartasida tutqich vinti yoʻq, chunki u ichki oldi detaliga yozilgan. Usta buni kutadimi?
