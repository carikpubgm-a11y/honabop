# Katalog, namunalar va materiallar: jahon namunalari bilan solishtirish

2026-12-30. Qaralgan holat: `feat/v2` + PR #14, 1440 va 390.

## Xulosa
Yangi 3D rasmlar bilan sahifalar kuchli chiqyapti. Ikki asosiy muammo: **bir xil tovar ikki joyda turadi** (Katalog va Namunalar), va **filtr odam kutgan ko'rinishda emas**.

## Tuzatishlar, muhimidan boshlab

### 1. Katalog va Namunalar bitta narsa · MUHIM · O'zimizniki
- **Ularda:** Tylko'da bitta "Shop": tur, ichida hamma tayyor variant. IKEA, Vitsœ ham bitta yo'l.
- **Bizda:** menyuda ikkalasi yonma-yon. `/katalog/shkaf` dagi 9 ta shkaf `/namunalar` da ham aynan shu. Odam "farqi nima?" deb o'ylaydi. Turlar esa uch joyda: bosh sahifa, `/katalog`, `/konstruktor`.
- **O'zgarsin:** menyuda bitta **"Katalog"**. `/namunalar` manzili qoladi ("Hammasi, 27 ta"), lekin `/katalog` ichidagi birinchi yorliq bo'ladi: Hammasi, Shkaf, Kiyim xonasi va boshqalar. Shu yorliqlar qatori `/katalog/shkaf` da allaqachon bor. Manzillar o'zgarmaydi, V2 ro'yxati buzilmaydi.

### 2. Filtr gap emas, tugmalar bo'lsin · MUHIM · O'zimizniki
- **Ularda:** Tylko turkumida ko'rinib turgan filtr tugmalari, rang doirachalari va "All filters".
- **Bizda:** "Menga har qanday mebel kerak. Joyim eni istalgan, byudjetim cheklanmagan..." chiroyli, lekin: telefonda 3 qatorni egallaydi, tagida alohida "Filtr" havolasi ham bor (bir ish ikki marta), tanlangani bir qarashda ko'rinmaydi.
- **O'zgarsin:** "Eni", "Byudjet", "Uslub", "Rang" tugmalari bir qatorda. Tanlangani to'q va ustida "×". Rang doiracha bilan. Telefonda yonga suriladigan qator va "Filtr". Hisob mantiqi o'zgarmaydi.

### 3. Rasm va chizma aralash
- **Ularda:** Tylko ro'yxatida hamma tovar bir xil burchakdan, bir xil yorug'likda. [Baymard](https://baymard.com/blog/furniture-and-home-decor-ux-research): mebel tanlovchilarning 65 foizi ro'yxatda avval rasmga qaraydi.
- **Bizda:** 27 tadan bir qismi 3D rasm, qolgani tekis chizma. Sahifaning **eng birinchi, eng katta** o'rnida chizma turibdi ("Past TV tumba").
- **O'zgarsin:** qolgan rasmlar B3 dan kutilyapti, bu to'g'ri yo'l. Unga qadar rasmi borlar oldinda tursin, katta o'ringa faqat rasmi bori chiqsin.

### 4. `/katalog` da ikki xil narx · O'zimizniki
- **Bizda:** katta yozilgani eng arzon namunaniki (3 978 872), rasmda esa 7 640 144 so'mlik shkaf. Pastda kichik chizma va ikkinchi narx bilan tushuntirilgan. To'g'ri, lekin odam ikki marta o'qiydi.
- **O'zgarsin:** kichik chizma olib tashlansin, bitta qator qolsin: "Rasmdagisi: 7 640 144 so'm". Shunda sahifa ham qisqaradi (hozir kompyuterda 6,1 ekran, 7 tur uchun ko'p).

### 5. Namuna sahifasida tartib
- **Ularda:** Tylko tovar sahifasi: rasm, narx, tanlov, keyin o'lcham va material, yetkazish, xavfsizlik.
- **Bizda:** birinchi ekran juda yaxshi (rasm, uch o'lcham, narx, muddat, tugma). Lekin undan keyin darrov 52 detal va "194 mix" ro'yxati. Mijoz kutgan o'lcham chizmasi va uch byudjet eng pastda.
- **O'zgarsin:** 1 birinchi ekran · 2 "Aniq o'lchamlar" chizmasi · 3 "Uchta byudjetda" · 4 "Nimadan yig'iladi" · 5 o'xshash namunalar. Mahkamlagich ro'yxati yopiq tursin, "602 ta mahkamlagich ro'yxati" bosilganda ochilsin.
- "Rasm" va "3D aylantirish" yoniga ikkita kichik rasm: ichi (eshiksiz) va ajratilgani. Baymard ro'yxat va tovar uchun bir nechta rasm tavsiya qiladi.
- Jadvalda "2300 × 579 × 16": boshqa joyda "2 300".

### 6. Materiallar: uch yog'och bir xil ko'rinadi
- **Ularda:** Vitsœ va Tylko rangni **bir xil buyumda** ko'rsatadi: faqat yuza o'zgaradi, shuning uchun farq bilinadi.
- **Bizda:** tepadagi ikki eshikni solishtirish shu andozada, a'lo. Lekin "Ko'rinadigan yuzalar"da rasmlar uch xil: taxta, yuzaning o'zi, butun shkaf. "Yog'och naqshli LDSP", "Yog'och naqshli MDF" va "Tabiiy shpon" deyarli bitta rasmdek.
- **O'zgarsin:** hammasida bitta kadr: eshik va ustma-ust ikki taxta (`material-*` rasmlari shunday). Kromkasi ko'ringani uchun LDSP, MDF va shpon farqi ham ko'rinadi. Ko'zgu va shisha uchun ham `material-mirror`, `material-glass-alu` bor.
- Har yuzaga shu shkafdagi narx farqi yozilsin: bu raqam solishtirishda allaqachon hisoblanadi.

### 7. "Bir xil masshtabda" qatori · O'zimizniki, lekin foydali
Baymard: o'lchamni faqat matndan tushunish qiyin. 9 shkafni bitta masshtabda yonma-yon ko'rsatish shuni yechadi. **Qoldiring.** Faqat namunalardan keyin tursin: odam avval rasm ko'rsin.

## Tegilmaydi
Turkum yorliqlari, kartadagi o'lcham va narx tartibi, "O'zingiznikini yig'ing" kartasi (Tylko'da ham ro'yxat ichida shunday karta bor), solishtirish jadvali, "qayerga mos emas" qatori: halol va kam uchraydi.
