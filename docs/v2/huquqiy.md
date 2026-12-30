# /maxfiylik va /shartlar

## Kim va nima uchun
Telefon va manzilini yozishdan oldin "bu kimga ketadi?" degan mijoz; narx va o'lchamga kim javob berishini bilmoqchi bo'lgan mijoz va usta.

Odatdagi yechim nega oddiy chiqadi:
1. Huquqiy tilda uzun matn: hech kim o'qimaydi.
2. Boshqa saytdan ko'chirilgan: dastur qilmaydigan narsa yoziladi (cookie, analitika).
3. Va'da bor, isbot yo'q.

## Uch yechim
| Yechim | Kuchi | Kamchiligi |
|---|---|---|
| A. Oddiy matn + mundarija | Yuristga qulay | O'qilmaydi |
| B. Savol-javob | Sodda | /savollar bilan bir xil qolip |
| **C. Maxfiylik: javob, ko'rsatish, keyin jadval. Shartlar: katta harfda qisqasi, yonida to'liq matni** | Bir qarashda ma'no, to'liq matn ham shu yerda | Ikkisi bir-biriga zid chiqmasligi kerak |

**Tanlandi: C.** Maxfiylikda buyurtma varag'ini to'rt odam ko'zi bilan ko'rsa bo'ladi (ko'rmaydigani qora chiziq ostida) va shu brauzerdagi saqlangan narsalar jonli o'qiladi, o'chirsa ham bo'ladi. Shartlarda saytdagi belgilarning o'zi ("demo rejim", "namuna narx", "3D tasvir") yonida ma'nosi turadi.

**Xavf:** matn kod bilan ajralib ketishi. Har qator kodga qarab yozilgan: localStorage kalitlari, rasmning kichraytirilishi, havola orqali rasm ko'rinmasligi, IP o'rniga hisoblangan belgi.

## Tayyorlik mezoni
- [x] Ikkala sahifada "Yurist tekshirsin" belgisi.
- [x] Kunlar va zazor shartnomadagi sonlardan.
- [ ] Yurist ko'rigi: `docs/SAVOLLAR.md`.

## Baholar
O'rtacha 8 va undan yuqori, hech biri 7 dan past emas, avtomatik rad yo'q: shunda sahifa o'tadi. Bahoni alohida `design-critic` qo'ygan.

| Sahifa | Aylanalar | Natija |
|---|---|---|
| /maxfiylik | 7,6 · 8,1 (rad: harflar yopishgan) · 8,1 | **8,1, o'tdi** |
| /shartlar | 7,0 · 7,6 · 8,0 | **8,0, o'tdi** |

Bahodan keyin `/maxfiylik` jadvaliga bitta qator qo'shildi: konstruktordagi yordamchi Claude yoqilganda matnni Anthropic'ka yuboradi. Kalit bo'lsa, bu tepadagi matnda ham aytiladi.
