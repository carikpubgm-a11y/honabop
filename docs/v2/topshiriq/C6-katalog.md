# C6. Katalog, namunalar, materiallar

Prompt: 6 (`/katalog`, `/katalog/[tur]`, `/namunalar`, `/namunalar/[slug]`, `/materiallar`), 4A, 8, 10. Egalik: `src/features/{katalog,namunalar,materiallar}`, `src/app/{katalog,namunalar,materiallar}`, `src/content/materials*`, `i18n/uz/katalog.ts`.

## Yasaladi
1. `/katalog`: 7 tur, har biri nimaga kerakligi va boshlang'ich narxi (dvigateldan, "namuna narx"). `readyKinds` da yo'q tur "tez kunda".
2. `/katalog/[tur]`: o'sha turdagi namunalar, filtr: o'lcham, byudjet, uslub, rang. Filtr manzilda saqlanadi, orqaga tugmasi ishlaydi, natija yo'q bo'lsa eng yaqini taklif qilinadi.
3. `/namunalar`, `/namunalar/[slug]`: B3 namunalari (`src/content/samples.ts`). Xonadagi render va ajratilgan render, o'lchamlar, detal va mahkamlagich soni, narx, muddat, uchta byudjetda farqi. "Shuni o'zimga moslash" → `/konstruktor/[tur]?namuna=slug`.
4. `/materiallar`: yuzalar katta, yonma-yon solishtirish, qayerga mos va mos emas (nam joy, tirnalish, tozalash), qaysi byudjetda. Faqat bizdagi 9 variant materiallari, noto'g'ri texnik da'vo yo'q: ishonchsizi yozilmaydi.
5. `sitemap.ts`, sahifa sarlavhasi va ulashish rasmi (render) shu sahifalar uchun.

## Diqqat
Bir xil kartalar qatori taqiqlangan: katalog har xil o'lchamdagi tasvirlar bilan qurilsin. Narxlar bitta joydan (dvigatel + namuna narxlar), matnga yozib qo'yilmaydi. Server komponent, rasm o'lchamlari qotirilgan (CLS 0).

## Tayyorlik mezoni
- [ ] `design-critic` ≥ 8, hech biri < 7 emas, har sahifa 390 va 1440.
- [ ] Har namuna sahifasidagi son va narx dvigatel bilan teng (test, hamma namuna uchun).
- [ ] Filtr: birikmalar testi, klaviatura, ekran o'quvchi natija sonini aytadi.
- [ ] Har havola ochiladi, yo'q slug tushunarli 404. Accessibility ≥ 95.
