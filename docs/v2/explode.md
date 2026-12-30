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

**Darvozadan oʻtmadi:** oʻrtacha 8 kerak, 7,7 chiqdi. Hech biri 7 dan past emas. V2 10-boʻlimidagi 4 aylana (sahifada 2-5) tugadi. 5-davrada topilganlar tuzatildi, lekin **qayta baholanmagan**:
- xira raqam endi shaffof emas, ustidan chiziq oʻtmaydi; roʻyxat doim qator boshidan boshlanadi;
- yigʻish qadamida mahkamlagich harflari ham sahnada; petlya va vint oʻrta kulrang metall; detal tanlanganda bezak vintlar yoʻqoladi;
- oshxonada raqamlar kamligi roʻyxat ustida aytilgan.

Tuzatilmagani: oq panellar yorugʻligi `1-kayfiyat.png` darajasida emas (jonli 3D da yumshoq kontakt soya yoʻq, telefonni qiynaydi).

### Rasmlar

- `maket/explode-*-1440.jpg`, `maket/explode-390.jpg`: hozirgi holat.
- `maket/explode-chizma-solishtirish.jpg`: chapda `2-aniq-chizma.png`, oʻngda bizniki. `maket/explode-ekran-solishtirish.jpg`: chapda `3-ekran-namunasi.png`.

### `2-aniq-chizma.png` bilan farq

Oʻlcham va son farqlari `audit.md` da. Chizmaning oʻzidagi farqlar:

| Namunada | Bizda | Sababi |
|---|---|---|
| Faqat taxtalar | Har mahkamlagich oʻz teshigi oldida, turi harf bilan | 4A-boʻlim talabi |
| 15 raqam | 17 raqam | Rels taxtasi qoʻshilgan; chap chetki eshik 1 mm keng, alohida qator |
| Orqa devor uzoqda | Yaqinroq | Varaqda masshtab yiriklashadi: M 1:28 |
| Masshtab yoʻq | Har chizmada M 1:N, 1 birlik = 1 mm qogʻoz | Chizgʻich bilan oʻlchasa boʻladi |
| Bitta old koʻrinish | Eshiksiz, eshikli va yon kesim, har detal teshiklari bilan, kesish listlari | 4-boʻlim |

### Sinovlar

- `src/lib/explode`: 200 shkaf va boshqa har turdan 60 tadan. Hammasi bitta qadamda, 0 da yigʻilgan, teskarisi aynan, detallar toʻqnashmaydi, tutqich oʻz eshigi oldida.
- `src/lib/drawing`: raqam va yozuvlar ustma-ust tushmaydi (200 dan ortiq buyurtma).
- `src/features/explode/table.test.ts`: 27 namunada har mahkamlagich va detal soni 3D, roʻyxat, chizma, qadamlar va CSV da bir xil.
- `tests/e2e/explode.spec.ts`: tanlash ikki tomonga, klaviatura, qadamlar, fayllar, WebGL'siz koʻrinish, 360/390/768/1440 px.
- A4: shkaf, komod, stol, oshxona PDF qilinib betlari koʻrildi.

### Tezlik

Bu serverda video karta yoʻq: kadr vaqti protsessorda chizilgan, haqiqiy telefonda **oʻlchanmagan**.

| Ekran | Buyurtma | Chizish buyrugʻi | Uchburchak | Kod vaqti | Kadr, video kartasiz |
|---|---|---|---|---|---|
| Telefon (yengil rejim) | shkaf, 654 dona | 33 | 170 ming | 1,6 ms | 44 ms |
| Telefon (yengil rejim) | oshxona | 36 | 220 ming | 1,8 ms | 44 ms |
| Kompyuter | shkaf | 60 | 1,14 mln | 2,1 ms | 438 ms |
| Kompyuter | oshxona | 66 | 1,55 mln | 2,1 ms | 325 ms |

Ketma-ket 6 kadr 55 ms dan sekin boʻlsa, sahna oʻzi nuqtalar sonini 4 marta kamaytiradi.

### Dvigatel egasiga savollar

- Tokcha eni ochiq joyga aynan teng (712 va 712): amalda 1 mm tirqish kerakmi?
- "Orqa devor mixi" tortma tagida ham ishlatiladi: "Mix 2×25" aniqroq boʻlardi.
- Tortma oldi kartasida tutqich vinti yoʻq, chunki u ichki oldi detaliga yozilgan. Usta buni kutadimi?
