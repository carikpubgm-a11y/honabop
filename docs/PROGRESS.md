# Holat

Sessiya qayta boshlansa, shu fayldan davom et.

## V2 (2026-12-30 dan), branch `feat/v2`

Topshiriq: `docs/XONABOP_V2_PROMPT.md`. Har modul alohida oynada, lead hammasini `feat/v2` ga yig'adi. Topshiriqlar: `docs/v2/topshiriq/`.

| To'lqin | Modul | Holat |
|---|---|---|
| A | Audit, shartnomalar, dizayn tizimi, menyu | Tayyor. Lint, typecheck, 293 unit, 42 brauzer testi, build o'tdi. Dizayn tanqidchisi hali ko'rmagan: sahifalar C to'lqinda qayta quriladi |
| B | 1 engine, 2 explode, 3 render, 4 konstruktor | Topshirig'i yozildi |
| C | 5 bosh sahifa, 6 katalog, 7 usta kabineti, 8 xona va hisobim, 9 ustalar va matnlar | Kutmoqda |
| D | 10 tanqidchi, 11 QA, tuzatish | Kutmoqda |

Eslatma: bosh sahifada divan hali turibdi, C to'lqinda olinadi.

---

# V1 (tugagan)

Ish branch'i: `claude/project-thread-txp0h3`.

## Reja (T1)
1. 0-to'lqin: asos, dizayn tokenlari, `src/lib/contracts`, sahifalar, CI skriptlari.
2. 1-to'lqin, parallel: engine, hero (sodda shakllar), konstruktor (fixture bilan), usta kabineti va saqlash.
3. T2: `/?hero=blockout` da 9 nuqtadan skrinshot, 5-bo'lim bilan solishtirish.
4. 2-to'lqin: hero material va yorug'lik, engine'ni ulash, buyurtma yo'li boshidan oxirigacha.
5. 3-to'lqin: kamida 2 aylana mustaqil tekshirish va tuzatish.
6. T3: `docs/HISOBOT.md`, skrinshotlar, PR (birlashtirilmaydi).

## Boshlang'ich o'lchov (`reference/`)
- `node reference/test.js`: 10 000 tasodifiy buyurtma, 7 706 yasaladi, 2 294 rad etiladi, o'lcham xatosi 0, kesishma 0.
- `node reference/nest.js`: bitta buyurtma atxoti 33,8%, 5 tasi birga 15,9%, joylash xatosi 0.

## Tayyor
- 0-to'lqin: asos, shartnomalar.
- 1-to'lqin: dvigatel, bosh sahifa, konstruktor, usta kabineti, saqlash, AI adapter.
- T2: `/?hero=blockout` 9 nuqtada 5-bo'lim jadvaliga mos (`docs/screenshots/hero-blockout-*.png`).
- 2-to'lqin: material va yorug'lik, buyurtma boshidan oxirigacha yuradi.
- 1-aylana: mustaqil sinov 1 jiddiy, 8 katta va bir qancha mayda xato topdi, tuzatildi. Test: 265 unit, 40 brauzer (2 tasi telefonda ataylab o'tkazib yuborilgan).

- 2-aylana: yangi mustaqil sinov 1 katta (eshik ortidagi tortma) va 6 mayda xato topdi, tuzatildi.
- T3: `docs/HISOBOT.md`, `docs/SAVOLLAR.md`, `docs/DEPLOY.md`, skrinshotlar. Yakuniy tekshiruv: 272 unit, 42 brauzer testi, build o'tdi.

## Jarayonda
- Hech narsa. PR ochiq, birlashtirish qarori Jaloliddinniki.

## Keyingi qadam
- `docs/SAVOLLAR.md` ga javoblar, haqiqiy telefonda sinov, `docs/DEPLOY.md`.
