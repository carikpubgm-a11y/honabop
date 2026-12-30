# B1. Dvigatel: mahkamlagichlar va 7 tur

Prompt: 4 ("Mahkamlagichlar to'liq hisoblansin"), 4A, 5. Egalik: `src/lib/engine/**`, `i18n/uz/engine.ts`. Ekran yo'q, maket kerak emas.

## Shu tartibda (har biri alohida commit, push va lead'ga xabar: boshqalar kutadi)
1. **Shkaf mahkamlagichlari.** `BuildResult.hardwareItems` hozir bo'sh (`build.ts`). `contracts/hardware.ts` izohlari bo'yicha to'ldir. `drillHoles` (`numbering.ts` da stub) ham.
2. **`interior`**: `WardrobeSpec.interior` (bo'lim eni, tokcha balandligi, tortma soni) sxemada bor, hisobda hali yo'q. `interior` bo'lmasa natija V1 bilan bir xil qoladi.
3. **6 yangi tur**, bittadan: komod, kitob javoni, yozuv stoli, TV zona, ochiq kiyim xonasi, oshxona. Har biri `src/lib/engine/kinds/<tur>.ts`, `furniture.ts` dagi `BUILDERS` ga ulanadi. Spec, chegara va detal nomlari `contracts/furniture.ts` da. Umumiy panel mantig'ini ajrat, nusxa ko'chirma.
4. Narx, kesish, raqamlash hamma tur uchun. `fittings` qatori: oyoq va devor burchagi.

## Hozir bor
`buildWardrobe`, `numberParts`, `quote`, `planCutting`, `checkFit`, `defaultSpec`, `readyKinds` (test o'tgan turlar). `DEFAULT_HARDWARE_RULES` tasdiqlanmagan, soni shundan chiqadi, usta o'zgartira oladi.

## Tayyorlik mezoni
- [ ] Har tur uchun 10 000 tasodifiy buyurtma: o'lcham xatosi 0, detallar kesishmaydi, chegaradan chiqmaydi, yasab bo'lmaydigani aniq sabab bilan rad etiladi. O'tmagan tur `readyKinds` ga kirmaydi.
- [ ] Har buyurtmada: `qty === places.length`; har mahkamlagich ikkita **turli, haqiqiy** narsani bog'laydi va ikkalasiga chindan tegadi; yog'ochga kiradigan qismi panel yuzasidan chiqmaydi; ikki teshik bir-biriga kirmaydi; petlya, tokcha tutgich, rels boshqa detalga urilmaydi.
- [ ] Petlya, rels, tutqich, shtanga soni V1 `hardware` bilan teng (narx o'zgarmaydi). V1 testlari tegilmagan.
- [ ] Har teshik haqiqiy mahkamlagichdan. Bitta raqamli detallar teshigi bir xil (yoki ko'zgu nusxa) ekani tekshirilgan. Farq qilsa nima qilingani yozilgan.
- [ ] Qoidalar o'zgarsa son o'zgaradi (test bilan). Bitta buyurtma hisobi 20 ms dan kam.
- [ ] Oshxona: moyka va plita o'rni, ustki qator devor burchagi bilan, stol usti alohida material.
- [ ] `docs/v2/engine.md`: har qoida, nega, nima ustadan so'ralishi kerak.
