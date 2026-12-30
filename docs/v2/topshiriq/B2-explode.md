# B2. Detallarga ajratish va chizmalar

Prompt: **4 va 4A to'liq**. Bu V2 ning yuragi. Egalik: `src/lib/explode`, `src/lib/drawing`, `src/features/explode`, `src/features/viewer3d/hardware*`, `i18n/uz/explode.ts`.

## Yasaladi
1. `src/lib/explode/index.ts`: `explode: Explode` (`contracts/explode.ts`). Detal yig'ish o'qi bo'ylab chiqadi, 100% da hech biri boshqasini to'smaydi. `steps`: yig'ish tartibi.
2. `src/lib/drawing/index.ts`: `drawings: Drawings` (`contracts/drawing.ts`): old ko'rinish, yon kesim, ajratilgan chizma, detal chizmasi (teshik, kromka tomoni), kesish listi. Toza funksiya, SVG matn.
3. `src/features/viewer3d/hardware*`: vint, shkant, petlya, rels, tutqich, oyoq shakllari, `InstancedMesh`.
4. `src/features/explode/index.tsx`: boshqa modullar shu ikkitasini ishlatadi, imzosi o'zgarmasin:
   - `<ExplodeStage build selection t selected onSelect labels? className? />`: faqat 3D sahna. `t` 0..1, `selected` detal raqami yoki `null`.
   - `<ExplodeView build selection plans? orderRef? />`: to'liq ekran: sahna, surgich, detal kartasi, ro'yxat, mahkamlagichlar, yig'ish tartibi, chop etish.
5. Vaqtincha ko'rish sahifasi: `src/app/demo/detallar` (`robots: noindex`), lead keyin joyiga ulaydi.

## Ko'rinish
`ember-stage` fon, kuchli yon yorug'lik, soya, yaqindagi vintlar biroz xira (telefonda arzon usul). `3-ekran-namunasi.png` joylashuvi, sifati undan ancha yuqori. Panel shakli `viewer3d/boards.ts`, rangi `createSurfaces` (B3 ichini teksturaga almashtiradi). Karta: raqam, nom, **kesish o'lchami, tayyor o'lcham, qalinlik, soni, material, kromka, qaysi listda**. Ro'yxat bosilsa 3D'da yonadi va aksincha.

## Bog'liqlik
`hardwareItems` ni B1 to'ldiradi, hozir bo'sh. Kutma: panellardan boshla, B1 qo'shilgach `feat/v2` ni birlashtir. Yangi turlar ham xuddi shu kod bilan ishlashi kerak: shkafga bog'lab qo'yma.

## Tayyorlik mezoni
- [ ] Test, tasodifiy buyurtmalarda: har detal va har mahkamlagich `moves` da bor va aynan bitta qadamda; `t=0` da yig'ilgan holat; orqaga aynan teskari; 100% da detallar kesishmaydi.
- [ ] 3D'dagi har tur soni = ro'yxat soni = chizma soni = CSV soni.
- [ ] Chizma testi: raqam o'z detalining ko'rinadigan joyida yoki chizig'i shu yerga boradi, yozuvlar ustma-ust emas, masshtab ikki o'qda bir xil, A4 da harf ≥ 2,5 mm. Kamida 200 tasodifiy buyurtma.
- [ ] `2-aniq-chizma.png` bilan yonma-yon rasm va farqlar jadvali (`docs/v2/audit.md` da boshlangan).
- [ ] A4 chop etish: PDF qilib, har beti ochib ko'rilgan.
- [ ] Telefon o'lchamida surgich silliq: `renderer.info` va kadr vaqti yozilgan (bu serverda GPU yo'q, shuni ham yoz).
- [ ] WebGL'siz: SVG chizma va jadval ko'rinadi. Klaviatura bilan surgich va ro'yxat ishlaydi.
