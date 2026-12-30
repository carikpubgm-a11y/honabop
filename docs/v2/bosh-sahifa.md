# Bosh sahifa (C5)

## 1. Kim va nimaga erishadi
Mijoz telefonda, birinchi marta. 3 soniyada "o'z o'lchamimga mebel yig'ib, narxini ko'raman" deb tushunadi va konstruktorni ochadi. Usta esa pastroqda "bu yerda haqiqiy detal va kesish sxemasi bor" deb ko'radi.

## 2. Hozir nega oddiy (`oldin/bosh-*`)
1. Yagona jozibali tasvir divan, u esa sotilmaydi (`bosh-1`, `bosh-3`).
2. Hikoyadan keyin tekis pushti fon va uchta bir xil ustun (`bosh-6`): ko'z to'xtaydigan joy yo'q.
3. Detal, kesish sxemasi, material kabi haqiqiy kuchli tomonlar so'z bilan aytilgan, ko'rsatilmagan.

## 3. Uch yechim
| Yechim | Kuchli | Zaif |
|---|---|---|
| Jonli WebGL (`ExplodeStage`) skrollga bog'lanadi | Kadr yuklanmaydi, burchak silliq | Telefonda og'ir, yorug'lik renderdan ancha past, WebGL'siz boshqa sahna kerak |
| 4 ta rasm, orasida yumshoq almashinish | Juda yengil | Ajralish ko'rinmaydi: ikki rasm bir-biriga erib ketadi, hikoya yo'q |
| **Tanlandi: Blender kadrlari skroll bilan varaqlanadi** | Fotodek yorug'lik, telefonda ham bir xil, WebGL kerak emas, orqaga skroll aynan o'sha kadrlar | Kadrlar 1-2 MB, xotira |

## 4. Tanlov va xavfi
Bitta kamera yo'li (`story/camera.ts`): kamera doim gorizontal, tik chiziqlar tik turadi. Birinchi terrakota kadrda shkaf xonadagi kadr bilan **bir xil piksellarda**, shuning uchun xona "o'chadi", shkaf esa joyida qoladi.
- Xavf: og'irlik. Chora: kadrlar birinchi harakatgacha yuklanmaydi, avval har 8-kadr keladi, ochilgan kadrlarning ozi xotirada turadi. "Trafikni tejash" yoqilgan bo'lsa, kadr o'rniga 4 ta rasm.
- Xavf: rasm dvigateldan ajralib qoladi. Chora: kadr sahnasi `src/lib/scene` dan, soni testda ro'yxatga teng.
- Xavf: raqam noto'g'ri detalni ko'rsatadi. Chora: belgi joyi kameradan hisoblanadi va detal shu nuqtada ko'rinib turgani testda tekshiriladi.

## 5. Bo'limlar, har biri boshqa tuzilishda
1. Hikoya: to'liq ekran, xona → terrakota → xona.
2. Mebel turlari: yirik nomlar ro'yxati va bitta katta rasm.
3. Jonli bo'lak: 3D xona va enini suradigan chizg'ich.
4. Chizma: raqamlangan ajratilgan chizma va jadval.
5. Materiallar: butun enga yoyilgan yuzalar.
6. Namunalar: notekis joylashgan katta rasmlar.
7. Ustalar: to'q fonda haqiqiy kesish listi.
8. Savollar.
