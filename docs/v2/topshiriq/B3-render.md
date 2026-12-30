# B3. Fotodek tasvirlar, material va namunalar

Prompt: 8 to'liq, 6 (`/namunalar`), 4A. Egalik: `scripts/render`, `src/lib/scene`, `src/features/viewer3d/surfaces*`, `public/render`, `public/textures`, `src/content/renders.json`, `src/content/samples*`, `docs/LITSENZIYALAR.md`.

## Yasaladi
1. `src/lib/scene`: dvigatel natijasidan Blender uchun JSON (detal, mahkamlagich, material, xona, kamera; ajratilgan holat uchun `ExplodePlan`). Toza funksiya, test bilan.
2. `scripts/render/`: JSON'dan sahna quradi va render qiladi. Bir xil kirish, bir xil rasm (seed qotirilgan). Bitta buyruq bilan hammasi yoki bittasi, tayyorini qayta qilmaydi.
3. **Materiallar**: yog'och, LDSP, bo'yalgan MDF, ko'zgu, shisha, metall, stol usti. Teksturani o'zing yasa (protsedura) yoki faqat CC0. Naqsh detal yo'nalishida. Xuddi shu teksturalar brauzerga: `createSurfaces` ichi (imzosi o'zgarmaydi).
4. **24+ namuna**: `src/content/samples.ts` (`Sample`, `contracts/project.ts`), hammasi dvigatelda xatosiz quriladi (test). 7 tur ham bo'lsin, B1 tayyorlagan sari qo'sh. O'lchamlari har xil va haqiqiy hayotga mos.
5. **Kadrlar**: har namuna xonada + ajratilgan; 7 tur; materiallar yaqindan; bosh sahifa uchun ajralish ketma-ketligi (yig'ilgan, 50%, 100%, xonada) kompyuter va telefon nisbatida.

## Sozlash
`uv venv --python 3.13` va `pip install bpy` (5.x). Cycles CPU, denoise. Sinalgan: 640×400, 32 namuna, 1 soniya; murakkab xona ancha sekin. 24 namuna (sample) yetarli, kerak bo'lsa ko'tar. Rasm: AVIF va WebP, 640 / 1280 / 1920 kenglik, `public/render/{id}/{width}.avif|webp`, ro'yxati `src/content/renders.json` (`src/content/renders.ts` dagi tur). Umumiy hajmni kuzat: bitta 1280 AVIF ~150 KB dan oshmasin. `.blend` va PNG repoga kirmaydi.

## Ko'rinish
Xonalar jonli: kiyim, kitob, savat, gilam, o'simlik, deraza nuri. 5 xona uslubi: `RoomStyle`. Ajratilgan kadrlar: to'q terrakota fon, bitta kuchli lampa, old plandagi vint xira (`1-kayfiyat.png` kayfiyati, buyumi emas). Internetdan birovning rasmi yoki modeli olinmaydi.

## Tayyorlik mezoni
- [ ] Mebeldagi har detal dvigateldan: sahnadagi detal va mahkamlagich soni ro'yxatga teng (test).
- [ ] 16 mm panel 16 mm, qirra 1-2 mm yumaloq, naqsh to'g'ri yo'nalishda, takrori bilinmaydi.
- [ ] Bir xil buyruq ikki marta: rasm bir xil (hash yoki farq ≈ 0).
- [ ] **Har** rasm ochib ko'rilgan: teshilgan devor, suzayotgan buyum, qora dog', shovqin yo'q. `design-critic` tasvir sifatiga ≥ 8.
- [ ] `docs/LITSENZIYALAR.md`: har tekstura va shrift manbasi.
- [ ] Birinchi 5 ta kadr tayyor bo'lishi bilan push va lead'ga xabar: boshqa sahifalar kutadi.
