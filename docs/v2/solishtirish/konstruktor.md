# Konstruktor: jahon namunalari bilan solishtirish

2026-12-30. Qaralgan holat: `feat/v2` (e3ca81f dan keyin), `/konstruktor` va `/konstruktor/shkaf`, to'rt ko'rinish, 1440 va 390.

## Xulosa
Bu sahifa namunalardan ortda emas: ichini sudrash, har bo'lim o'lchami, qaytarish tugmasi, doim ko'rinadigan narx bor. Yangi `/konstruktor` (7 tur rasmi) ham to'g'ri andozada. Muammo **nomlarda**: odam material va rangni qayerdan topishni bilmaydi.

## Tuzatishlar, muhimidan boshlab

### 1. "Tayyor" yorlig'i ichida material turibdi · MUHIM · O'zimizniki
- **Ularda:** [Tylko](https://tylko.com/en-ot/furniture/wardrobe/251446,w,) da ikkita yorliq: shakli va vazifasi (Form, Function). [Pickawood](https://www.pickawood.com/eu/configurator) da raqamli qadamlar: o'lcham, material, moslash, ustunlar, ichi. Nom **nimani o'zgartirishni** aytadi.
- **Bizda:** "Tayyor, Ichi, O'lchamlar, Detallar". Yuza va byudjet "Tayyor"da. "Tayyor" so'zi "ish tugadi" degandek eshitiladi va birinchi turadi.
- **O'zgarsin:** "Tayyor" → **"Ko'rinishi"**. To'rt ko'rinish o'z joyida qoladi (V2, 7-bo'lim talabi), faqat nomi o'zgaradi. Usta va mijoz birinchi qaraganda yuza shu yerda ekanini biladi.

### 2. O'lchash yo'riqnomasi · MUHIM
- **Ularda:** Tylko o'lcham surgichlari ostiga "Joyni o'lchashga tayyormisiz? Yo'riqnomani ko'ring" deb yozadi.
- **Bizda:** yaxshi `/olchash` sahifasi bor, lekin konstruktorda unga **bitta ham havola yo'q** (`src/features/konstruktor` da `olchash` so'zi uchramaydi).
- **O'zgarsin:** "O'lchamlar"da uch surgichdan keyin va uch katta raqam yonida "Qanday o'lchayman?" havolasi. Yangi oynada ochilsin yoki pastdan chiqsin, chizilgan mebel yo'qolmasin.

### 3. Odam bo'yi bilan taqqoslash
- **Ularda:** Tylko mebel yonida odam siluetini ko'rsatadi: 237 sm qanchalik baland ekani darrov bilinadi.
- **Bizda:** gul va gilam bor, ularning o'lchamini hech kim bilmaydi.
- **O'zgarsin:** "O'lchamlar" ko'rinishida och kulrang odam silueti, tagida "1 700 mm". Boshqa ko'rinishlarda yo'q. Siluet o'zimiz chizgan bo'lsin.

### 4. Rang doirachalari chalg'itadi · O'zimizniki
- **Ularda:** doiracha doim mebelning rangi (Tylko: tashqi rang, ichki rang).
- **Bizda:** rasm pastidagi 5 doiracha **xona devorini** o'zgartiradi. Nomi faqat ekran o'quvchi dastur uchun yozilgan. Odam shkaf rangi deb bosadi.
- **O'zgarsin:** yonida ko'rinadigan "Xona" so'zi, yoki telefondagidek bitta "Xona" tugmasi ichida. Mebel yuzasi esa o'ng panelda haqiqiy material rasmi bilan (keyingi band).

### 5. Material kichik chizma emas, yuzaning o'zi bo'lsin
- **Ularda:** Tylko rang doirachasi, Pickawood material rasmi.
- **Bizda:** uch kichik shkaf chizmasi: "Oq", "Yog'och naqshli", "Ochiq, eshiksiz". Uchinchisi material emas, eshigi yo'q shkaf. Uch rasm orasida yuza deyarli ko'rinmaydi.
- **O'zgarsin:** `public/render/material-*` rasmlari. "Ochiq, eshiksiz" narx uchun shu guruhda qolsa ham, qolgan ikkitasidan chiziq bilan ajralsin va tagida "eshigi yo'q" deb yozilsin.

### 6. Yordamchi asosiy tugmadan kuchli ko'rinadi · O'zimizniki
- **Bizda:** "Yig'ib ber" va telefondagi "Yordamchi" qora to'ldirilgan. Ekranda "Buyurtma berish" bilan ikkita kuchli tugma turadi.
- **O'zgarsin:** yordamchi oq fonli, chegarali ikkinchi darajali tugma bo'lsin. O'zi qoladi: V2 so'ragan.

### 7. Mayda
- `/konstruktor/shkaf` da raqam "1800", ro'yxatda "1 768". Bir xil bo'lsin ([qolganlari.md](qolganlari.md), 1-band).
- Uch o'lcham "O'lchamlar"dan boshqa hamma ko'rinishda ham turadi. Bu yaxshi, qoldiring.
- Material tanlovi yonida "Yuzalarni solishtirish" havolasi `/materiallar` ga: Tylko shu joyda "Tanlolmayapsizmi?" deb namuna buyurtma qildiradi. Bizda namuna yuborish yo'q, shuning uchun faqat solishtirish.

## `/konstruktor` (yangi sahifa)
Andoza to'g'ri: IKEA va Pickawood ham turlar rasmidan boshlaydi, "tayyor namunadan boshlash" havolasi ham IKEA'dagidek. Ikki taklif:
- Rasm ostida eni chegarasidan tashqari "3 978 872 so'mdan" va `namuna narx`: katalogdagi bilan bir manbadan.
- Sarlavha "Nimadan boshlaymiz?" `/hisobim` da ham bor. Bu yerda "Nima yig'amiz?" qolsin: bosh sahifadagi bo'lim nomi bilan bir xil bo'ladi.

## Tegilmaydi
Ichini sudrash, "−" va "+" tugmalari, qaytarish, pastda qotib turgan narx va tugma, o'lcham chiziqlari, terrakota sahna.
