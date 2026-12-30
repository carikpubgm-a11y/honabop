# C9. Ustalar sahifasi, matnli sahifalar, usta sayti

Prompt: 6 (`/ustalar`, `/olchash`, `/savollar`, `/aloqa`, `/maxfiylik`, `/shartlar`, `/m/[slug]`), 2, 4A (ishlash tartibi), 8 (Dizayn), 10. B to'lqin bilan parallel boshlanadi.

Egalik: `src/features/ustalar`, `src/features/pages`, `src/features/shop`, `src/app/{ustalar,olchash,savollar,aloqa,maxfiylik,shartlar,m}`, `src/lib/data/workshop*`, `src/lib/data/server/workshop*`, yangi `supabase/` migratsiyasi (eskisi o'zgarmaydi), `src/app/api/` da shu ma'lumot yo'llari, `i18n/uz/{ustalar,pages,shop}.ts`. Istisno: `site-map.ts` da faqat o'z sahifangning `ready` qiymatini `true` qilishing mumkin, sahifa tugagach.

## Yasaladi, shu tartibda
1. **`WorkshopRepository`** (`contracts/workshop.ts`) to'liq: demo rejim (localStorage) va server rejimi, hozirgi `Repository` naqshida. Usta kabineti oynasi keyin shuni ishlatadi, shuning uchun birinchi push qil va lead'ga ayt. Server rejimi haqiqiy bazada sinalmaydi: shunday deb yoz.
2. **`/ustalar`**: sotuv sahifasi. Foyda, jonli kabinet bo'lagi (haqiqiy komponent va dvigatel, rasm emas), tejash hisoblagichi, demo so'rovi shakli. Hisoblagich: buyurtmalar alohida va birga kesilgandagi listlar farqi `planCutting` dan chiqadi, foiz o'ylab topilmaydi.
3. **`/olchash`**: 3 nuqtadan o'lchash, rasmli. Chizmalar `mm-paper` ustida, haqiqiy nisbatda. A4 chop etish varag'i (o'lcham yoziladigan bo'sh joylari bilan). Qoidalar dvigateldagi bilan bir xil (eng kichigi olinadi, zazor).
4. **`/savollar`, `/aloqa`, `/maxfiylik`, `/shartlar`**: to'liq matn. Huquqiy ikkitasida "Yurist tekshirsin" belgisi. Maxfiylik matni kod haqiqatda saqlaydigan ma'lumotga mos bo'lsin: kodni o'qib yoz.
5. **`/m/[slug]`**: ustaning o'z do'koni (logo, rang, matn, namunalar, ish vaqti). **Oxirida**: namunalar B3 dan, konstruktor B4 dan keladi. Hozir bu manzil konstruktorni ochadi va QR kodlarda bor: eski havola va buyurtma yo'li uzilmasin, `MakerSite` yo'q ustada ham ishlasin.

## Diqqat
- Egasining telefoni, manzili, kompaniya nomi **hali berilmagan**. O'ylab topma: `/aloqa` da shakl ishlasin, yo'q narsa ko'rsatilmasin, `docs/SAVOLLAR.md` ga nima kerakligini yoz.
- Demo rejimda shakl hech kimga ketmaydi: buni yuborishdan oldin va keyin aniq ayt.
- Soxta fikr, mijoz soni, "500+ usta" kabi raqam yo'q.
- Fotodek rasmlar B3 dan keladi (`RenderImage`, `src/content/renders.ts`). Kelguncha joyini jonli 3D yoki haqiqiy chizma egallaydi, bo'sh ramka emas.
- 6 sahifa bir xil qolipda chiqmasin.

## Tayyorlik mezoni
- [ ] Har sahifa: maket, `design-critic` ≥ 8 va hech biri < 7 emas, 390 va 1440.
- [ ] Repozitoriy testlari: yozish, o'qish, o'chirish, buzuq saqlangan ma'lumot, boshqa ustaning ma'lumoti ko'rinmaydi.
- [ ] Hisoblagich soni `planCutting` bilan teng (test). Shakl: xato telefon, ikki marta bosish, klaviatura.
- [ ] `/olchash` A4: PDF qilib har beti ko'rilgan.
- [ ] Har havola bosilgan, eski E2E va `/m/namuna-usta` buyurtmasi ishlaydi, yangi E2E yozilgan.
