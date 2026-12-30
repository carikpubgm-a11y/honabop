# C7. Usta kabineti

Prompt: 6 ("Usta `/usta`" qatori to'liq, "Boshqaruv"), 3, 4, 4A, 10. Egalik: `src/features/maker`, `src/features/admin`, `src/app/usta`, `src/app/admin`, `i18n/uz/maker.ts`, `i18n/uz/admin.ts`.

## Yasaladi
1. **Bugungi ish stoli**: yangi buyurtma, bugungi o'lchash va yetkazish, kechikayotgan ish, kesishga tayyor. Bo'sh bo'lsa birinchi qadam ko'rsatiladi, bo'sh jadval emas.
2. **Buyurtmalar taxtasi**: holat ustunlari, surib o'tkazish. Klaviatura va telefonda tugma bilan ham. Orqaga qaytarish.
3. **Buyurtma**: 3D, detallar, mahkamlagichlar, kesish, hujjatlar. `ExplodeView` va chizmalar B2 dan. Hujjatlar: A4 to'plam (old, yon, ajratilgan, detal chizmalari, kesish listlari, mahkamlagich ro'yxati), CSV.
4. **Birga kesish va qoldiqlar ombori**: qoldiq bo'lakni saqlash, keyingi ishda ishlatishni taklif qilish.
5. **Materiallar va narxlar**, **mahkamlagich qoidalari** (`Maker.hardwareRules`; "tasdiqlanmagan" belgisi usta tasdiqlagach ketadi).
6. **Mijozlar**, **kalendar** (o'lchash, yetkazish), **hisobot** (faqat haqiqiy buyurtmalardan), **o'z sahifasi** (`MakerSite`: logo, rang, matn, namunalar), **havola va QR**.
7. **`/admin`**: ustalar, demo so'rovlari, namunalar. Haqiqiy kirish tizimisiz ochilmaydi: server rejimida faqat `site_owners`, demo rejimda faqat `NODE_ENV=development`. Aks holda 404.

Ombor, kalendar, usta sahifasi va demo so'rovlari: `getWorkshop()` (`@/lib/data/workshop`) tayyor.

## Diqqat
Usta telefonda, ustaxonada, qo'li band ishlatadi: katta tugma, katta raqam. V1 dagi hamma narsa ishlab tursin (buyurtma, narx, CSV, chop etish, o'lchashsiz kesish yopiq). `docs/v2/oldin/usta-*` bilan solishtir. Demo ma'lumot kerak bo'lsa "namuna" deb belgilanadi va usta o'zi qo'shadi, jimgina paydo bo'lmaydi.

## Tayyorlik mezoni
- [ ] `design-critic` ≥ 8, hech biri < 7 emas: kamida ish stoli, taxta, buyurtma, birga kesish, kalendar; to'la va bo'sh holatda, 390 va 1440.
- [ ] 3D, jadval, CSV va chop etishda detal va mahkamlagich soni teng (test).
- [ ] Taxta: sichqoncha, barmoq, klaviatura. Ikki oynada bir vaqtda o'zgarish yo'qolmaydi.
- [ ] Qoldiq bilan kesish: joylash xatosi 0 (tasodifiy test). Hisobot yig'indilari buyurtmalar bilan teng.
- [ ] A4 to'plam PDF qilib har beti ko'rilgan. Eski E2E o'tadi, yangilari yozilgan.
- [ ] `/admin` productionda ochilmasligi test bilan.
