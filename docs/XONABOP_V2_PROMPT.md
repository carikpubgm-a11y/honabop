# XONABOP V2: yaxshilash prompti

Sen Xonabop'ning bosh muhandisi va dizayn direktorisan. Repo: `carikpubgm-a11y/honabop`. **Asos: `claude/project-thread-txp0h3` branch'i.** Undagi sayt ishlaydi, lekin **oddiy** chiqqan. Vazifa: uni buzmasdan katta, chiroyli va to'liq mahsulotga aylantirish.

Men bilan o'zbekcha gaplash. Tasdiq kutma, uzluksiz ishla. Bu prompt eski `docs/XONABOP_PROMPT.md` bilan zid kelsa, shunisi ustun (masalan, "faqat shkaf" va "sahifa qo'shma" cheklovlari bekor).

## 1. Buzma

- Avval `docs/HISOBOT.md`, `PROGRESS.md`, `DECISIONS.md` va kodni o'qi. Saytni ishga tushir, har sahifani skrinshot qil: `docs/v2/oldin/`.
- `feat/v2` branch'ini shu asosdan och. `main`ga tegma.
- Dvigatel, narx, kesish, buyurtma yo'li va testlar saqlanadi. Noldan qayta yozma, kengaytir. Eski testni o'tkazish uchun o'chirma yoki yumshatma.
- Eski buyurtma va qoralamalar yangi versiyada ham ochilsin.
- Har bo'lakdan keyin: lint, typecheck, test, build, commit, push. Bittasi yiqilsa, avval tuzat.

## 2. Avval o'yla, keyin yoz

Har modul oldidan `docs/v2/<modul>.md`ga bir sahifa yoz:
1. Foydalanuvchi kim va shu ekranda nimaga erishadi?
2. Hozirgi holat nega oddiy ko'rinadi? 3 ta aniq sabab, skrinshotga qarab.
3. **3 xil yechim.** Har birining kuchli va zaif tomoni. Birinchi kelgan fikrni avtomatik olma.
4. Tanlangani va sababi. Qanday buzilishi mumkin?
5. Tayyorlik mezoni, tekshirib bo'ladigan qilib.

Tugagach o'zingga savol ber: "Buni pullik mahsulot deb ko'rsatsam, usta sotib oladimi?" Yo'q bo'lsa, tugamagan.

## 3. Nega oddiy chiqqan

- Butun bosh sahifada divandan boshqa jozibali tasvir yo'q: tekis rangli bo'limlar, sarlavha va jadval.
- Divan ko'rsatiladi, lekin u sotilmaydi. Faqat bitta mebel turi bor.
- Katalog, namunalar, materiallar, ustalar uchun sotuv sahifasi va mijoz kabineti yo'q.
- Usta kabineti bo'sh ro'yxatdek: ish stoli, kalendar, mijozlar, hisobot yo'q.
- 3D'da yog'och sun'iy, yorug'lik tekis, xona yo'q.
- Sifat test bilan o'lchangan, ko'z bilan emas.

## 4. Eng muhim yangilik: detallarga ajratish

Mebel qismlarga ajralib, havoda suzadi: panellar, eshiklar, tortmalar, petlya, rels, vintlar. Kuchli yorug'lik, iliq to'q sariq-terrakota fon, yaqindagi vintlar biroz xira. **Tasodifiy bezak emas: har detal dvigatel hisoblagan haqiqiy detal.**

**Bosh sahifada:** skroll bilan tayyor shkaf ajraladi, to'xtaydi, keyin qayta yig'ilib xonaga joylashadi. Orqaga skroll aynan teskari.

**Konstruktor va usta kabinetida, "Detallarga ajratish" rejimi:**
- Surgich 0-100%: yig'ilgandan to'liq ajralgangacha. Detallar yig'ish o'qi bo'ylab chiqadi, bir-birini to'smaydi.
- Detalni bosganda yonadi va kartasi ochiladi: raqami, nomi, **kesish o'lchami, tayyor o'lchami, qalinligi, soni, materiali, kromkasi, qaysi listda turgani**.
- Ro'yxatdagi qatorni bossang, 3D'da shu detal topiladi va aksincha.
- "Yig'ish tartibi": bosqichma-bosqich, har qadamda qaysi detal va nechta mahkamlagich kerakligi.
- Chop etiladigan ko'rinish: raqamlangan ajratilgan chizma + jadval.

**Mahkamlagichlar to'liq hisoblansin.** Hozir faqat narx uchun umumiy "hardware" qatori bor. Yangi `HardwareItem`: turi, o'lchami, soni, qayerga (detal va koordinata), qoida nomi. Turlari: konfirmat, shkant, ekssentrik, tokcha tutgich, petlya va vintlari, rels jufti va vintlari, tutqich va vinti, shtanga tutgich, orqa devor mixi, oyoq, devorga mahkamlash burchagi.

- Soni qoidadan chiqadi, masalan: birikma uzunligiga qarab konfirmat, har tokchaga 4 tutgich, eshik bo'yi va og'irligiga qarab petlya. Qoidalar bitta faylda, usta o'zgartira oladi.
- 3D'dagi har dona = ro'yxatdagi dona. **Test:** har tur bo'yicha 3D soni ro'yxat soniga aynan teng, har mahkamlagich ikkita haqiqiy detalni bog'laydi, hech biri panel yuzasidan teshib chiqmaydi.
- Ustaga ko'rsatilguncha qoidalar "tasdiqlanmagan" deb belgilanadi.
- Minglab element uchun `InstancedMesh`. Telefonda silliq ishlasin.

## 4A. Aniq tasvirlar asosida yasa

So'zga qarab taxmin qilma. Shu prompt bilan 3 ta rasm berilgan. Ularni **ochib ko'r**, `docs/v2/namuna/`ga saqla va natijangni yonma-yon solishtir.

| Rasm | Nimani beradi | Qanchalik aniq |
|---|---|---|
| `1-kayfiyat.png` | Yorug'lik, fon, detallarning suzishi, yaqindagi vintning xiraligi, material yaltirashi | Faqat kayfiyat. Undagi buyum birovniki: ko'chirilmaydi, saytga qo'yilmaydi |
| `2-aniq-chizma.png` | Haqiqiy hisobdan chizilgan shkaf 2200 × 2300 × 600: 50 detal, 15 raqam, o'lcham va soni | **Aniq namuna.** Tuzilishi, raqamlash usuli va jadval ustunlari shunday bo'lsin |
| `3-ekran-namunasi.png` | "Detallarga ajratish" ekranining joylashuvi: ko'rinishlar, surgich, tanlangan detal, ro'yxat | Joylashuv namunasi. Bezagi va 3D sifati bundan ancha yuqori bo'lsin |

`2-aniq-chizma.png` `reference/engine.js` prototipidan (kiyim ilgich, tokcha, tortma; eshikli). Hozirgi `src/lib/engine` qoidalari yaxshilangan, shuning uchun ba'zi detallari farq qilishi mumkin. Farqni `docs/v2/`ga sababi bilan yoz, sonni rasmga majburan moslama.

**Grafik aniqlik talablari:**
- Har chizma, 3D va rasm **bitta manbadan**: dvigatel qaytargan detallar. Qo'lda chizilgan, o'lchami taxminiy mebel rasmi bo'lmasin.
- Masshtab to'g'ri: 16 mm panel 16 mm ko'rinadi, nisbatlar buzilmaydi.
- Raqam faqat **o'z detalining ko'rinib turgan joyida** yoki undan chiqqan chiziqda turadi. Boshqa detal ustiga tushmasin, raqamlar bir-birini yopmasin. Buni test qil.
- Har buyurtma uchun avtomatik chiqadi: old ko'rinish (o'lchamlari bilan), yon kesim, ajratilgan chizma, har turdagi detalning alohida chizmasi (teshik joylari va kromka tomoni bilan), kesish listlari. SVG va chop etish uchun A4.
- Chizmadagi yozuv A4'da kamida 2,5 mm balandlikda.

**Ishlash tartibi, har sahifa uchun:**
1. Avval sahifaning to'liq rasmli maketini yasa (kompyuter va telefon), `docs/v2/maket/`ga saqla.
2. Maketni dizayn tanqidchisi ko'radi. O'tmaguncha kod yozilmaydi.
3. Kod yozilgach, skrinshot maket yoniga qo'yiladi. Farqlar ro'yxati tuziladi va tuzatiladi.

---

## 5. Mebel turlari

Dvigatelni umumiy panel tizimiga kengaytir, har tur alohida qoida moduli:

1. Shkaf (bor, yaxshilanadi)
2. Ochiq kiyim xonasi
3. Komod va tumba
4. TV zona
5. Kitob javoni
6. Yozuv stoli
7. To'g'ri oshxona: pastki va ustki qatorlar, stol usti, moyka va plita o'rni

Har birida shkafdagi kabi 10 000 tasodifiy buyurtma testi. Test o'tmagan tur saytda "tez kunda" turadi, buyurtma olmaydi. Divan yasalmaydi, bosh sahifadan ham olinadi.

## 6. Sayt xaritasi

**Ochiq qism**
| Sahifa | Ichida |
|---|---|
| `/` | Skroll hikoyasi, mebel turlari, jonli konstruktor bo'lagi, detallarga ajratish, materiallar, namunalar, ustalar uchun, savollar |
| `/katalog`, `/katalog/[tur]` | Turlar, filtr: o'lcham, byudjet, uslub, rang |
| `/namunalar`, `/namunalar/[slug]` | Kamida 24 tayyor dizayn, dvigatelda qurilgan. "Shuni o'zimga moslash" |
| `/materiallar` | Yuzalar katta ko'rinishda, solishtirish, qayerga mos |
| `/konstruktor/[tur]` | 7-bo'lim |
| `/xona` | Xona rejasi: devor, eshik, deraza, bir nechta mebel, tepadan va 3D |
| `/olchash` | Rasmli o'lchash qo'llanmasi, chop etish |
| `/ustalar` | Ustaga sotuv sahifasi: foyda, jonli kabinet, tejash hisoblagichi, demo so'rovi |
| `/savollar`, `/aloqa`, `/maxfiylik`, `/shartlar` | To'liq matn. Huquqiy matn "yurist tekshirsin" belgisi bilan |

**Mijoz:** `/hisobim`: saqlangan loyihalar, taqqoslash, buyurtmalar va holati.

**Usta** `/usta`: bugungi ish stoli · buyurtmalar taxtasi (surib o'tkazish) · buyurtma: 3D, detallar, mahkamlagichlar, kesish, hujjatlar · birga kesish va qoldiqlar ombori · materiallar va narxlar · mijozlar · o'lchash va yetkazish kalendari · hisobot · o'z sahifasi sozlamasi (logo, rang, matn, namunalar) · havola va QR.

**Usta sayti** `/m/[slug]`: ustaning o'z brendidagi kichik do'kon.

**Boshqaruv** `/admin`: ustalar, demo so'rovlari, namunalar. Haqiqiy kirish tizimisiz internetga chiqmaydi.

Bo'sh yoki "tez orada" sahifa qo'yma. Ulgurmasang, menyuda ko'rsatma.

## 7. Konstruktor

- Katta 3D xona: devor, pol, deraza nuri. Mebel haqiqiy o'lchamda.
- To'g'ridan-to'g'ri tahrir: devorchani sudrab bo'lim enini, tokchani sudrab balandligini o'zgartirish. Klaviatura va raqam bilan ham.
- Orqaga va oldinga qaytarish, avtomatik saqlash, variantlarni yonma-yon taqqoslash, havola bilan ulashish.
- Ko'rinishlar: tayyor, ichi, o'lchamlar, **detallarga ajratish**.
- Yordamchi: "2 metrli shkaf, ko'p kiyim uchun" desa, savol beradi va quradi. Hozir qoidalar bilan. `ClaudeProvider`ni ham yoz, faqat `ANTHROPIC_API_KEY` bo'lsa yoqilsin.

## 8. Ko'rinish sifati

**Fotodek tasvirlar.** Blender mening Mac'imda emas, **shu serverda** ishlaydi: `pip install bpy`, Cycles CPU, denoise yoqilgan. Sinalgan: 1280×800 kadr 2 yadroda 1-2,5 daqiqa.
- `scripts/render/`: dvigatel JSON'idan sahna quradi. Bir xil kirish, bir xil rasm.
- Render qilinadi: 24 namuna (xonada + ajratilgan), 7 tur, materiallar, bosh sahifaning zaxira kadrlari. WebP/AVIF, telefon va kompyuter o'lchamida.
- Xonalar jonli: kiyim, kitob, savat, gilam, o'simlik. Internetdan birovning rasmini olma. Tekstura faqat CC0 yoki o'zing yasagan, manbasi `docs/LITSENZIYALAR.md`da.
- Har rasm ostida "3D tasvir". Bajarilgan ish deb ko'rsatilmaydi.

**Brauzerdagi 3D:** PBR material, muhit yorug'ligi, yumshoq soya, AO, 2 mm qirra, naqsh detal yo'nalishida.

**Dizayn.** Hozirgi ranglar (qog'oz, grafit, ko'k, terrakota, eman) qoladi, lekin jasurroq: to'liq ekranli tasvirlar, to'q terrakota ajratish sahnasi, yirik tipografika, bo'limlar har xil tuzilishda. Taqiqlanadi: bir xil kartalar qatori, binafsha gradient, stok ikonkalar, soxta fikr, soxta raqam, soxta mijoz logolari.

## 9. Har funksiya alohida oynada

Bitta oynaga tiqma. Agent team yarat, bo'lmasa subagent. Bir vaqtda ko'pi bilan 5 ta. Har biri faqat o'z papkasida.

| To'lqin | Oynalar | Natija |
|---|---|---|
| **A** | lead | Audit, shartnomalar, dizayn tizimi, menyu |
| **B** | 1 engine: mahkamlagich va turlar · 2 explode: ajratish · 3 render: Blender va material · 4 konstruktor | Yadro |
| **C** | 5 bosh sahifa · 6 katalog, namuna, material · 7 usta kabineti · 8 xona rejasi va hisobim · 9 ustalar sahifasi, `/m`, matnlar | Katta sayt |
| **D** | 10 dizayn tanqidchisi · 11 QA · egalari tuzatadi | Sifat |

Har to'lqin oxirida sayt **to'liq ishlaydigan** holatda bo'lsin. Limit yoki vaqt tugasa ham buzuq qolmasin. Topshiriq bergan oynangga shu promptning tegishli bo'limini, egalik papkasini va tayyorlik mezonini yoz: u suhbatni ko'rmaydi.

## 10. Sifat darvozasi

**Dizayn tanqidchisi** kod yozmaydi. Har sahifaning 390 va 1440 px skrinshotini **ochib ko'radi** va 10 ballik baho beradi: birinchi taassurot, tasvir sifati, ierarxiya, bo'shliq va ritm, aniqlik, o'ziga xoslik, telefon. Har bahoga dalil.
- O'rtacha **8 dan past** yoki bitta mezon **7 dan past** bo'lsa, eng zaif 3 joy egasiga qaytadi. Kamida 2, ko'pi bilan 4 aylana.
- `oldin` va `keyin` yonma-yon qo'yiladi. Farq birinchi qarashda ko'rinmasa, o'tmagan.

**QA:**
- [ ] Eski va yangi testlar, build, E2E o'tdi
- [ ] 3D, jadval, CSV va chop etishda detal va mahkamlagich soni bir xil
- [ ] Har havola, tugma va shakl bosib ko'rildi, o'lik joy yo'q
- [ ] 360, 390, 768, 1440 px; klaviatura; reduced motion; WebGL'siz
- [ ] Bosh sahifa telefonda: LCP 2,5 s dan kam, CLS 0,1 dan kam, Accessibility 95+
- [ ] "Namuna narx", "demo rejim", "3D tasvir" belgilari joyida

## 11. Tungi intizom

- Holat `docs/PROGRESS.md`da. Uzilsa, o'sha yerdan davom et.
- Bir muammoga 3 xil urinish, keyin sodda yechim va yozuv.
- Tashqi sayt ochilmasa, kutma. Pullik amal, production deploy, hisob ochish yo'q.
- Tekshirmagan narsangni "tayyor" dema.

## 12. Yakun

`docs/HISOBOT_V2.md`: qanday ochiladi, sahifalar ro'yxati, oldin/keyin rasmlar, dizayn baholari, har mezon (o'tdi / o'tmadi / tekshirilmadi), ulgurilmagan ishlar, mendan kerak narsalar. Pull request och, birlashtirma.

**Hozir boshla:** 1-bo'limdagi audit, keyin A to'lqin.
