# Xonabop

Buyurtma mebel platformasi. Hozirgi topshiriq: `docs/XONABOP_V2_PROMPT.md`. Eski `docs/XONABOP_PROMPT.md` bilan zid kelsa, V2 ustun. Modul ustida ishlasang, avval `docs/v2/topshiriq/UMUMIY.md` va o'z topshirig'ingni o'qi.

## Doimiy qoidalar
- Foydalanuvchi bilan o'zbekcha (lotin). Kod va commit inglizcha.
- Birlik: butun mm. Pul: butun so'm. O'lcham va narxni AI emas, `src/lib/engine` hisoblaydi.
- Faqat o'z papkangni tahrirla (egalik: `docs/v2/topshiriq/UMUMIY.md`). `package.json` va `src/lib/contracts` faqat lead'niki.
- `reference/` faqat o'qish uchun, build va lint'ga kirmaydi.
- Soxta ma'lumot yo'q: "namuna narx" va "demo rejim" belgilari olib tashlanmaydi.
- Kalitlar faqat `.env.local`da.
- "Tayyor" = test o'tdi + brauzerda ko'rildi + `design-critic` o'tkazdi (V2, 10-bo'lim).
- Dizayn: `docs/v2/dizayn-tizimi.md`. Sahifalar ro'yxati: `src/lib/site-map.ts`.

## Tungi rejim
Tasdiq kutilmaydi, savollar `docs/SAVOLLAR.md`ga yoziladi. Holat `docs/PROGRESS.md`da: sessiya qayta boshlansa, avval shuni o'qi. Har tugagan bo'lak: test, commit, ish branch'iga push. V2 `feat/v2`da yig'iladi, `main`ga birlashtirilmaydi.

## Buyruqlar (0-to'lqinda yaratiladi)
`npm run dev` · `lint` · `typecheck` · `test` · `test:e2e` · `build`
