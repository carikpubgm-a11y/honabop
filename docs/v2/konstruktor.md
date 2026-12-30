# Konstruktor (B4)

`/konstruktor/[tur]`: xonada turgan mebelni qo'l bilan o'zgartirish.

## 1. Kim va nimaga erishadi

- **Mijoz**, ko'pincha telefonda, uyda. Shkafini o'z xonasidagidek ko'radi, ichini o'ziga moslaydi, narxini biladi va buyurtma beradi.
- **Usta** mijoz yonida: gaplashib turib quradi, havolasini yuboradi.

Muvaffaqiyat: birinchi 10 soniyada bitta devorcha yoki tokchani sudrab ko'rdi va narx o'zgarganini ko'rdi.

## 2. Hozirgi `/demo` nega oddiy (`docs/v2/oldin/demo-*`)

1. **Shkaf bo'shliqda turibdi.** Tekis pushti fon, xona ham, yorug'lik ham yo'q. Katta ekranning pastki yarmi bo'm-bo'sh.
2. **Avval anketa, keyin mebel.** Birinchi ekranda 8 ta bo'sh maydon. Shkafning o'ziga tegib bo'lmaydi, faqat raqam yoziladi.
3. **Hamma narsa teng ovozda.** Beshta bosqich, sarlavha, eslatma, kartalar bir xil kattalikda. O'lcham ham, narx ham ko'zga tashlanmaydi.

## 3. Uch yechim

| | Kuchli | Zaif |
|---|---|---|
| **A. Bosqichma-bosqich usta (wizard)**, 3D kattaroq | Adashmaydi, eski kod ko'p qoladi | Baribir anketa. "Ichini o'zgartirsam narx nima bo'ladi?" degan savolga orqaga-oldinga yurish kerak |
| **B. Professional CAD**: daraxt, xossalar paneli, asboblar | Usta uchun kuchli | Mijoz birinchi ekranda qo'rqadi, telefonga sig'maydi |
| **C. Bitta sahna, bitta almashtirgich.** Xona katta. "Tayyor, Ichi, O'lchamlar, Detallar" bir vaqtda ham ko'rinishni, ham o'ng paneldagi asbobni almashtiradi. O'lcham va narx doim ko'rinadi | Narsaning o'ziga tegiladi. Bir vaqtda faqat bitta asbob ochiq | Sudrash qulay va aniq bo'lishi shart |

## 4. Tanlov: C

Mebel sotib oladigan odam menyu emas, mebelni ko'radi. O'lchash esa oxirida, buyurtmadan oldin so'raladi: shu paytgacha odam nimani olishini biladi.

**Bitta qoida:** sudrash, klaviatura, yozilgan raqam va yordamchi bitta funksiyadan o'tadi (`logic/edit.ts`, `place`). U dvigateldan so'raydi. Sig'masa, eng yaqin yasaladigan joyda to'xtaydi va dvigatelning sababini ko'rsatadi.

**Nima buzilishi mumkin:**
- Telefonda sudrash sahifani suradi. Yechim: tutqichlarda `touch-action: none`, sahna sahifadan tashqarida turadi.
- 3D og'ir. Yechim: harakat paytida bitta kadr, to'xtaganda soya va yorug'lik sekin yig'iladi. Sekin qurilmada kamroq kadr.
- WebGL yo'q. Yechim: xuddi shu detallardan tekis chizma, tutqichlar unda ham ishlaydi.
- Bo'lim qo'shilsa, qo'lda qo'yilgan o'lchamlar yo'qoladi. Yechim: tanlangan bo'lim ikkiga bo'linadi, qolganiga tegilmaydi.

## 5. Nima ishlaydi

- Yetti turning hammasi: `/konstruktor/shkaf`, `komod`, `oshxona`, `tv-zona` va boshqalar. `?namuna=<slug>` namunani, `?d=` ulashilgan dizaynni, `?usta=<slug>` tanlangan ustani ochadi.
- Ko'rinishlar: Tayyor (material, narx, muddat), Ichi (sudrash, klaviatura, raqam), O'lchamlar (chiziqlar va surgichlar).
- Yordamchi: qoidalar bilan, kalitsiz ham ishlaydi. `ANTHROPIC_API_KEY` bo'lsa `/api/ai` Claude'dan so'raydi. Claude faqat taklif beradi, o'lcham va narx dvigateldan chiqadi. Cheklov: 10 daqiqada bitta manzildan 20 ta, hammasi bo'lib 300 ta so'rov. Hisob server xotirasida, bir nechta serverda umumiy emas.
- Brauzer xotirasi: tugallanmagan ish `xonabop.konstruktor.v1.<tur>`, saqlangan variantlar `xonabop.projects.v2` (ko'pi bilan 12 ta).
- WebGL bo'lmasa: shu detallardan tekis chizma, tutqichlar unda ham ishlaydi.

## 6. Dizayn bahosi (`design-critic`)

| Aylana | Nima ko'rildi | O'rtacha | Eng pasti | Natija |
|---|---|---|---|---|
| 1 | maket | 7,1 | | o'tmadi |
| 2 | maket | 7,6 | | o'tmadi |
| 3 | ishlayotgan sahifa | 7,4 | 7 | o'tmadi: oshxonani devor to'sgan, matn kesilgan |
| 4 | tuzatilgandan keyin | 7,7 | 7 | o'tmadi: telefonda tiqilish, narx farqi tushuntirilmagan |
| 5 | tuzatilgandan keyin | 8,0 | 8 | o'tdi, zaxirasiz |

5-aylanadan keyin yana: kichik chizmalarda chiziqlar tekislandi, oshxona sokolidagi tirqish yopildi, uzun material nomi qisqardi. Bu qismi qayta baholanmagan. Baho faqat suratlar bo'yicha: tanqidchi sahifani bosib ko'rmagan, buni brauzer testlari tekshiradi.

## 7. Qolgani

- **"Detallar" ko'rinishi** yo'q: ajratish ekrani (B2) tayyor bo'lgach ulanadi. Keyin sahifa qayta baholanadi, chunki telefonda to'rtta yorliq bo'ladi.
- **Claude bilan jonli sinov** bo'lmagan (kalit yo'q), faqat soxta javoblar bilan sinalgan.
- Haqiqiy telefonda sinalmagan, faqat brauzerning telefon rejimida.
- "Ichi" da komod tortmalari yopiq turadi. Ochilsa, old tomondan o'lcham chiziqlari tortmaga to'g'ri kelmay qoladi.
- Yog'ochsimon taxta kichik mebelda ikki rangdan arzon chiqishi mumkin (butun list hisobi). Sababi sahifada yozilgan, savol `SAVOLLAR.md` da (24).
