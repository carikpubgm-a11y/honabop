# Xonabop

Buyurtma mebel platformasi. To'liq topshiriq: `docs/XONABOP_PROMPT.md`. Ish boshlashdan oldin o'z bo'limingni o'qi.

## Doimiy qoidalar
- Foydalanuvchi bilan o'zbekcha (lotin). Kod va commit inglizcha.
- Birlik: butun mm. Pul: butun so'm. O'lcham va narxni AI emas, `src/lib/engine` hisoblaydi.
- Faqat o'z papkangni tahrirla (egalik jadvali: prompt, 2-bo'lim). `package.json` va `src/lib/contracts` faqat lead'niki.
- `reference/` faqat o'qish uchun, build va lint'ga kirmaydi.
- Soxta ma'lumot yo'q: "namuna narx" va "demo rejim" belgilari olib tashlanmaydi.
- Kalitlar faqat `.env.local`da.
- "Tayyor" = test o'tdi + brauzerda ko'rildi.

## Tungi rejim
Tasdiq kutilmaydi, savollar `docs/SAVOLLAR.md`ga yoziladi. Holat `docs/PROGRESS.md`da: sessiya qayta boshlansa, avval shuni o'qi. Har tugagan bo'lak: test, commit, ish branch'iga push. `main`ga birlashtirilmaydi.

## Buyruqlar (0-to'lqinda yaratiladi)
`npm run dev` · `lint` · `typecheck` · `test` · `test:e2e` · `build`
