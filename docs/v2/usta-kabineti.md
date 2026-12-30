# Usta kabineti (C7)

## 1. Foydalanuvchi va maqsad

- **Usta** ustaxonada, telefonda, qoʻli band. Kabinetni ochadi va 3 soniyada biladi: *hozir nima qilishim kerak?* Bitta katta tugma bilan bajaradi.
- **Usta** kechqurun kompyuterda: buyurtmalarni suradi, birga kesadi, chizmalarni chop etadi, oy hisobini koʻradi.
- **Sayt egasi** `/admin` da: kim demo soʻradi, qaysi ustalar bor.

## 2. Hozir nega oddiy (`docs/v2/oldin/usta-*`)

1. `usta-desktop`: bitta qator va ekranning 70 foizi boʻsh. Buyurtma yozuv, mebelning oʻzi koʻrinmaydi.
2. Kabinet savolga javob bermaydi: nima kechikyapti, bugun kim kutyapti, nima kesishga tayyor. Usta har buyurtmani ochib qidiradi.
3. `usta-kesish`: atxot "%" bilan tugaydi. Haqiqiy ustaxonada qolgan boʻlak tashlanmaydi, keyingi ishga ketadi.

## 3. Uchta yechim

| Yechim | Kuchli | Zaif |
|---|---|---|
| A. Boshqaruv paneli: sonli kartalar va grafiklar | Tanish, tez yasaladi | Usta grafikka emas, ishga keladi. Bir xil kartalar qatori taqiqlangan |
| B. Suhbatga oʻxshash lenta: "X-1002 yangi", "bugun oʻlchash" | Telefonda oʻqish oson | Hamma ishni bir qarashda koʻrib boʻlmaydi, kompyuterda boʻsh |
| **C. Ustaxona sexi.** Hamma ish bitta polda, **bitta masshtabda** turibdi: har mebel oʻz detallaridan chizilgan. Ostida ishlar navbati, har biri bitta tugma bilan | Usta buyurtmani raqamidan emas, koʻrinishidan taniydi. Hech kimda yoʻq koʻrinish, bezak emas: kattaligi haqiqiy | Koʻp buyurtmada uzun: yonga suriladi. Chizma tez boʻlishi kerak |

## 4. Tanlov: C

Bitta gʻoya hamma joyda takrorlanadi: **buyurtma = mebelning oʻzi, bir xil masshtabda.** Ish stolida sex poli, taxtada kichik mebel, kalendarda kerak boʻlgan kunida turadi, mijozda uning mebellari qatori. Rasm qoʻlda chizilmaydi: `build.parts` dan.

**Menyu:** kompyuterda chapda 3 guruh (ish, hisob, doʻkon). Telefonda pastda 5 ta katta tugma, bosh barmoq yetadigan joyda.

**Nima buzilishi mumkin:**
- Koʻp buyurtma (50+): SVG ogʻirlashadi. Himoya: sexda faqat tugamagan ishlar, taxtaning oxirgi ustuni 12 tadan keyin yigʻiladi.
- Taxtada ikki oyna: biri eskirgan holatdan suradi. Himoya: surishdan oldin buyurtma qayta oʻqiladi, holati oʻzgargan boʻlsa surilmaydi va aytiladi.
- Qoldiq rejada chiroyli, arrada chiqmaydi. Himoya: qoldiq faqat boshidan oxirigacha toʻgʻri kesim bilan ajraladigan toʻrtburchak; har joylash tasodifiy test bilan tekshiriladi.
- Hisobot bilan buyurtmalar ajralib ketadi. Himoya: hisobot oʻzi hech narsa saqlamaydi, buyurtmalardan qayta hisoblaydi.

## 5. Tayyorlik mezoni

`docs/v2/topshiriq/C7-usta-kabineti.md` dagi roʻyxat. Natijalar shu faylning oxirida.

## 6. Maket baholari (`design-critic`)

Har doirada bitta mustaqil tanqidchi hamma rasmni ochib koʻrgan. Oʻtish sharti: oʻrtacha 8 va undan yuqori, 7 dan past ball yoʻq.

| Ekran | 1-doira | 2-doira | 3-doira | 4-doira |
|---|---|---|---|---|
| Bosh stol (toʻliq va boʻsh) | 7,7 | **8,3 oʻtdi** | | |
| Taxta | 6,9 | 7,9 | **8,0 oʻtdi** | |
| Buyurtma | 7,3 | 7,7 | 7,9 | **8,0 oʻtdi** |
| Birga kesish | 7,1 | 7,6 | **8,0 oʻtdi** | |
| Kalendar | 6,7 | 7,7 | 7,9 | **8,0 oʻtdi** |

Doiralarda eng koʻp oʻzgargan joylar:
- Telefonda taxta: yonga suriladigan ustunlar oʻrniga olti bosqich tugmasi va bitta toʻliq enli ustun.
- Kesishda bir xil raqam ikki buyurtmada takrorlanardi: endi har buyurtmaning harfi va rangi bor (A1, B1).
- Hamma son engine'dan chiqadi va ekranda oʻzaro teng: detal, mahkamlagich, list, narx.

Ishda tuzatiladi (tanqidchi aytgan): “Yana N ta list” soni, telefonda asosiy tugma pastda qotib turadi, kalendarda tashrif yonida buyurtma raqami.
