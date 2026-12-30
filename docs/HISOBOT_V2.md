# Xonabop V2: hisobot

QORALAMA: yakuniy sonlar D to'lqindan keyin yoziladi.

## Qanday ochiladi

Node.js 22 yoki yangirog'i kerak.

```
git clone -b feat/v2 https://github.com/carikpubgm-a11y/honabop.git xonabop
cd xonabop
npm ci
npm run build
npm start
```

Mac'da papka allaqachon bor bo'lsa: `cd ~/Desktop/honabop && git fetch && git switch feat/v2 && npm ci && npm run build && npm start`. Keyin `http://localhost:3000`.

## Sahifalar

| Manzil | Nima |
|---|---|
| `/` | Bosh sahifa: bitta shkafning hikoyasi, bo'sh devordan xonadagi mebelgacha |
| `/katalog`, `/katalog/[tur]` | 7 tur mebel, filtr, narxi bilan |
| `/namunalar`, `/namunalar/[nom]` | 27 namuna: xonada, aylantirib, qismlarga ajratib |
| `/materiallar` | Materiallar, ikkitasini yonma-yon solishtirish |
| `/konstruktor`, `/konstruktor/[tur]` | Mebelni o'zi yig'ish: old ko'rinish, 3D, xona, "Detallar" |
| `/xona` | Xona rejasi: bir nechta mebel, tepadan va 3D, A4 |
| `/hisobim` | Saqlangan dizaynlar, solishtirish, buyurtma holati |
| `/olchash`, `/savollar`, `/aloqa`, `/maxfiylik`, `/shartlar` | O'lchash varag'i, savollar, aloqa, huquqiy matnlar |
| `/ustalar`, `/m/[usta]` | Ustalar uchun sahifa va usta do'koni |
| `/usta` va ichidagilar | "Bugun", buyurtma, A4 hujjatlar, kesish, narxlar, hisobot |
| `/demo`, `/b/[havola]` | Eski buyurtma yo'li va buyurtma holati (saqlangan) |

Avval `/konstruktor/shkaf` da buyurtma bering, keyin o'sha brauzerda `/usta` ni oching.
