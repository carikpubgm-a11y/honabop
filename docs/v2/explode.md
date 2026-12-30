# Detallarga ajratish va chizmalar (B2)

## 1. Foydalanuvchi va maqsad

- **Mijoz** telefonda: "Shu shkaf nimadan yasalgan?" Surgichni suradi, mebel ajraladi, detal bosiladi, oʻlchami chiqadi. Maqsad: ishonch.
- **Usta** ustaxonada: "8-raqam qaysi list, qanday kesiladi, nechta teshik, nima bilan mahkamlanadi?" Maqsad: qogʻozni chop etib, xatosiz kesish va yigʻish.

## 2. Nega hozir oddiy (3 sabab)

1. V1 da mebel faqat butun koʻrinadi (`docs/v2/oldin/demo-desktop.jpg`): ichidagi mehnat koʻrinmaydi.
2. Usta jadvalni oladi, lekin raqamni joyi bilan bogʻlaydigan rasm yoʻq (`oldin/usta-buyurtma-*`): "Tokcha 10 ta" qayerga borishini oʻzi topadi.
3. Mahkamlagich faqat narx uchun bitta qator: nechta konfirmat, qayerga, hech qayerda yoʻq.

## 3. Uchta yechim

| Yechim | Kuchli | Zaif |
|---|---|---|
| A. Tayyor animatsiya (video yoki kadrlar) | Eng chiroyli, telefonda yengil | Har buyurtma har xil: bosib boʻlmaydi, oʻlcham bilan bogʻlanmaydi |
| B. Markazdan har tomonga sochish | Bir necha qator kod | Detallar bir-birini teshib oʻtadi, yigʻish tartibi koʻrinmaydi, chizmada raqam sigʻmaydi |
| **C. Yigʻish oʻqi boʻyicha qatlamlar** | Har detal real yoʻlidan chiqadi, orqaga aynan teskari, 3D, Blender va chizma bitta rejadan | Har detal nomiga qoida kerak, yangi turda sinov shart |

## 4. Tanlov: C

`explode()` har detal va mahkamlagichga bitta vektor va vaqt oraligʻi beradi. Yon devor va oraliq devorlar eniga ochiladi, tepasi yuqoriga, tagi pastga, orqa devor orqaga, tokcha, tortma va eshik oldinga chiqadi. Tortma oʻzi ham qutiga ajraladi. Mahkamlagich oʻzi kirgan teshik oʻqi boʻylab chiqadi va shu detal bilan birga yuradi.

**Qanday buzilishi mumkin:**
- Yangi turda detal boshqasiga uriladi. Himoya: `explode()` oʻzi yoʻl boʻylab tekshiradi, urilsa ikki detalning vaqtini tenglashtiradi; sinovda har buyurtma.
- Eshiklar ichini toʻsadi. Himoya: eshik uzoqroq chiqadi, raqam faqat koʻrinadigan joyga qoʻyiladi (sinovda mustaqil nur bilan tekshiriladi).
- Minglab mahkamlagich telefonni qiynaydi. Himoya: bir turdagi hamma dona bitta chizish buyrugʻi.

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/B2-explode.md` dagi roʻyxat. Natijalar shu faylning oxirida.
