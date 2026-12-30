# Dizayn tizimi (V2)

## Savol va tanlov

**Kim uchun?** Mijoz telefonda, 5 soniyada "bu jiddiy ustaxona" deb his qilishi kerak. Usta esa kabinetda raqamni tez topishi kerak.

**3 yechim ko'rildi:**
1. *Faqat rasmni kattalashtirish, shrift o'sha.* Tez, lekin har sahifa yana bir xil ohangda chiqadi.
2. *Klassik serif, jurnal uslubi.* Chiroyli, lekin mebel katalogiga o'xshab ketadi va o'lcham, raqamga yarashmaydi.
3. **Tanlandi: ustaxona yozuvi.** Tor, baland, qalin harf (taxta va qutilardagi trafaret yozuviga o'xshash) + oddiy Onest matn + haqiqiy chizma + bitta issiq terrakota sahna.

**Qanday buzilishi mumkin?** Tor harf hamma joyda ishlatilsa charchatadi. Shuning uchun u faqat sarlavha, o'lcham va detal raqamida.

## Shrift

- `Xonabop Display`: Sofia Sans Extra Condensed asosida (OFL). Unda `ʻ` (U+02BB) yo'q edi, `scripts/patch-display-font.py` qo'shadi. OFL sharti bo'yicha nomi o'zgartirilgan.
- `h1`, `h2` avtomatik shu shriftda. Boshqa joyda: `display` klassi.
- O'lchamlar: `text-mega` (sahifada ko'pi bilan 1 marta), `text-poster`, `text-title` (ish sahifasidagi h1), `text-head` (h2). `leading-*` va `tracking-*` qo'shma.
- Matn: Onest, kamida 16 px. Yordamchi yozuv kamida 13 px.

## Rang

| Token | Qayerda |
|---|---|
| `paper`, `paper-deep` | Asosiy fon |
| `graphite`, `graphite-deep` | Matn, to'q bo'lim, footer |
| `measure` | **Faqat** o'lcham chizig'i, detal raqami va asosiy tugma |
| `ember-*` + `ember-stage` | **Faqat** detallarga ajratish sahnasi. Sahifada ko'pi bilan 1 marta |
| `clay`, `oak`, `*-pale` | Kichik urg'u, "namuna narx", ogohlantirish |

Terrakota ustida matn: `paper` rangida, faqat `ember` va undan to'q joyda (kontrast 4,5 dan kam bo'lmasin, `ember-glow` ustiga matn qo'yilmaydi).

## Tarkiblar

`@/components/ui`: Button (`primary`, `secondary`, `quiet`, `light`, `ghost`), Field, Segmented, Slider, Sheet, RenderImage va eskilari. `@/components/site`: SiteHeader, SiteFooter. Sahifalar ro'yxati bitta: `src/lib/site-map.ts`. `ready: false` sahifa menyuda ko'rinmaydi.

`RenderImage` rasm ostiga o'zi "3D tasvir" yozadi. Render rasmi boshqa yo'l bilan qo'yilmaydi.

## Qoidalar

- Har sahifada bitta katta narsa: to'liq ekranli tasvir, 3D yoki chizma. Qolgani unga xizmat qiladi.
- Ketma-ket ikki bo'lim bir xil tuzilishda bo'lmaydi.
- `mm-paper` faqat haqiqiy chizma orqasida.
- Burchak radiusi: 4, 8, 14 px. Soya deyarli yo'q, chuqurlikni rasm beradi.
- Harakat: bir sahifada bitta uyushgan harakat. `prefers-reduced-motion`da oxirgi holat darrov ko'rinadi.

## Taqiqlanadi

Bir xil kartalar qatori, binafsha gradient, stok ikonka, emoji, soxta fikr, soxta raqam, soxta mijoz logosi, sarlavha tepasida mayda katta harfli yozuvcha, hamma narsani o'rtaga tekislash, qo'lda chizilgan taxminiy mebel.
