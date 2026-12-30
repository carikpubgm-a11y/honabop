# C8. Xona rejasi va mijoz kabineti

Prompt: 6 (`/xona`, `/hisobim`), 7 (xona), 4A, 10. Egalik: `src/features/{xona,hisobim}`, `src/app/{xona,hisobim}`, `src/lib/projects*`, `i18n/uz/xona.ts`.

## Yasaladi
1. **`/xona`** (`RoomPlan`, `contracts/project.ts`): devor o'lchami, eshik, deraza, bir nechta mebel. Tepadan ko'rinish (SVG, sudrash, devorga yopishish, 10 mm qadam) va 3D (B4 `RoomStage` qismlari). Mebel saqlangan loyihadan yoki turdan olinadi, shu yerdan konstruktorga o'tib qaytiladi.
2. Tekshiruv: mebel ustma-ust, eshik ochilishini to'sish, derazani yopish, devordan chiqish. Har xato so'z bilan va joyida ko'rsatiladi. O'tish yo'lagi 600 mm dan kam bo'lsa ogohlantirish.
3. Chop etish: tepadan reja o'lchamlari bilan, A4.
4. **`/hisobim`**: saqlangan loyihalar (`SavedProject`), nomlash, nusxa, o'chirish (qaytarish bilan), 2-3 tasini yonma-yon taqqoslash, buyurtmalar va holati, xona rejalari. Shu qurilmada saqlanishi ochiq aytiladi.
5. `src/lib/projects`: saqlash moduli, buzuq ma'lumotga chidamli. Konstruktor (B4) avtomatik saqlashi bilan bitta omborga keltir: avval `src/features/konstruktor` da nima borligini ko'r va lead orqali kelish.

## Tayyorlik mezoni
- [ ] `design-critic` ≥ 8, hech biri < 7 emas, to'la va bo'sh holat, 390 va 1440.
- [ ] Geometriya testi: 10 000 tasodifiy joylashuvda ustma-ustlik va chiqish aniqlanadi. Mebel o'lchami dvigateldan.
- [ ] Sudrash, klaviatura (strelka) va raqam bir xil natija; orqaga qaytarish.
- [ ] Taqqoslashdagi son va narx konstruktor bilan teng. Eski `/b/[token]` buyurtmalari ko'rinadi.
- [ ] WebGL'siz tepadan reja to'liq ishlaydi. Yangi E2E.
