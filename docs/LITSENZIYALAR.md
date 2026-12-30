# Tasvir, tekstura va shriftlar manbasi

Saytdagi hech bir rasm yoki 3D model internetdan olinmagan. Birovning surati, HDRI'si yoki tayyor modeli ishlatilmagan.

## Teksturalar (`public/textures`, Blender uchun `scripts/render/.cache/textures`)

Hammasini `scripts/render/textures.py` shovqin va formuladan chizadi (yil halqalari, tola, teshikcha). Bir xil urugʻ (seed), bir xil piksel. Mualliflik loyihaniki.

| Fayl | Nima | Qayerda |
|---|---|---|
| `ldsp-oak`, `mdf-film-oak`, `veneer-oak`, `worktop-oak` | Eman naqshi, 620 × 2600 mm takror | Brauzer va Blender |
| `ldsp-oak-height` | Yogʻoch relyefi | Brauzer va Blender |
| `worktop-stone` | Tosh naqshi, 900 mm | Brauzer va Blender |
| `chipboard` | LDSP kesimi, 260 mm | Brauzer va Blender |
| `floor-oak`, `walnut`, `linen`, `plaster`, `concrete` | Xona poli, mato, devor | Faqat Blender |

## Render qilingan rasmlar (`public/render`)

- Mebel: `src/lib/engine` qaytargan detal va mahkamlagichlar, `src/lib/scene` orqali.
- Xona va buyumlar (kiyim, kitob, savat, gul, chiroq, gilam): `scripts/render/xb` da kod bilan modellangan.
- Ramkadagi suratlar: kod chizgan oddiy shakllar.
- Dastur: Blender 5.3 (`bpy`), Cycles. Blender GPL, lekin u bilan yasalgan rasm muallifniki: https://www.blender.org/about/license/
- Shovqinni tozalash: Intel Open Image Denoise (Apache 2.0), Blender ichida.
- Har rasm ostida "3D tasvir" yozuvi turadi.

## Shriftlar (`src/fonts`)

| Shrift | Litsenziya | Fayl |
|---|---|---|
| Onest | SIL Open Font License 1.1 | `src/fonts/OFL.txt` |
| Xonabop Display (Sofia Sans Extra Condensed asosida, `ʻ` qoʻshilgan, nomi oʻzgartirilgan) | SIL Open Font License 1.1 | `src/fonts/OFL-display.txt` |

## Namuna rasmlar

`docs/v2/namuna/1-kayfiyat.png` birovning mahsuloti: faqat yorugʻlik uchun namuna, saytda ishlatilmaydi.
