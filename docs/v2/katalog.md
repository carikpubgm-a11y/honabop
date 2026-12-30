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
- **Turlar yorliqlari** (ikkinchi bosqich, Tylko va IKEA dagidek): "Turlar", "Hammasi" va yetti tur. `/katalog`, `/namunalar` va `/katalog/[tur]` da bir xil turadi, shuning uchun menyuda alohida "Namunalar" kerak emas.
- **Filtr**: oddiy tugmalar qatori. Birinchi bosqichdagi gap ko'rinishi olib tashlandi, chunki hech bir yetakchi saytda yo'q. Har tugma ichida oddiy `select`, tanlangani to'q va "×" bilan, rang doirachalarda. Telefonda qator yonga suriladi, tanlangani oldinga chiqadi. "Filtr" oynasi qilinmadi: 27 ta namuna va to'rtta savolga qo'shimcha qadam bo'lardi.
- **Namuna**: chapda xona, tagida kichik rasmlar (ichi, detallari, 3D), o'ngda narx va tugma. Keyin aniq chizma, uchta byudjet, terrakota sahna. Terrakota sahnada rasm, raqamli chizma va qo'lda ajratish bor, harflar mahkamlagich ro'yxatida yozilgan.
- **Materiallar**: ikkita yuza yonma-yon, o'rtasida narx farqi, tagida bir xil savollarga ikki javob. Yuzalar byudjet bo'yicha, bir xil kadrda. Oxirida shu yuzadagi haqiqiy shkaf.

**Nima buzilishi mumkin:**
- Rasm kelmagan namuna. Yechim: dvigatel detallaridan rangli old ko'rinish, "Chizma" belgisi bilan.
- Narx uch joyda uch xil chiqadi. Yechim: hamma sahifa `facts.ts` dan oladi, u faqat dvigatelni chaqiradi, test solishtiradi.
- Material haqida noto'g'ri va'da. Yechim: faqat umumiy ma'lum xossalar, "aniq markasini usta aytadi".

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/C6-katalog.md` dagi ro'yxat. Baholar pastda.

## 6. Dizayn bahosi

`design-critic`, har sahifa 1440 va 390 px da, har aylanada yangi baholovchi. O'tish: o'rtacha 8 va hech bir mezon 7 dan past emas, avtomatik rad qoidasi buzilmagan.

**Ikkinchi bosqich** (`solishtirish/katalog.md` bo'yicha). Baho B3 tarmog'idagi yangi xona rasmlari bilan olingan: 1-3-aylanada 27 namunadan 26 tasida, 4-aylanadan hammasida.

| Sahifa | 1 | 2 | 3 | 4 | 5 | 6 (oxirgisi) | Natija |
|---|---|---|---|---|---|---|---|
| `/katalog` | 7,9 | 8,0 | 8,1 | 8,1 | 8,2 | 8,1 | O'tdi |
| `/katalog/[tur]` (shkaf) | 8,0 | 8,0 | 8,0 | 8,1 | 8,2 | 8,2 | O'tdi |
| `/namunalar` | 7,7 | 8,1 | 8,0 | 8,0 | 8,1 | 8,1 | O'tdi, zaxirasi kam |
| `/namunalar/[slug]` (mat yashil shkaf) | 8,1 | 8,1, qoida buzilgan | 8,3 | 8,3 | 8,3 | 8,3 | O'tdi |
| `/materiallar` | 7,9 | 7,8 | 7,8, qoida buzilgan | 7,8 | 7,9 | 8,2 | O'tdi |

Birinchi bosqichning oxirgi bahosi: 8,0, 8,0, 7,6, 8,1, 7,4 (shu tartibda).

**Diqqat:** yangi rasmlar hali `feat/v2` da emas. Ular qo'shilmaguncha `/namunalar` da rasmsiz namunalar "Chizma" belgisi bilan turadi va baho pastroq bo'ladi.

6-aylanadan keyin tuzatildi, qayta baholanmagan: kartalardagi narxlar bir chiziqda, "butun taxta" izohi sodda, tanlangan kichik rasmda ramka bor, telefonda raqamli chizma korpusdan ochiladi, TV zona matni bitta ustunda.

Qolgan ma'lum kamchiliklar:
- Rasmlar (B3): MDF va shpon bir-biriga yaqin, ko'zgu materiali xira, "Ichi" rasmida osma bo'lim ko'rinmaydi, ajratilgan rasmda eshiklar korpusdan uzoq va telefon uchun alohida kadr yo'q, `tur-shkaf` rasmida deraza romida qora kvadrat.
- Chizma (B2): shisha eshik old ko'rinishda va raqamli chizmada yaxlit kulrang.
- Tutqich rasmda kulrang, 3D da qora.
- Menyuda "Katalog" va "Namunalar" hali yonma-yon (`src/lib/site-map.ts`, lead).
- Telefonda sahifalar uzun: `/namunalar` va `/materiallar` taxminan 10 ekran.

Yakuniy ko'rinish: `docs/v2/maket/katalog-*.jpg` (B3 ning yangi rasmlari bilan).

## 7. Tekshirilgan
- Har namunaning narxi, o'lchami, detal va mahkamlagich soni dvigatelga teng, filtr birikmalari: `src/features/katalog/katalog.test.ts`.
- Yorliqlar, filtr, "orqaga" tugmasi (sahifa qayta ochilgandan keyin ham), natija sonini ekran o'quvchiga aytish, solishtirish, 404, sitemap, hamma havola, 360-1440 px: `tests/e2e/katalog.spec.ts`.
- Qulaylik (axe, WCAG A/AA va tavsiyalar), yetti sahifa, ikki ekran, xato yo'q: `tests/e2e/katalog-a11y.spec.ts`.
