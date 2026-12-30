# Dvigatel: mahkamlagichlar va 7 tur (B1)

Kod: `src/lib/engine`. Oʻlcham butun mm, pul butun soʻm. Hamma son shu yerda chiqadi, AI hech narsa hisoblamaydi.

**Muhim: quyidagi sonlarning birortasini ham haqiqiy usta tasdiqlamagan** (`DEFAULT_HARDWARE_RULES.confirmed = false`). Ular odatiy mebel amaliyotidan olingan boshlangʻich qiymat. Ustaga beriladigan savollar 7-boʻlimda.

## 1. Qanday ishlaydi

1. `kinds/<tur>.ts` detallarni (`Plan.add`) va qaysi ikki detal nima bilan ulanishini (`Plan.fix`) yozadi.
2. `fasten.ts` har ulanishga mahkamlagichni aniq nuqtaga qoʻyadi. Joy band boʻlsa, chetga suradi. Hech qayerga sigʻmasa, buyurtma "joy yetmadi" sababi bilan rad etiladi: dona yashirincha tushib qolmaydi.
3. `drill.ts` teshiklarni faqat shu mahkamlagichlardan chiqaradi. Mahkamlagichsiz teshik boʻlishi mumkin emas.
4. `checks.ts` natijani **alohida** kod bilan qayta tekshiradi, `fasten.ts` ga ishonmaydi.

Oʻqlar: x oʻngga, y tepaga, z tomoshabinga. LDSP 16 mm, HDF 3 mm.

| Funksiya | Nima beradi |
|---|---|
| `buildFurniture(spec, rules?)` | detallar, mahkamlagichlar, kesish roʻyxati, xato va ogohlantirish |
| `defaultSpec(tur, oʻlcham?)` | boshlangʻich dizayn, soʻralgan oʻlchamga moslab |
| `readyKinds` | sinovdan oʻtgan turlar |
| `drillHoles`, `drillGroups` | teshiklar; bir raqamli detallarni teshik naqshi boʻyicha guruhlash |
| `interiorOf(build)` | shkaf boʻlimlari eni, tokcha balandligi (oʻzgartirishni boshlash uchun) |
| `appliancesOf(build)` | moyka, plita, duxovka, idish yuvgich, havo tortgich, televizor joyi |

## 2. Mahkamlagich qoidalari

Usta kabinetida oʻzgartirsa boʻladigan sonlar **qalin**. Oʻzgarsa, dona soni ham oʻzgaradi (sinov bor).

| Nima | Qoida | Nega |
|---|---|---|
| Konfirmat 7×50 | Tashqi yon devorga; chetdan **50 mm**, orasi **300 mm** gacha, kamida **2** | LDSP burchagini eng oddiy va kuchli ulash |
| Eksentrik (minifiks) | Boshi koʻrinadigan joyda konfirmat oʻrniga: ustki qoplama, stol usti, oraliq devor | Yuzada vint boshi koʻrinmaydi |
| Shkant 8×30 | Uzunligi **250 mm** dan katta ulanishda **2** ta | Detalni joyiga toʻgʻrilaydi, burilishdan saqlaydi |
| Tokcha tutgich Ø5 | Tokchaga **4** ta, eni **900 mm** dan oshsa 6 ta; 7 mm devorda, 9 mm tashqarida | Tokcha olinadi |
| Petlya 35 mm | Boʻyi **900** gacha 2, **1600** gacha 3, **2000** gacha 4, undan baland 5; **22 kg** dan ogʻir eshikka yana 1 | Eshik osilib qolmasin |
| Petlya joyi | Kosacha markazi eshik chetidan 22,5 mm, plastina devor chetidan 37 mm | Koʻp ishlab chiqaruvchining umumiy oʻlchami |
| Tortma relsi | Juftiga **12** vint, balandligi 45 mm, har yonda 13 mm joy, uzunligi 250–600 mm, 50 mm qadam | Oddiy teleskopik rels |
| Tutqich | Teshiklar orasi 128 mm, **2** vint; tortmada M4×40, chunki ikki taxtadan oʻtadi | |
| Shtanga | **2** tutgich, har biriga **2** vint | |
| HDF orqa | Mix 2×25, orasi **150 mm** | Karkasni qiyshayishdan saqlaydi |
| Oyoq | Orasi **800 mm** gacha, har biriga **4** vint, boʻyi 100 mm | |
| Devor burchagi | Boʻyi **1200 mm** dan baland yoki osma mebelga; orasi **900 mm**, kamida **2** | Agʻdarilish bolalar uchun xavfli |
| Bogʻlovchi bolt | Yonma-yon ikki karkasga **4** ta | |
| Stol usti vinti | Har tortqiga **2** ta, pastdan | Yuzada iz qolmaydi |
| Taxta vinti 4×30 | Tortma old paneli va ichki devoriga **4** ta | |

Dvigatelning oʻz cheklovlari:
- Ikki teshik orasida kamida 2 mm yogʻoch, ulanish chetidan kamida 8 mm.
- Bitta oraliq devorga ikki eshik osilsa, oʻng eshik petlyasi 16 mm tepada: plastina vintlari uchrashmaydi.
- 90 mm ga bittadan koʻp devor burchagi qoʻyilmaydi, tor shkafchada qoida soni kamayadi, lekin 2 tadan kam boʻlmaydi.
- Devor burchagi HDF ichida turadi, devor vinti HDF dan oʻtadi. Devorning oʻzi (gʻisht, gipsokarton) hisobga olinmagan: dyubelni usta tanlaydi.

Shkaf narxida petlya, rels, tutqich, shtanga soni V1 bilan bir xil, narx oʻzgarmagan (sinov V1 natijasining izi bilan solishtiradi). Yangi turlarda oyoq va devor burchagi `fittings` qatorida. Shkafning devor burchagi roʻyxatda bor, **narxga qoʻshilmagan**: qoʻshilsa V1 narxi oʻzgarardi.

## 3. Bir raqam, har xil teshik

Bir raqamli detallar oʻlchami bir xil, teshigi esa farq qilishi mumkin: chap va oʻng yon devor, chap va oʻng eshik, konfirmatli va eksentrikli oraliq devor. Nima qilingan: raqam **boʻlinmadi**, chunki list kesishda detal bir xil. `drillGroups(build, partIds)` ularni guruhlaydi:
- bir xil teshik: bitta chizma;
- koʻzgu nusxa: oʻsha chizma, "ters" belgisi bilan;
- boshqa naqsh: alohida guruh, alohida chizma kerak.

Boshlangʻich dizaynlarda bir nechta guruhli raqamlar: shkaf 14 tadan 3, kiyim xonasi 13 dan 1, komod 14 dan 2, TV 14 dan 2, kitob javoni 10 dan 2, stol 17 dan 3, oshxona 46 dan 6. Chizma har guruhni alohida koʻrsatishi shart, aks holda usta notoʻgʻri teshadi.

## 4. Turlar

Umumiy: 2 730 mm dan keng mebel ikki yoki undan koʻp karkasdan yasaladi va boltlanadi (list uzunligi 2 750 mm). Ustun ichi 200–1 200 mm. Eshik 600 mm dan keng boʻlsa ikkita. Tokcha 800 mm dan uzun boʻlsa "egilishi mumkin" ogohlantirishi. Jabhalar orasi 3 mm.

| Tur | Oʻziga xos qoida | Rad etiladi, agar |
|---|---|---|
| Shkaf | V1 dagidek. `interior`: boʻlim eni, tokcha balandligi, tortma soni qoʻlda | boʻlimlar yigʻindisi ichki enga teng emas; tokchalar orasi 100 mm dan, shtanga joyi 400 mm dan kam |
| Kiyim xonasi | Eshiksiz shkaf, 4 metrgacha | ustun tor yoki keng |
| Komod, tumba | Ustki taxta yonlarni yopadi, jabhalar bir tekis | tortma qutisi 60 mm dan past yoki jabhasi 400 mm dan baland |
| TV zona | Pastki tumba, ustida tokcha qutisi (220×220) yoki shkafcha (350×300). Osma tumba poldan 150 mm | televizor tumbadan keng yoki boʻyga sigʻmaydi; tumba tanasi 150 mm dan (eshik bilan 190 mm dan) past |
| Kitob javoni | Eshik ustidagi yoki 1 600 mm dan baland javonning oʻrta tokchasi vint bilan qotiriladi: yonlar qorin tashlamaydi | qator 150 mm dan past |
| Yozuv stoli | Tizzaga kamida 500 mm. 1 400 mm dan keng boʻshliqqa oʻrta tayanch. Ustki javon 600×250 | tizzaga joy yetmaydi |
| Oshxona | 5-boʻlim | 5-boʻlim |

Rad javobida har doim sabab va **ishlaydigan** maslahat bor. Komod, kitob javoni, TV va stolda maslahatdagi son qayta hisoblab koʻrilgan (sinov bor), qolganlarida faqat matn borligi tekshirilgan.

`checkFit`: yotqizib yigʻiladigan mebel (shkaf, kiyim xonasi, komod, kitob javoni) tik turgʻizilganda shiftga tegmasligi tekshiriladi. Oshxona, TV va stolga bu kerak emas. Ustki javonli stolning boʻyiga 600 mm qoʻshiladi.

## 5. Oshxona

Faqat toʻgʻri qator. Pastda oyoqli modullar, oldida tsokol, orqada quvur uchun 40 mm. Stol usti 38 mm, alohida material, listga joylanmaydi. Ustki qator stol ustidan 560 mm tepada, burchaklar bilan osiladi.

- **Moyka va plita**: moduli kamida 400 mm. Ustki tortqilar qirrasi bilan turadi, kesikka xalaqit bermaydi. Kesik oʻlchami `appliancesOf` da, **taxminiy**: aniq oʻlcham sotib olingan texnika pasportidan olinadi.
- **Duxovka**: moduli aynan 600 mm, stol usti kamida 846 mm balandlikda.
- **Idish yuvgich**: 450 yoki 600 mm boʻsh joy, shkafsiz va jabhasiz. Qator chetida turgan boʻlsa, stol ustini ushlaydigan 16 mm taxta qoʻshiladi, joy 466 yoki 616 mm.
- **Havo tortgich**: shkafchasi 150 mm kalta, moduli kamida 500 mm.
- Eng tor shkafcha 170 mm (toʻrt oyoq sigʻishi uchun).
- Ogohlantirish: plita moykaga yopishgan; havo tortgich plita ustida emas.
- Hali yoʻq: burchakli oshxona, devor paneli (fartuk), penal, gaz ballon, integratsiya qilingan texnika jabhasi. Texnikaning oʻzi narxga kirmaydi.

## 6. Sinov natijalari

Har yangi tur uchun 10 000 tasodifiy buyurtma, xato 0. Har qabul qilingan buyurtmada tekshiriladi: tashqi oʻlcham aniq; detallar kesishmaydi va hech biri havoda emas; listga sigʻadi; `qty === places.length`; mahkamlagich ikki turli haqiqiy narsaga tegadi; uchi yuzadan chiqmaydi; teshiklar uchrashmaydi; petlya, rels, tutgich boshqa detalga urilmaydi. Shkafda shu tekshiruvlar `hardware.random.test.ts` da, V1 sinovlari oʻzgartirilmagan.

Yana har tur uchun: 800 buyurtma tasodifiy usta qoidasi bilan, 60 buyurtma narx, kesish va raqamlash bilan, eng kichik va eng katta oʻlchamda boshlangʻich dizayn, buzuq maʼlumot, teshiklari bilan 20 ms dan tez.

Bilib qoʻyish kerak:
- Juda gʻalati usta qoidasida (masalan 175 mm shkafcha oyogʻiga 6 vint) buyurtmalarning 2 foizigacha "joy yetmadi" deb rad etiladi. Boshlangʻich qoidalarda bunday rad yoʻq.
- Mustahkamlik hisoblanmaydi: tokcha egilishi, osma shkaf yuki, petlya ogʻirligi faqat yuqoridagi oddiy qoidalar bilan cheklangan.

## 7. Ustadan soʻraladi

1. Konfirmat 7×50 va 300 mm oraliq toʻgʻrimi? Oraliq devorga konfirmat boshi koʻrinsa ham maylimi?
2. Eksentrik qoʻyasizmi yoki hammasi konfirmatmi? Koʻrinadigan boshga qopqoq yopasizmi?
3. Petlya soni qaysi boʻydan oshganda koʻpayadi? 5 ta petlyali eshik yasaysizmi?
4. Relslar qaysi uzunliklarda sotiladi, yonida 13 mm yetadimi? 45 mm balandlikdagisi bormi?
5. Oshxona oyogʻi 100 mm mi, tsokol qisqichi bilanmi?
6. Osma shkafga oddiy burchak yetadimi yoki ilgich-reyka (navesnoy) kerakmi? 560 mm oraliq odatiymi?
7. Stol usti 38 mm mi, 28 mm mi? Uzunligi 4 metr bittada keladimi?
8. HDF orqani mix bilanmi, vint bilanmi, yoki pazgami?
9. Tortma old paneli balandligi eng koʻpi 400 mm toʻgʻrimi?
10. Televizor tumbasi devorga osilsa, qaysi mahkamlagich va eng katta yuk qancha?
11. Shkafning devor burchagi alohida pul boʻlsinmi?
12. Yozuv stoli ustki taxtasi 16 mm yetadimi yoki 32 mm (ikki qavat) kerakmi?
