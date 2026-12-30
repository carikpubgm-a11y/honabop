# Bosh sahifa: jahon namunalari bilan solishtirish

2026-12-30. Qaralgan holat: PR #13 (`26fc744`), kompyuter 1440 × 900 va telefon 390 × 844. Raqamlar shu nusxada o'lchangan.

## Xulosa

Rasm sifati, 3D sahna, jonli chizg'ich va chizma yaxshi: ularga tegilmaydi. Muammo **tartib va yo'lda**: mijoz nima sotilishini 5,6 ekrandan keyin ko'radi, hikoya ichida menyu yo'q, uning uchdan birida hech qanday so'z yo'q, va hech qayerda "buyurtma qanday bo'ladi" degan tushuntirish yo'q.

## Maket: sahifa shunday turishi kerak

[Kompyuter](maket/bosh-sahifa-kompyuter.webp) · [Telefon](maket/bosh-sahifa-telefon.webp) · [HTML](maket/bosh-sahifa.html)

O'z rasmlarimiz va sahifadagi haqiqiy raqamlardan yig'ilgan. Bu joylashuv namunasi, tayyor kod emas: hikoyadan bitta sahna ko'rsatilgan, o'lcham chiziqlari va belgi uchlari rasmga ko'z bilan qo'yilgan, saytda ular kameradan hisoblanadi. HTML rasmlarni `public/render` va `public/hero` dan oladi: PR #13 birlashgach to'liq ochiladi. Ikki joyda ro'yxatdagi ikki variantdan biri tanlangan: materiallar jonli bo'lakning ostida (8-band), namunalar uchta (hozir to'rtta). Maketdagi uzunlik 8 850 px, hikoya `360svh` bilan ~11 200 px (hozir 12 979).

## O'lchov

| | Bizda | Tylko |
|---|---|---|
| Sahifa uzunligi | 14,4 ekran (kompyuter), 16,7 (telefon) | 13,6 ekran (kompyuter) |
| Mebel turlari qayerda boshlanadi | 5,6 ekrandan keyin | Birinchi ekrandan keyin darrov |
| Skrollni ushlab turadigan qism | 4,6 ekran, telefonda ham | yo'q |
| Birinchi ekranda narx | yo'q | yo'q (tovar yonida bor) |

## Tuzatishlar, muhimidan boshlab

"O'zimizniki" belgisi: ko'rilgan saytlarning hech birida uchramadi, o'zimiz o'ylab topganmiz.

### 1. Turlar birinchi ekranda ko'rinsin · MUHIM
- **Ularda:** [Tylko](https://tylko.com/en-ot) birinchi rasmdan keyin darrov 8 ta tur nomini tugma qilib beradi. Telefonda birinchi rasm ekranning ~60 foizini oladi, shuning uchun davomi borligi ko'rinib turadi. [Pickawood](https://www.pickawood.com/eu/configurator) sahifani 8 turning rasmi bilan boshlaydi.
- **Bizda:** birinchi ekranda faqat shkaf. Oshxona yoki komod kerak odam 5 ekran skroll qiladi va "bu shkaf sayti" deb ketadi.
- **O'zgarsin:** birinchi ekranning pastiga bir qator: 7 tur nomi, har biri `/konstruktor/<tur>` ga havola. Telefonda yonga suriladigan qator. Tugma "Shkaf yig'ish" emas, **"Mebel yig'ish"** bo'lib shu turlar bo'limiga olib borsin.

### 2. Hikoya qisqarsin, so'zsiz joy qolmasin · MUHIM · O'zimizniki
- **Dalil:** [NN/g tadqiqoti](https://www.nngroup.com/articles/scrolljacking-101/): skrollni ushlab turish ishtirokchilarning ko'pini adashtirgan. Uzun bo'lsa "sayt buzilgan" deb o'ylashgan, telefonda yomonroq. Tavsiya: qisqa, foydali ma'lumot beradigan, kam matnli.
- **Bizda:** hikoya balandligi `560svh`. 0,40-0,50 va 0,70-0,91 oralig'ida (jami 31 foiz, kompyuterda ~1 280 px skroll) ekranda **bitta ham so'z yo'q**. Telefonda ekranning yuqori yarmi bo'm-bo'sh terrakota.
- **O'zgarsin:** `560svh` o'rniga kompyuterda `360svh`, telefonda `300svh`. Matn oynalari tutashsin: 2-sahna matni 0,40 gacha emas, 3-sahna chiqquncha (0,50) tursin; 3-sahna matni yig'ilish boshlanguncha emas, 0,85 gacha tursin. `REST_POINTS` va testdagi 9 nuqta shunga moslanadi, testning ma'nosi o'zgarmaydi.
- Hikoyaning o'zi qoladi: uni Jaloliddin so'ragan (V2, 4-bo'lim).

### 3. Hikoyadan chiqish yo'li · MUHIM
- **Dalil:** o'sha tadqiqotda doim ko'rinadigan menyu "qochish eshigi" bo'lgan, u yo'q saytlarda odamlar ko'proq adashgan.
- **Bizda:** tepa menyu `position: absolute`: birinchi skrolldan keyin yo'qoladi va sahifa oxirigacha qaytmaydi. 14 ekranlik sahifada asosiy tugma ham yo'qoladi.
- **O'zgarsin:** skrolldan keyin ingichka (56-64 px) yopishqoq menyu: logo, "Katalog", "Namunalar", asosiy tugma. Telefonda logo, tugma, "Menyu". Hikoya ustida shaffof, pastda qog'oz rangli. Hikoya ichida kichik "O'tkazib yuborish" havolasi turlar bo'limiga.
- `SiteHeader` lead'niki: `floating` holatiga qo'shiladi.

### 4. Turlarning hammasi rasm bilan ko'rinsin · MUHIM · O'zimizniki
- **Ularda:** Tylko, Pickawood, [Reform](https://www.reformcph.com/en), [IKEA PAX](https://www.ikea.com/addon-app/storageone/pax/web/latest/us/en/) hamma turni birdaniga rasm bilan qo'yadi. [Baymard](https://baymard.com/blog/furniture-and-home-decor-ux-research): mebel tanlovchilarning 65 foizi ro'yxatda avval rasmga qaraydi.
- **Bizda:** 7 ta so'z va bitta rasm. Qolgan 6 ta rasm faqat sichqoncha ustiga borganda chiqadi: planshetda umuman ko'rinmaydi, kompyuterda ham taxmin qilish kerak.
- **O'zgarsin:** 7 ta rasm bir vaqtda, har xil o'lchamli mozaika (shkaf va oshxona katta, qolganlari kichik), ostida nomi va "3 978 872 so'mdan" narxi `namuna narx` bilan. Narxlar `/katalog` dagi bilan bir manbadan. Mozaika bir xil kartalar qatori emas, taqiqqa kirmaydi.

### 5. "Qanday bo'ladi" bo'limi · MUHIM
- **Ularda:** Tylko 4 qadam (siz loyihalaysiz, biz yasaymiz, yig'asiz, foydalanasiz), [Vitsœ](https://www.vitsoe.com/gb/606) 3 qadam (o'lchang, ayting, birga rejalaymiz). Baymard: yetkazish, muddat va qaytarish aniq bo'lmasa, odamlar xariddan voz kechgan.
- **Bizda:** bu savollarga javob faqat eng pastdagi "Ko'p so'raladi"da.
- **O'zgarsin:** namunalardan keyin 4 qadam: **O'lchaysiz → Yig'asiz va narxni ko'rasiz → Usta tekshiradi va yasaydi → Yetkazib o'rnatadi.** Har qadamda bittadan o'z rasmimiz: o'lchash (`olchash-xona`), konstruktor, kesish listi, xonadagi tayyor mebel. Demo rejimda 3-qadam ostida "demo: buyurtma hozir ustaga bormaydi" tursin. Kafolat va qaytarish haqida Jaloliddin aytmaguncha hech narsa va'da qilinmaydi.

### 6. O'lcham mebelning ustida ko'rinsin
- **Dalil:** [Baymard](https://baymard.com/blog/dimensions-measurements-product-size-image): o'lcham faqat matnda bo'lsa, deyarli hamma uni mebelning qaysi joyi ekanini topishga qiynalgan. Rasm ustidagi o'lcham chizig'i ishonch beradi.
- **Bizda:** sarlavha "O'lchamingizga mos mebel", lekin rasmda bitta ham o'lcham yo'q.
- **O'zgarsin:** birinchi rasmda shkaf ustida bitta ingichka o'lcham chizig'i: `2 200 mm`, yonida `2 300 mm`. Joyi `story/camera.ts` dan hisoblanadi, son dvigateldan. Jonli bo'lakda ham eni chizg'ichdan tashqari shkaf ustida yozilsin.

### 7. Tartib: avval mijoz, keyin usta
- **Bizda:** mijoz uchun sahifada 4-o'rinda "Usta uchun chizma tayyor" jadvali turadi, namunalar undan ikki bo'lim pastda. Ajratilgan shkaf ikki marta ketma-ket chiqadi (hikoya, keyin chizma). Kesish listi yana alohida bo'limda.
- **O'zgarsin:** 1 birinchi ekran · 2 hikoya · 3 turlar · 4 jonli bo'lak · 5 namunalar · 6 materiallar · 7 qanday bo'ladi · 8 **ustalar uchun: chizma, jadval va kesish listi bitta to'q bo'limda** · 9 savollar · 10 yakun. Vitsœ ham shunday: avval xonadagi rasm, chizma undan keyin.

### 8. Materiallar: hammasi bir xil enda va bosilganda natija
- **Ularda:** Tylko va Vitsœ rang doirachasini bosganda **o'sha rasmning o'zi** o'zgaradi, boshqa sahifaga ketmaydi.
- **Bizda:** 6 ustun, ikkinchisi ikki baravar keng, matnlar notekis tekislangan. "Shu yuzada ko'rish" boshqa sahifaga olib ketadi.
- **O'zgarsin:** ustunlar teng; bosilganda jonli bo'lakdagi shkaf shu yuzaga o'tsin yoki materiallar shu bo'lakning ostiga qo'shilsin. Vaqt yetmasa, kamida enini tenglang.

### 9. Bitta ish, bitta nom
- **Bizda** konstruktorga olib boradigan tugmaning 5 xil nomi bor: "Shkaf yig'ish", "O'zimnikini boshlash", "O'z o'lchamimni kiritish", "Shu yuzada ko'rish", "O'zimga moslash".
- **O'zgarsin:** ikkita: noldan boshlasa **"Mebel yig'ish"**, tayyor narsadan boshlasa **"O'zimga moslash"**.

### 10. Hikoyadagi belgilar chizma qoidasiga mos bo'lsin
- **Qoida:** [ISO 6433:2012](https://cdn.standards.iteh.ai/samples/51527/d4eaa720fb0448bea2952817ce24d508/ISO-6433-2012.pdf) 4.4, 4.5: raqam detaldan tashqarida, chiziq qisqa, chiziqlar kesishmaydi, raqamlar bir qator yoki ustunda.
- **Bizda:** telefonda "Eshik" chizig'i eshiklar ustidan uzun o'tadi, "Tortma oldi" chizig'i ham eshikni kesadi.
- **O'zgarsin:** nuqta chiziq eng qisqa bo'ladigan detalga tushsin (eshikda eng yaqin eshik, tortmada pastki tortma). PR #16 joylashuvi bilan belgilar qayta hisoblanadi.

### 11. Mayda
- "52 ta detal" mijozga foyda aytmaydi. Taklif: "52 ta detal, hammasi hisoblangan. Siz faqat o'lcham kiritasiz".
- Ekran chetidagi xira vintlar hech narsaga tegishli emasdek ko'rinadi. Bittasi qolsa yetadi. Kayfiyat namunasida ular bor, shuning uchun butunlay olib tashlash shart emas.

## Tegilmaydi
Xonadagi birinchi rasm, terrakota sahna yorug'ligi, eni chizg'ichi, "namuna narx", "demo rejim" va "3D tasvir" belgilari, harakatsiz rejimdagi 4 rasm.

## Ko'rilgan namunalar
Hammasi to'liq skrinshot bilan ochib ko'rildi: Tylko bosh sahifa (kompyuter, telefon), Pickawood konfigurator sahifasi, IKEA PAX, Vitsœ 606, Reform, Framework Laptop 13. Matn sifatida o'qildi: NN/g va Baymard maqolalari, ISO 6433 ning ochiq qismi.
