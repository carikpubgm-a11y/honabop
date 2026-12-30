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
1. Hikoya: to'liq ekran, xona → terrakota → xona. Birinchi ekranda shkafning eni va bo'yi chizig'i, pastda 7 tur havolasi. Balandligi 360 svh, telefonda 300 svh, istalgan payt "Oʻtkazib yuborish".
2. Mebel turlari: 7 turning hammasi har xil o'lchamli mozaikada. Eni va narxi aynan rasmdagi mebelniki, havola ham o'sha mebelni ochadi.
3. Enini o'zgartirib ko'rish: chapda xonadagi shkaf, o'ngda chizg'ich, olti yuza va narx, hammasi bitta ekranda. Telefonda rasm va narx tepada turadi, chizg'ich surilganda ikkalasi ko'rinib o'zgaradi. **Rasm jonli 3D emas, oldindan chizilgan**: 20 ta en (800 dan 2 700 mm gacha, har 100 mm) × 6 ta yuza = 120 kadr. Soni, narxi va muddati har surishda dvigatelda hisoblanadi. Nega: jonli 3D sahifadagi boshqa rasmlardan ancha past ko'rinardi va to'rt aylanishda bahoni tushirdi. Aylantirib ko'rish konstruktorda qoladi, tugma aynan shu shkafni ochadi.
4. Buyurtma qanday bo'ladi: bitta chiziq ustida to'rt teng qadam (telefonda ikkitadan). 1 va 4-qadam **bitta xonaning bitta burchagi**: avval bo'sh devor, ustida shkaf turadigan joy va o'lchami, oxirida o'sha joyda shkaf. O'lcham chizig'i kadr kamerasidan hisoblanadi. 2 va 3-qadam ham shu shkafdan: narx va kesish listi.
5. Tayyor loyihalar: to'rt xona, bitta katta rasm. Nomlar rasm yonida (telefonda ostida), mebel hech qachon kesilmaydi.
6. Ustalar: to'q fonda chizma, jadval va kesish listi bitta raqamlash bilan. Telefonda chizma ikki qavat: korpus, ostida eshiklar, bitta masshtabda, 17 raqamning hammasi ko'rinadi (doira 25 px). Ro'yxatda eshik raqami bosilsa, korpus o'rniga eshiklar chiqadi.
7. Savollar, keyin oxirgi tugma va yana bitta tayyor xona rasmi.

### Ekran shakllari
| Ekran | Hikoya qanday turadi |
|---|---|
| Tik telefon | Tik kadr butun ekranga, matn tepada |
| Kompyuter | Yotiq kadr butun ekranga, matn chapda |
| Planshet (600 px dan keng, tomonlari 5:8 dan 3:2 gacha) | Kadr kattalashib matn detallar ustiga chiqardi. Endi kadr menyu va turlar qatori orasidagi o'z joyida, tik holatda matn kadr tepasida |
| Yotiq telefon | Matn chapda, butun kadr o'ngda |

### Jahon namunalari ro'yxati (`solishtirish/bosh-sahifa.md`)
11 bandning hammasi qo'llandi. O'zgacha qilingan joylari:
- Turlar qatori planshet va yotiq telefonda hikoya davomida qoladi, chunki u yerda bo'sh joy bor.
- Belgilar "bir ustunda" emas, har biri o'z detali yonida: chiziq qisqa va kesishmaydi.
- Oldinda uchib turgan xira vint olib tashlandi: katta qilinsa ham dog'dek ko'rindi. Vintlar o'z detali yonida turadi.

## 6. Qayerda nima
| Fayl | Vazifasi |
|---|---|
| `src/features/home/story/timeline.ts` | Skrolldan holat: sof funksiya, orqaga aynan qaytadi |
| `story/camera.ts`, `scenes.ts`, `frames.ts` | Kadr sahnasi va kamera, Blender uchun ham, belgilar uchun ham bitta manba |
| `story/player.ts` | Kadrlarni yuklash va canvas'ga chizish |
| `story/labels.ts` | Detal belgisi qayerga tegishini kameradan hisoblaydi |
| `scripts/home-render.py` | Render skripti, lampasi to'rt barobar katta: oq detallarda iflos soya qolmaydi |
| `sections/cutting.ts` | Kesish rejasi: ustalar bo'limi va 3-qadam uchun bitta manba |
| `live/view.ts`, `live/scene.ts` | Enini o'zgartirish bo'lagi: enlar, kamera, o'lcham chizig'i va 120 kadr sahnasi bitta manbadan |
| `scripts/home-place.py` | Hikoyadagi xona mebelsiz: 1-qadam rasmi (`bosh-5-joy`) |
| `scripts/home-frames.ts` → `scripts/home-web.py` | Kadrlarni chizish, keyin `public/hero`, `public/hero/eni` va `bosh-*` rasmlarga aylantirish |
| `scripts/home-drawing.ts` | Raqamlangan chizma, `public/hero/chizma.svg` |

Kadr yoki shkaf o'zgarsa: `npx tsx scripts/home-frames.ts && scripts/render/.cache/venv/bin/python scripts/home-web.py scripts/render/.cache/home && npx tsx scripts/home-drawing.ts`.

## 7. O'zgargan testlar
Eski testlar divan sahnasini tekshirardi. Ma'nosi saqlandi, faqat nishon almashdi.

| Test | Oldin | Endi | Nega |
|---|---|---|---|
| Orqaga skroll aynan o'sha rasm | 3 nuqta, WebGL canvas | **9 nuqta**, kadrlar canvas'i | Topshiriq 9 nuqta so'raydi |
| Hikoya sarlavhalari va tugma nomi | "Bitta shkaf, N ta detal", "Shkaf yigʻish" | "Siz tanlaysiz, dastur hisoblaydi", "Mebel yigʻish" | Matn namunalar ro'yxati bo'yicha o'zgardi |
| Yangi | | Hikoya 3,6 ekrandan qisqa, matnsiz uzoq joyi yo'q, "Oʻtkazib yuborish" ishlaydi; birinchi ekranda 7 tur havolasi, pastda 7 rasm va narx; yuza tanlansa narx o'zgaradi; tayyor loyiha nomi klaviatura bilan tanlansa rasm, narx va tugma manzili o'zgaradi; chizmada 1 dan 17 gacha raqamning hammasi telefonda ham ko'rinadi | Namunalar ro'yxati |
| Matnlar ikkitasi birga ko'rinmaydi | bor | o'zgarmadi, canvas'ni yashirish olib tashlandi | Kadrlar yengil |
| Harakatsiz rejim: 4 ta rasm | `[data-copy] img` | `[data-scene] img`, yangi sarlavhalar | Rasm endi matn ichida emas, ostida |
| WebGL'siz: 4 ta statik rasm | WebGL'siz hikoya to'xtardi | Kadrlar kelmasa 4 ta rasm (yangi test). WebGL'siz butun sahifa bir xil ishlaydi: enini o'zgartirish bo'lagi ham rasm | Sahifada WebGL qolmadi |
| Belgi va jadval | Bitta nom bitta raqam | Eshik belgisi 16 va 17 ni birga aytadi, soni va eni ikkalasidan yig'iladi | Eshiklar enida 1 mm farq bor |
| Yangi | | Har en va yuzaning rasmi bor; o'lcham chizig'i eng tor va eng keng shkafda ham rasm ichida | 120 kadr |
| `/demo` WebGL'siz old ko'rinish | bor | o'zgarmadi | |
| Yangi | | JavaScript'siz 4 ta rasm; birinchi harakatgacha kadr so'ralmaydi | Topshiriq |
| `hero.test.ts` divan modeli va GLB | o'lcham, yuzalar yo'nalishi | O'chirildi: model yo'q. O'rnida `home.test.ts`: har kadrda detal va mahkamlagich soni ro'yxatga teng, belgi ko'rinib turgan detalga tegadi, chizma dvigatelniki bilan bir xil | Divan olib tashlandi |

Belgi testi qattiqlashdi: endi kameradan chizilgan nur belgining uchidan (va atrofidagi piksellardan) o'tib, aynan o'sha detalga tegishi kerak. Avvalgi test chekka nuqtani ham o'tkazib yuborardi, telefonda "Tortma oldi" belgisi 8 px yonga tushib qolgan edi.

## 8. Dizayn bahosi (`design-critic`, muallifdan mustaqil)
| Aylanish | Taassurot | Tasvir | Ierarxiya | Ritm | Aniqlik | O'ziga xoslik | Telefon | O'rtacha | Natija |
|---|---|---|---|---|---|---|---|---|---|
| 1 | 8 | 7 | 7 | 7 | 6 | 8 | 7 | 7,1 | O'tmadi: xira vint matn ortida |
| 2 | 8 | 7 | 8 | 7 | 7 | 9 | 7 | 7,6 | O'tmadi: sarlavha qatorlari tegib qolgan, jonli 3D'da "3D tasvir" yo'q |
| 3 | 8 | 7 | 8 | 7 | 7 | 8 | 7 | 7,4 | O'tmadi |
| 4 | 8 | 7 | 8 | 8 | 7 | 8 | 7 | 7,57 | O'tmadi |
| 5 | 8 | 8 | 8 | 8 | 7 | 8 | 7 | 7,7 | O'tmadi |
| 6 | 8 | 8 | 8 | 8 | 7 | 8 | 8 | 7,86 | O'tmadi |
| 7 | 8 | 8 | 8 | 7 | 7 | 8 | 8 | 7,7 | O'tmadi |
| 8 | 8 | 8 | 8 | 7 | 7 | 8 | 7 | 7,57 | O'tmadi |
| 9 | 8 | 7,5 | 8 | 8 | 7 | 8,5 | 8 | 7,86 | O'tmadi: matn qaysi shkaf haqida ekani noaniq, eshik belgisiz, jonli 3D past |
| 10 | 8 | 7 | 8 | 8 | 8 | 8 | 8 | 7,86 | O'tmadi: faqat jonli 3D sifati |
| **11** | 8,5 | 8 | 8 | 7,5 | 8 | 8,5 | 8 | **8,07** | **O'tdi**, zaxirasi kichik |

Har aylanishni sahifani birinchi marta ko'rgan alohida tanqidchi baholadi, shuning uchun bir xil joyga ham har xil baho tushgan.

**1-aylanishdan keyin:** vintlar matndan uzoqlashdi, ikki xil eshik bitta belgida, jonli bo'lak sarlavhasi pardadan pastga tushdi, chizmadagi ortiqcha chiziqlar o'chdi, telefonda jadval yig'iladi, materiallar rasm bilan, namunalar ikki notekis ustunda.
**2-aylanishdan keyin:** ochiq shkafda chap juft eshik ochiladi (o'rtadagi eshik deraza yorug'ini to'sib, yopiq eshiklarni qoraytirardi), belgilar detal o'rtasiga tegadi, qator oralig'i kattalashdi, jonli bo'lakka belgi qo'yildi, telefonda yetti turning nomi birdan ko'rinadi, materiallarda byudjet darajasi yozildi, namunalar chetlari to'rga tushdi.

**3 dan 8-aylanishgacha:** oq detallarda dog'siz yumshoq yorug'lik; xonalar bitta katta rasmda, nomlari yonida; chizg'ich, yuza va narx bitta ekranda; telefonda chizmaning 17 raqami; qadamlar bitta shkaf haqida; turlar narxi rasmdagi mebelniki, eni yonida; qadamlar tayyor loyihalardan oldinga o'tdi.
**9-aylanishdan keyin:** 1-qadam va 4-qadam bitta xonaning oldingi va keyingi holati; eshiklarga raqam, soni va o'lchami; ustalar matnida shkaf o'lchami bilan aytiladi; "Tokchadagi shkaf" nomi "Devordan devorga" bo'ldi (tokcha bu sahifada polka degani).
**10-aylanishdan keyin:** jonli 3D o'rniga 120 ta chizilgan kadr; to'rt qadam teng enli, 3-qadamda "Kesish listi" yozuvi; narx hamma joyda bir xil yoziladi; turlar nomida o'q; ikkinchi sarlavha keng ustunda.
**11-aylanishdan keyin (qayta baholanmagan mayda tuzatishlar):** turlarda narx hamma qatorda nom ostida; telefonda o'lcham yorlig'i menyudan uzoqlashdi; ustalar matni sarlavha bilan bir balandlikda; ikkinchi sahna matni to'liq gap.

**Ochiq qolgan mulohazalar:** ustalar chizmasida 12-15 raqamlar tig'iz va 9-raqam nuqtasi shtanga chetida (`src/lib/drawing`, B2); terrakota sahnada oq panellar tekisroq; ajralgan holatning tepasi menyuga yaqin.

## 9. O'lchov va tekshiruvlar (2026-12-30)
Ekranlar: `maket/bosh-1440-hikoya.webp`, `maket/bosh-1440-bolimlar.webp`, `maket/bosh-390-hikoya.webp`, `maket/bosh-390-bolimlar.webp`.

**Lighthouse, telefon rejimi.** Shart: production build, `localhost:3100`, bulutdagi 4 yadroli mashina, headless Chromium, bitta yugurish. Haqiqiy telefonda o'lchanmagan.

| Usul | LCP | CLS | TBT | Performance | Accessibility |
|---|---|---|---|---|---|
| Sekinlashtirish haqiqatan qo'llangan (`--throttling-method=devtools`) | **2,0 s** | 0 | 170 ms | 96 | |
| Standart, sekin tarmoq hisoblab chiqilgan (`simulate`) | **3,6 s** | 0 | 70 ms | 90 | 100 |

LCP mezoni (2,5 s dan kam) birinchi usulda bajarildi, standart usulda **bajarilmadi**. LCP elementi rasm emas, birinchi sarlavha. Standart hisob birinchi ko'rinishgacha yuklangan hamma skriptni ham qo'shadi, `localhost`da esa ular bir zumda keladi. Yakuniy javob saytga qo'yilgach haqiqiy telefonda chiqadi. Birinchi yuklash 452 KB, kadrlar birinchi harakatgacha so'ralmaydi.

**Testlar.** Birlik testlari 1399/1399, tur tekshiruvi va lint toza. Brauzer: `hero` va `header` 30/30; `routes`dagi bitta test eski tugma nomini ("Oʻz oʻlchamimni kiritish") qidirardi, "Oʻzimga moslash"ga o'zgartirildi va o'tdi. `site`, `integrity`, `pages`, `order`, `katalog-a11y`: 82 o'tdi, 4 yiqildi, hammasi `/konstruktor/shkaf` va `/konstruktor/oshxona`da bitta sabab (`<dl>` ichida `<button>`), bu modulga tegishli emas. `konstruktor`, `maker`, `katalog`, `xona`, `hisobim`, `shop`, `explode` bu yerda yuritilmadi.
Klaviatura: 1440 px da 60 to'xtash joyining hammasi ko'rinadi.

**Bandlanish.** Xona kadrlariga juda mayda don qo'shildi (`home-web.py`, `GRAIN`): usiz chiroq yorug'i devorda pog'ona bo'lib ko'rinardi.
