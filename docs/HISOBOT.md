# Xonabop MVP: ertalabki hisobot

Sayt demo rejimda boshidan oxirigacha ishlaydi: mijoz o'lcham kiritadi, 3D ko'radi, byudjet tanlaydi, buyurtma beradi, usta detallar va kesish sxemasini oladi. Hali internetga chiqarilmagan. `main` o'zgarmagan.

## Qanday ochiladi

Node.js 22 yoki yangirog'i kerak.

```
git clone -b claude/project-thread-txp0h3 https://github.com/carikpubgm-a11y/honabop.git xonabop
cd xonabop
npm ci
npm run build
npm start
```

| Manzil (`http://localhost:3000`) | Nima |
|---|---|
| `/` | Bosh sahifa, skrollga bog'langan 3D |
| `/?hero=blockout` | O'sha hikoyaning sodda shakldagi holati |
| `/demo` | Mijoz konstruktori |
| `/usta` | Usta kabineti: buyurtmalar |
| `/usta/kesish`, `/usta/narxlar`, `/usta/havola` | Birga kesish, narxlar, havola va QR kod |

Avval `/demo` da buyurtma bering, keyin o'sha brauzerda `/usta` ni oching.

## 9-bo'lim mezonlari

| Mezon | Holat | Dalil |
|---|---|---|
| lint, typecheck, test, build | **O'tdi** | Hammasi xatosiz, 272 test |
| Buyurtma yo'li boshidan oxirigacha | **O'tdi** | `npm run test:e2e`: 42 o'tdi, 2 tasi telefonda ataylab o'tkazib yuborilgan (kompyuterda bajariladi) |
| Hero oldinga va orqaga bir xil | **O'tdi** | 3 nuqtada skrinshotlar aynan bir xil |
| 360, 390, 768, 1440 px | **O'tdi** | Yon skroll yo'q, sahna matnlari ustma-ust tushmaydi |
| Reduced motion va WebGL'siz 4 rasm | **O'tdi** | Brauzer testi |
| Telefon Lighthouse | **O'tdi, izoh bilan** | `/`: 99 / 100, LCP 0,9 s, CLS 0. `/demo`: 86 / 100, LCP 0,8 s, CLS 0. `/usta`: 94 / 100, lekin LCP 3,0 s |
| 3D boshlang'ich JS'da yo'q, GLB hajmi | **O'tdi** | Boshlang'ich fayllarda three yo'q. GLB hali yo'q, divan koddan yasalgan |
| Konsolda xato, repoda kalit yo'q | **O'tdi** | Har sahifa testda tekshiriladi, git tarixi qidirildi. three.js'dan bitta ogohlantirish bor, xato emas |
| "Namuna narx" va "demo rejim" | **O'tdi** | Har sahifa testda tekshiriladi |

**Lighthouse izohi.** Bosh sahifadagi 99 ga 3D yuklanishi kirmaydi, chunki u birinchi harakatda yoki 2,5 soniyadan keyin boshlanadi. 3D darhol yuklansa, natija 78 bo'lgan. Bu o'lchov videokartasiz serverda olingan, haqiqiy telefonda boshqacha bo'ladi.

**Dvigatel:** 10 000 tasodifiy buyurtmada kesishma va o'lcham xatosi yo'q. 5 ta shkaf birga kesilganda atxot 14,8% (naqsh saqlansa 17,5%), prototipda 15,9% edi.

## Tekshirilmadi

- Haqiqiy telefon, Safari va Firefox. Hammasi emulyatorda, Chromium'da ko'rildi. 3D silliqligini, telefonni burishni va QR kodni qo'lda tekshirish kerak.
- Haqiqiy Supabase va Vercel. Baza qoidalari sinov bazasida, qolgani o'xshatma serverda tekshirilgan.
- Begona odam 3 daqiqada buyurtma bera olishi. Buni faqat odam bilan sinash mumkin.
- Ekran o'quvchi dastur, haqiqiy printer va Excel.

## Soddalashtirilgan joylar

- Demo rejimda buyurtma faqat shu brauzerda turadi, havola boshqa telefonda ishlamaydi.
- Yangi buyurtma haqida ustaga xabar bormaydi.
- Mijoz rasmi ustaga ko'rinadi, lekin tahlil qilinmaydi. Matnni oddiy qoidalar o'qiydi, AI ulanmagan.
- Rang alohida tanlanmaydi, 9 ta tayyor variant bor.
- vizcom, Webflow va Codrops sahifalari bu yerdan ochilmadi, topshiriqdagi jadvalga tayandim.

## Skrinshotlar

`docs/screenshots/`: `hero-*` (4 sahna va 9 nuqtadagi sodda holat), `konstruktor-1..5`, `buyurtma-holati`, `usta-*`. Har biri telefon va kompyuterda.

## Sizdan kerak

1. `docs/SAVOLLAR.md` dagi savollarga javob, avvalo 1-3.
2. Pull request'ni ko'rib, `main`ga birlashtirish qarori.
3. Internetga chiqarish: `docs/DEPLOY.md`. Vercel'ning bepul tarifi tijoriy ishga ruxsat bermaydi, haqiqiy buyurtma uchun pullik tarif kerak.

## Ustaga ko'rsatishdan oldin eng muhim 3 narsa

1. **Haqiqiy narxlar.** Taxminiy narx bilan usta ishonmaydi.
2. **Bitta shkafni usta bilan tekshirish:** detallar, tortma, petlya va kromka uning ish usuliga mosmi.
3. **Haqiqiy telefonda sinash va internetga qo'yish,** shunda usta o'z telefonida ochadi.
