# D to'lqin: tuzatishlar ro'yxati

Har qism egasi: modulni qilgan oyna. Baho `design-critic` niki, muallifniki emas.

## Detallarga ajratish (B2). Mustaqil baho 2026-12-30: 7,3, O'TMADI

Birinchi taassurot 8, tasvir 7, ierarxiya 8, ritm 7, aniqlik 7, o'ziga xoslik 8, telefon 6.

1. **Telefon sahnasi.** "3D tasvir" yozuvi yo'q (avtomatik yiqilish). "Mahkamlagich" bo'limida shtanga yo'qoladi, C belgisi bo'sh joyni ko'rsatadi. Tortmalar raqamsiz: kamida 8, 11, 12 chiqsin. Tanlanganda kamera yaqinlashsin. Sahna balandroq yoki to'liq ekran tugmasi.
2. **Yig'ish tartibi.** Shu qadamning detal va mahkamlagichlariga 3D'da raqam va harf (hozir umuman yo'q). Yangi detal ajralib tursin, qayerga kirishi chiziq bilan. Kamera qadamga yaqinlashsin. 1-qadam matni ikki marta yozilgan.
3. **Mahkamlagich va oq panellar.** Petlya, rels, vint metall ko'rinsin, shakli tanilsin. "Mahkamlagich" bo'limida panellar xiralashsin. Oq panelga yumshoq soya va qirra yorug'ligi, kulrang kontur kamaysin.
4. **Aniqlik.** 3-raqam va H chizig'i eshik va tortmani kesib o'tadi. 11-raqam tutqichni yopgan. C va D ustma-ust. Ikkita "Tutqich vinti" farqlanmaydi: "eshik uchun", "tortma uchun". Kesish va tayyor o'lcham 712 × 559 bir xil, kromka 0,4 mm: "0,4 mm hisobga olinmaydi" deb yozilsin (`docs/DECISIONS.md`).

Keyingi bahoda qo'shimcha rasmlar: surgich 0%, bitta mahkamlagich tanlangan, tortma qutisi qadami, chop etish.

Konstruktordagi "Detallar" ko'rinishi ham shu sahnani ishlatadi (7,7, o'tmadi). Qo'shimcha:

5. Kichik telefonda (oshxona, 360 × 640) tanlangan mahkamlagich belgisi ko'rinmay qolishi mumkin. Oshxona u yerda juda mayda.
6. Eshiklar 1-bo'limni to'sadi: eshiklar yon tomonga yoki uzoqroqqa ketsin. Ikki detal hali ham bir-birini kesmasligi testda qoladi.
7. Detal chizmasida teshik turlariga izoh (qaysi belgi nima va diametri). "2 300" va "2300" bir xil yozilsin. Xira belgilar kontrasti oshsin.
8. `src/lib/drawing` dagi old ko'rinish chizmasida tutqichlar yo'q, ro'yxat esa ularni sanaydi (C6 topdi).

## Katalog (C6)

`/namunalar` 7,6 va `/materiallar` 7,4 da o'tmadi, keyin o'zgartirildi, lekin qayta baholanmagan. B3 rasmlari qo'shilgach qayta baholanadi.
