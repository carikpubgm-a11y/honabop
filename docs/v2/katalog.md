# Katalog, namunalar, materiallar (C6)

## 1. Kim va nimaga erishadi

- **Mijoz**, telefonda, uyda. Xonasida bo'sh devor bor, lekin nima xohlashini so'z bilan ayta olmaydi. Rasmga qarab "shunga o'xshagan" deydi, narxini bir qarashda biladi va o'ziga moslay boshlaydi.
- **Usta** mijoz yonida: "mana bunaqasi bor" deb ko'rsatadi, havolasini yuboradi.

Muvaffaqiyat: 30 soniyada bitta namuna sahifasi ochildi va "Shuni o'zimga moslash" bosildi.

## 2. Hozir nega oddiy (`docs/v2/oldin/`)

1. **Bu sahifalar umuman yo'q.** Sotiladigan mebel rasmi hech qayerda ko'rinmaydi, faqat bitta tur.
2. **Tasvir o'rnida matn va jadval** (`bosh-3`, `bosh-6`): uchta bir xil ustun, tekis fon.
3. **Narx faqat oxirida** (`demo`): besh qadamdan keyin chiqadi, shungacha odam "menga to'g'ri keladimi" deb bilmaydi.

## 3. Uch yechim

| | Kuchli | Zaif |
|---|---|---|
| **A. Internet-do'kon**: chapda filtr ustuni, o'ngda bir xil kartalar | Hamma biladi | Taqiqlangan "bir xil kartalar", 27 ta buyumga katta filtr kulgili, telefonda filtr yashirinadi |
| **B. Jurnal**: har namuna to'liq ekran, faqat varaqlanadi | Eng chiroyli | Tanlash sekin, solishtirib bo'lmaydi |
| **C. Haqiqiy nisbatdagi devor.** Rasm eni mebelning haqiqiy shaklidan chiqadi, filtr esa bitta gap: "Joyim 2,5 metrgacha, byudjetim 8 mln soʻmgacha" | Har karta har xil, sababi bor. Filtr telefonda ham bitta qarashda, oddiy tilda | Qatorlar terilishi rasm nisbatiga bog'liq, oxirgi qator bo'sh qolishi mumkin |

## 4. Tanlov: C

- **Katalog**: yetti tur yetti xil sahna, kattasi butun ekran.
- **Galereya**: rasm nisbati namunaning eni va bo'yidan hisoblanadi. Oxirgi bo'sh joyni "o'zingiz yig'ing" taklifi to'ldiradi.
- **Filtr gap**: tagi chizilgan so'zlar oddiy `select`. Klaviatura, ekran o'quvchi va telefon tanlagichi o'zidan ishlaydi. Har variant yonida natija soni.
- **Namuna**: chapda xona, o'ngda narx va tugma. Keyin aniq chizma, terrakota sahna, uchta byudjet.
- **Materiallar**: ikkita yuza yonma-yon, tagida bir xil savollarga ikki javob.

**Nima buzilishi mumkin:**
- Rasm kelmagan namuna. Yechim: dvigatel detallaridan rangli old ko'rinish, "Chizma" belgisi bilan.
- Narx uch joyda uch xil chiqadi. Yechim: hamma sahifa `facts.ts` dan oladi, u faqat dvigatelni chaqiradi, test solishtiradi.
- Material haqida noto'g'ri va'da. Yechim: faqat umumiy ma'lum xossalar, "aniq markasini usta aytadi".

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/C6-katalog.md` dagi ro'yxat. Baholar pastda.

## 6. Dizayn bahosi

`design-critic`, har sahifa 1440 va 390 px da. O'tish: o'rtacha 8 va hech bir mezon 7 dan past emas. 1-2-aylanani bitta baholovchi, 3- va 4-aylanani har safar yangi baholovchi qilgan. Rasmlar B3 yakuniy renderlari emas, shu sahnalarning qoralama (past sifatli) nusxasi edi.

| Sahifa | 1 | 2 | 3 | 4 (oxirgisi) | Natija |
|---|---|---|---|---|---|
| `/katalog` | 7,7 | 8,1 | 7,7 | 8,0 | O'tdi, zaxirasiz |
| `/katalog/[tur]` (shkaf) | 7,7 | 8,0 | 8,0 | 8,0 | O'tdi, zaxirasiz |
| `/namunalar` | 7,4 | 7,9 | 7,4 | 7,6 | **O'tmadi** |
| `/namunalar/[slug]` (mat yashil shkaf) | 8,0, telefon 6 | 8,1 | 8,1 | 8,1 | O'tdi |
| `/materiallar` | 7,1 | 7,6 | 7,1 | 7,4, tasvir 6 | **O'tmadi** |

4-aylanadan **keyin** tuzatildi, qayta baholanmagan (mustaqil baho D to'lqinda kerak):
- Namunalar endi bitta katta sahna bilan ochiladi, filtr bir qatorda, "butun list" izohi ro'yxat oxirida. Kartada old tomon materiali yozilgan: narx farqi shundan. Telefonda "3D tasvir" yozuvi rasm ustida emas, tagida, yonma-yon narxlar bir chiziqda.
- Materiallarda yog'och naqshi tiniq va butun, ikki rasmga bo'linmaydi. "Suvdan ehtiyot bo'ling" kabi javoblar katta, izohi tagida. Sahifa oxirida konstruktorga yo'l bor.
- Uchta byudjet matni faqat shu buyumda bor narsani aytadi: tortmasi yo'q shkafda rels haqida gap yo'q. Detallar jadvalida ustun nomlari ko'rinadi.
- Katalogda "N ta namunani ko'rish" narxning tagida.

Qolgan ma'lum kamchiliklar:
- LDSP kesimi mato to'qimasiga o'xshaydi, plyonkali MDF va shpon bir-biriga yaqin. Bu B3 ning `material-*` renderlari, ularga yozildi.
- "Aniq o'lchamlar"dagi old ko'rinishda tutqich chizilmagan, tokchalardagi "313" takrorlanadi (`src/lib/drawing`, B2).
- Detal raqamlari ajratilgan renderda ko'rsatilmagan, faqat jadvalda va "O'zim ajratib ko'raman" sahnasida.

Yakuniy ko'rinish: `docs/v2/maket/katalog-*.jpg` (rasmlar qoralama render).

## 7. Tekshirilgan
- Har namunaning narxi, o'lchami, detal va mahkamlagich soni dvigatelga teng, filtr birikmalari: `src/features/katalog/katalog.test.ts`.
- Filtr, "orqaga" tugmasi, natija sonini ekran o'quvchiga aytish, solishtirish, 404, sitemap, hamma havola, 360-1440 px: `tests/e2e/katalog.spec.ts`.
- Qulaylik (axe, WCAG A/AA va tavsiyalar), yetti sahifa, ikki ekran, xato yo'q: `tests/e2e/katalog-a11y.spec.ts`.
