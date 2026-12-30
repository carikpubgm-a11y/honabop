# Chizma va ajratilgan ko'rinish: jahon qoidalari bilan solishtirish

2026-12-30. Qaralgan holat: `feat/v2`, 1 800 × 2 300 × 600 shkaf buyurtmasi, 18 varaqli PDF to'liq ochib ko'rildi.

**Namuna varaq: [maket/chizma-varaq.webp](maket/chizma-varaq.webp)** ([SVG](maket/chizma-varaq.svg)). Shu buyurtmaning o'zi, joylashuv va raqamlar `buildWardrobe` natijasidan chizilgan.

## Xulosa
Hisob darajasi yuqori: har teshik o'rni, kromka, naqsh yo'nalishi, masshtab, kesish listi bor. Yetishmayotgani: **bir qarashda butun mebelni tushuntiradigan umumiy varaq** va hujjatning "pasporti".

## Qoidalar qayerdan
- [Woodwork Institute, "Deciphering Shop Drawings"](https://woodworkinstitute.com/wp-content/uploads/2019/05/WI_Spring05_deciphering.pdf): eng muhimi tushunarlilik. Har buyumga tepadan ko'rinish, old ko'rinish, kesim. Kesim joyi old ko'rinishda belgilanadi. Yon devorlar, rozetka va devorga mahkamlash joyi ko'rsatiladi.
- [ISO 7200:2004](https://www.iso.org/standard/35446.html): burchak jadvali. Majburiy maydonlar: egasi, hujjat raqami, chiqarilgan sana, varaq raqami, nomi, tasdiqlagan, tuzgan, hujjat turi.
- ISO 6433:2012: detal raqamlari. ISO 129-1:2018: o'lchamlar.

## Chizma: tuzatishlar, muhimidan boshlab

### 1. Bitta umumiy varaq · MUHIM
- **Qoidada:** old ko'rinish, kesim va tepadan ko'rinish birga, bir-biriga tekislangan.
- **Bizda:** 2-varaqda faqat ichi, 3-varaqda faqat yon kesim, ikkalasining yarmidan ko'pi bo'sh. **Eshikli old ko'rinish o'lchamlari yo'q** (birinchi varaqda faqat rasm). **Tepadan ko'rinish yo'q**: eshik ochilganda qancha joy kerakligi bilinmaydi.
- **O'zgarsin:** 2 va 3-varaq o'rniga bitta yotiq A4: old ko'rinish (eshiklar bilan), ichi, A–A kesim, tepadan ko'rinish. Kesim joyi "Ichi"da A–A belgisi bilan.

### 2. Burchak jadvali · MUHIM
- **Bizda:** tepada "X-1001, Ajratilgan ko'rinish, 4 / 18". Sana, kim tuzgani, kim tasdiqlagani va o'zgarish raqami yo'q. Usta eski varaq bo'yicha kesib qo'yishi mumkin.
- **O'zgarsin:** har varaqda ISO 7200 maydonlari. Umumiy varaqda to'liq jadval, qolganlarida bitta qator: raqam, nom, sana, o'zgarish, varaq. O'lcham buyurtmadan keyin o'zgarsa, o'zgarish raqami oshadi.
- "Tasdiqladi" bo'sh turadi, usta qo'l qo'yadi. Tasdiqlanmagan mahkamlagich qoidasi yozuvi qoladi.

### 3. Eshik ochilish belgisi
- **Qoidada:** old ko'rinishda har eshikda punktir burchak. Diqqat: ba'zi mamlakatlarda uchi petlya tomonda, ba'zilarida tutqich tomonda ([muhokama](https://community.graphisoft.com/t5/Documentation/Cabinet-Opening-Lines-Wrong-Direction/td-p/393254)).
- **O'zgarsin:** uchi petlya tomonda va izohda **shunday deb yozilsin**. Yo'nalish `hinge` maydonidan.

### 4. Joy bilan bog'liq narsalar
- **O'zgarsin:** umumiy varaqqa devor chizig'i, tsokol balandligi (80), eshiklar orasidagi tirqish (3), devorga mahkamlash balandligi (2 269), mijoz o'lchagan eng kichik en va bo'y, "Kesishdan oldin joyida tekshiriladi" yozuvi. Bularning hammasi dvigatel va buyurtmada bor.

### 5. O'lcham yozilishi
- **ISO 129-1:** son chiziq ustida, chiziqni kesmaydi; tik sonlar o'ngdan o'qiladi; har o'lcham bir marta.
- **Bizda:** ichki o'lchamlarda son chiziqni bo'lib turadi, 2 300 ikki varaqda takrorlanadi. Umumiy varaqda ikkalasi ham o'z-o'zidan yechiladi.

### 6. Varaqlar soni
- **Bizda:** 11-varaqda bitta tokcha, sahifaning 70 foizi bo'sh.
- **O'zgarsin:** detal chizmalari zichroq joylashsin: teshiksiz detallar bitta jadvalga (raqam, o'lcham, kromka tomonlari, naqsh). Usta kam qog'oz ko'taradi.

## Ajratilgan ko'rinish

### 7. Detal raqamlari · ISO 6433
- **Qoidada:** raqam detaldan tashqarida, qisqa chiziq bilan; chiziqlar kesishmaydi; raqamlar iloji boricha bir qator yoki ustunda.
- **Bizda:** chiziqlar kesishmaydi, bu testda ham bor. Lekin 1, 5, 6, 16-raqamlar detal ustida, qolganlari tashqarida, tartib ko'rinmaydi. V2 ikkalasiga ruxsat beradi.
- **O'zgarsin (chop etiladigan varaqda):** raqamlar rasm atrofida to'rt chiziqda tekislansin: chapda, tepada, o'ngda, pastda. Ekrandagi 3D da hozirgi holat qolaversin: u aylanadi.

### 8. Mahkamlagich harflari alohida rasmda
- **Bizda:** 4-varaqda 16 detal raqami va hamma mahkamlagich harfi bitta rasmda.
- **O'zgarsin:** 4-varaq: faqat detal raqamlari. Harflar yig'ish qadamlarida, o'z joyida. [IKEA](https://www.ikea.com/) yo'riqnomalari kabi har qadamda faqat shu qadamning mahkamlagichi (bu band umumiy bilimga tayanadi, varaq ochib ko'rilmadi).

### 9. Joylashuv qotirilgan
`src/lib/explode/{parts,assembly}.ts` ga tegilmaydi: bosh sahifa kadrlari shundan olingan. Yuqoridagi bandlar faqat raqam va varaqqa tegishli.

## Tegilmaydi
Har varaqdagi masshtab, teshik belgilari izohi, naqsh strelkasi, qalin chiziq bilan kromka, kesish listida raqamning detal bilan bir xilligi, terrakota sahna, yarim millimetrli teshik o'rinlari (ular to'g'ri).
