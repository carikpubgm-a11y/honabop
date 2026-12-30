# Qolgan sahifalar: jahon namunalari bilan solishtirish

2026-12-30. Qaralgan holat: `feat/v2` + PR #14 + PR #15, 1440 va 390.

## Hamma sahifaga

### 1. O'lcham ikki xil yozilyapti · MUHIM
"2 300" ko'rinishi kelishilgan. Lekin "1800 × 2300 × 600" shu joylarda qolgan: `konstruktor/Constructor.tsx:114`, `konstruktor/sheets.tsx:169`, `hisobim/logic.ts:44`, `hisobim/Rooms.tsx:85`, `xona/panels.tsx:22, 24, 235`, `xona/PrintSheet.tsx:65, 107`, `xona/Stage.tsx:152`, namuna sahifasidagi detallar jadvali. Hammasi `formatNumber` orqali. Yozish maydonida bo'shliqsiz qolishi mumkin.

## Hisobim

### 2. Buyurtma birinchi tursin · MUHIM
- **Andoza:** kabinetga qaytgan odam buyurtmasini tekshirgani kiradi (umumiy tajriba, alohida ochib ko'rilmadi).
- **Bizda:** buyurtma bor bo'lsa ham sahifa "Nimadan boshlaymiz?" bilan ochiladi, buyurtma ikkinchi ekranda. Telefonda undan ham pastda.
- **O'zgarsin:** buyurtma bo'lsa, "Buyurtmalarim" birinchi, sarlavha holatni aytsin: "X-1001: yuborildi". Hech narsa bo'lmasa, hozirgidek.

## Usta kabineti

### 3. "Bugun" sahnasi bo'sh ko'rinadi · O'zimizniki
- **Ularda:** Katana ish ro'yxatini darrov jadval qilib ochadi: nima, qachongacha, holati.
- **Bizda:** ekranning 70 foizi qorong'i sahna, 1 buyurtma bo'lsa bitta shkaf chapda, qolgani bo'sh. Kerakli ish (Qabul qilish) pastda.
- **O'zgarsin:** buyurtma 3 tadan kam bo'lsa sahna balandligi yarmiga tushsin, "Navbatdagi ishlar" birinchi ekranda to'liq ko'rinsin. Sahnaning o'zi qoladi: 4-5 buyurtmada u chiroyli va foydali.

### 4. Kesish
CutList Optimizer va OptiCutter arra izi, chetini kesish va naqsh yo'nalishini natija yonida ko'rsatadi. Bizda ham bor (`maker/cutting-plan.tsx:27`). Tegilmaydi.

### 5. Doska
Olti ustun va "keyingi bosqich" tugmasi andozaga mos (Katana ham bosqichlar bilan). Tegilmaydi.

## Xona rejasi

### 6. Boshlash
- **Ularda:** Planner 5D: 2D va 3D almashtirgich tepada o'rtada, chapda rasmli kutubxona, qaytarish. Boshlashda tayyor xona namunalari ham bor.
- **Bizda:** almashtirgich, kutubxona, qaytarish, o'lcham chiziqlari va eshik yoyi bor. Andozaga mos.
- **O'zgarsin:** "Tayyor xonada ko'rish" havolasi mayda va kutubxona ostida. Xona bo'sh turganda rejaning ustida ko'rinsin: "Bo'sh xona. Mebel tanlang yoki tayyor xonadan boshlang".

## Matnli sahifalar

### 7. `/savollar`: qidiruv
- **Ularda:** Tylko yordam sahifasida oddiy qidiruv maydoni va mavzular.
- **Bizda:** qidiruvga katta kulrang "narx" so'zi yozilgan: yozilgan matnga o'xshaydi, maydon ekani bilinmaydi. **O'zimizniki.**
- **O'zgarsin:** chegarali oddiy maydon, ichida "Masalan: narx". O'lchami 20-24 px. Mavzular va rasmli javoblar qoladi.

### 8. `/aloqa`
Stol ustidagi rasm chiroyli, lekin o'rtadagi qog'oz ustidagi yozuv uch tugmadan iborat. Telefon va manzil kelganda ular **birinchi** tursin, tugmalar ostida. Hozir hech narsa va'da qilinmagani to'g'ri.

### 9. `/olchash`
Eng kuchli sahifalardan biri: uch joydan o'lchash rasm ustida, egilgan ruletka, eshik yo'li. Unga konstruktordan havola kerak ([konstruktor.md](konstruktor.md), 2-band). Boshqa o'zgarish yo'q.

### 10. `/ustalar`
"15 list emas, 12 list" aniq va hisoblangan foyda. Tegilmaydi.
