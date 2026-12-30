# Hamma modul uchun umumiy topshiriq

Sen Xonabop V2 ning bitta modulini alohida oynada qilasan. Boshqa oynalar parallel ishlaydi. Suhbatni ko'rmaysan: kerakli hamma narsa shu yerda va o'z topshiriq faylingda.

## Avval o'qi (shu tartibda)
1. `CLAUDE.md`, shu fayl, o'z topshirig'ing.
2. `docs/XONABOP_V2_PROMPT.md`: 1, 2, 4A, 8, 10, 11-bo'limlar va topshirig'ingda aytilganlari.
3. `docs/v2/dizayn-tizimi.md`, `docs/v2/audit.md`.
4. `docs/v2/namuna/` dagi 3 rasmni **ochib ko'r**. `1-kayfiyat.png` birovning mahsuloti: faqat yorug'lik namunasi, saytga qo'yilmaydi, shakli ko'chirilmaydi.
5. `src/lib/contracts/`. Izohlar shartnomaning bir qismi.

## Branch
- `git fetch origin feat/v2`, o'z branch'ingni `origin/feat/v2` dan och. Branch nomi: oynangga berilgani, bo'lmasa `v2/<modul>`.
- Har bo'lakdan keyin commit va push. Tez-tez `git merge origin/feat/v2` qil.
- Draft PR och, bazasi **`feat/v2`** (`main` emas). O'zing birlashtirma: lead qiladi.
- Force push yo'q, repo sozlamasi o'zgarmaydi. Repo **ochiq**: shaxsiy ma'lumot, kalit yozma.

## Egalik: faqat o'z papkang

| Kim | Papkalar |
|---|---|
| lead | `package.json`, `src/lib/contracts`, `src/lib/site-map.ts`, `src/lib/share.ts`, `src/components`, `src/app/layout.tsx`, `globals.css`, `viewer3d/{boards,pieces}.ts`, `docs/PROGRESS.md`, `docs/HISOBOT_V2.md`, `CLAUDE.md` |
| B1 engine | `src/lib/engine`, `src/lib/i18n/uz/engine.ts` |
| B2 explode | `src/lib/explode`, `src/lib/drawing`, `src/features/explode`, `src/features/viewer3d/hardware*`, `src/lib/i18n/uz/explode.ts` |
| B3 render | `scripts/render`, `src/lib/scene`, `src/features/viewer3d/surfaces*`, `public/render`, `public/textures`, `src/content/renders.json`, `src/content/samples*`, `docs/LITSENZIYALAR.md` |
| B4 konstruktor | `src/features/konstruktor`, `src/app/konstruktor`, `src/features/viewer3d/room*`, `src/lib/ai`, `src/app/api/ai*`, `src/lib/i18n/uz/konstruktor.ts` |
| C9 ustalar va matnlar | `src/features/{ustalar,pages,shop}`, `src/app/{ustalar,olchash,savollar,aloqa,maxfiylik,shartlar,m}`, `src/lib/data/workshop*`, `src/lib/data/server/workshop*`, yangi migratsiya, `i18n/uz/{ustalar,pages,shop}.ts` |
| C5 bosh sahifa | `src/features/hero`, `src/features/home`, `src/app/page.tsx`, `i18n/uz/hero.ts`, `tests/e2e/hero.spec.ts` |
| C6 katalog | `src/features/{katalog,namunalar,materiallar}`, `src/app/{katalog,namunalar,materiallar}`, `src/app/sitemap.ts`, `src/content/materials*`, `i18n/uz/katalog.ts` |
| C7 usta kabineti | `src/features/{maker,admin}`, `src/app/{usta,admin}`, `i18n/uz/{maker,admin}.ts` |
| C8 xona, hisobim | `src/features/{xona,hisobim}`, `src/app/{xona,hisobim}`, `src/lib/projects*`, `i18n/uz/xona.ts` |

Sahifang tugagach `site-map.ts` da faqat o'z sahifangning `ready` qiymatini `true` qil.

Har modul yana `docs/v2/<modul>.md` va `docs/v2/maket/<modul>-*` ga yozadi. Yangi `i18n/uz/*.ts` faylni `src/lib/i18n/uz/index.ts` ga bitta qator bilan ulash mumkin. Boshqa birovning fayliga, shartnomaga yoki yangi kutubxonaga ehtiyoj bo'lsa: lead oynasiga yoz, javobni kutmasdan vaqtincha o'z papkangda yech.

## Tartib
1. `docs/v2/<modul>.md`: foydalanuvchi, nega oddiy (3 sabab), 3 xil yechim, tanlov va xavfi, tayyorlik mezoni.
2. Ekrani bor modul: to'liq rasmli maket, 390 va 1440 px, `docs/v2/maket/` (HTML'dan skrinshot ham bo'ladi). `design-critic` subagenti (`.claude/agents/design-critic.md`) ko'radi. O'tmaguncha kod yo'q.
3. Kod, test. Keyin skrinshot maket yoniga: farqlar ro'yxati va tuzatish.
4. `design-critic` yana ko'radi: o'rtacha ≥ 8, hech biri < 7 emas. 2-4 aylana. Baholarni `docs/v2/<modul>.md` ga yoz, past bo'lsa ham halol.

## Qat'iy qoidalar
- Eski testlar o'chirilmaydi, yumshatilmaydi. Eski buyurtma va qoralama ochilishi kerak (`contracts/v1.test.ts`).
- Mebel haqidagi har chiziq, son va rasm dvigatel qaytargan detaldan. Taxminiy o'lcham yo'q.
- "Namuna narx", "demo rejim", "3D tasvir", "tasdiqlanmagan" belgilari joyida qoladi.
- Matn: sodda o'zbekcha, lotin, `oʻ gʻ` uchun U+02BB, tutuq uchun U+02BC. Hammasi `src/lib/i18n` orqali.
- Klaviatura, 360-1440 px, reduced motion, WebGL'siz holat ishlaydi.
- Pullik amal, hisob ochish, deploy yo'q. Tashqi sayt ochilmasa kutma.
- Bir muammoga 3 xil urinish, keyin sodda yechim va yozuv.
- Tekshirmagan narsangni "tayyor" dema.

## Tekshiruv
`npm ci`, keyin `npm run lint`, `typecheck`, `npx vitest run <papka>`; oxirida to'liq `test`, `build`, `test:e2e -- --trace off`. Skrinshot: `npx tsx scripts/shots.ts http://localhost:3200 <papka> [--order] /yo'l[@ulush]`. Portni bo'shatish: `fuser -k 3200/tcp`.

## Tugatganda
Lead oynasiga xabar: branch, PR, nima tayyor, tekshiruv natijasi, dizayn bahosi, nima qoldi. Oraliqda ham boshqalar kutayotgan bo'lak tayyor bo'lsa, darrov ayt.
