# Render: fotodek tasvirlar va materiallar

## 1. Kim va nimaga erishadi
Mijoz namunani telefonda ko'radi va 3 soniyada "shu mening xonamda ham turishi mumkin" deydi. Usta ajratilgan rasmni ko'rib "bu haqiqiy detallar" deb ishonadi.

## 2. Hozir nega oddiy (skrinshotlarga qarab)
1. `oldin/demo-desktop`: shkaf bo'shliqda turadi: xona, buyum, odam izi yo'q.
2. Yog'och 512 × 1024 naqshi bir xil to'lqin: har eshikda bir xil takrorlanadi, tolasi va teshikchasi yo'q.
3. Yorug'lik hamma tomondan bir xil: soya va qirra yaltirashi ko'rinmaydi, material bir-biridan ajralmaydi.

## 3. Uch yechim
| Yechim | Kuchli | Zaif |
|---|---|---|
| Studiya: hamma mebel bitta oq fonda | Tez, shovqinsiz, bir xil | Yana "bo'shliqdagi shkaf", katalogga o'xshaydi |
| 24 ta qo'lda yig'ilgan xona | Har rasm o'ziga xos | Yangi namuna qo'shilsa yana qo'l mehnati, "bir xil kirish, bir xil rasm" buziladi |
| **Tanlandi: parametrik xona.** 5 uslub, har biri devori, poli, derazasi, soati bilan farq qiladi. Buyumlar dvigatel qaytargan bo'sh joylarga o'zi joylashadi | Yangi tur yoki namuna bitta buyruq bilan chiqadi, takrorlanadi, tekshiriladi | Xonalar bir-biriga o'xshab qolishi mumkin |

## 4. Tanlov va xavfi
- Xavf: 24 rasm bir qolipdan chiqqandek. Chora: kamera burchagi, deraza tomoni, quyosh soati, buyumlar va gilam namunaning urug'idan (seed) tanlanadi; eshiklarning bir qismi ochiq.
- Xavf: kiyim va o'simlik sun'iy chiqadi. Chora: ular kichik, orqa planda; katta kadrda mebelning o'zi.
- Xavf: rasm dvigatel bilan ajralib ketadi. Chora: Blender'da mebel o'lchami yozilmaydi, hammasi JSON'dan; sonlar test bilan solishtiriladi.

## 5. Tayyorlik mezoni
`docs/v2/topshiriq/B3-render.md` dagi ro'yxat. Baholar va farqlar shu faylning oxirida.

## 6. Mustaqil baho (`design-critic`)

### 1-aylana: O'TMADI, o'rtacha 7,0
| Mezon | Baho |
|---|---|
| Birinchi taassurot | 8 |
| Tasvir sifati | 7 (xonalar 8, ajratilgan 6) |
| Ierarxiya | 7 |
| Bo'shliq va ritm | 7 |
| Aniqlik | 7 |
| O'ziga xoslik | 7 |
| Telefon | 6 |

Topilgan va tuzatilgan:
- Ajratilgan ko'rinishda eshiklar tortmalarni yopardi: kamera yonroqdan qaraydi (−52°), oshxona kadrda yirikroq.
- Uchib o'tayotgan vintlar juda xira edi: diafragma va masofa o'zgardi, ularga alohida kuchsiz chiroq berildi. Soni dvigatel ro'yxatiga teng qoladi: ular qo'shilmaydi, ko'chiriladi.
- Telefonda mebel kichik, shift katta edi: ko'z balandligi pasaydi, keng mebel yon tomondan kesiladi, chetda yarim kesilgan chiroq va stul yo'q.
- Taxlangan kiyim plastik plitaga o'xshardi: endi har qatlam alohida shaklda, old bukilishi yumaloq.
- Deraza ortidagi kulrang blok o'rniga fokusdan tashqaridagi osmon va daraxtlar.
- Xonalar bir xil edi: yorug' uslubda 4 xil devor rangi, har uslubda 2-4 xil gilam, 2 ta namuna boshqa uslubga o'tdi, tumba karavot yonida turadi.
- Sotib olingan ish yuzasining old qirrasi xom DSP bo'lib chiqqan edi: u tayyor qirra bilan keladi, tuzatildi.

### 2-aylana: O'TMADI, o'rtacha 7,4
| Mezon | Baho |
|---|---|
| Birinchi taassurot | 8 |
| Tasvir sifati | 7 |
| Ierarxiya | 8 |
| Bo'shliq va ritm | 7 |
| Aniqlik | 7 |
| O'ziga xoslik | 8 |
| Telefon | 7 |

Topilgan va tuzatilgan:
- Telefondagi ajratilgan shkaf chetda kesilardi va eshiklar tortmalarni yopardi: hamma detal kadr ichida, eshiklar yon tomonda.
- Ajratilgan oshxonada ish yuzasi butun edi, xonada esa moyka bor edi: endi moyka va plita teshigi dvigateldagi o'lchamda ochiladi. Soya yumshadi, fon to'qroq.
- Telefonda uzun oshxona ikki tomondan kesilardi: telefon kadrida 2 metrlik oshxona turadi.
- Uchayotgan vintlar taxtalar ustiga tushardi: bo'sh joy hisoblab tanlanadi.
- Stul stolning oldini yopardi, karavot tumbani yopardi: yonga surildi. Noutbuk ekrani o'chiq.
- Bir xil puf va savat takrorlanardi: kreslo, chiroq, skameyka almashib turadi, 4 ta kadr deyarli to'g'ridan.
- To'q shkaf to'q devorda yo'qolardi: u endi och beton xonada.

### 3-aylana: O'TMADI, o'rtacha 7,6
| Mezon | Baho |
|---|---|
| Birinchi taassurot | 8 |
| Tasvir sifati | 7 |
| Ierarxiya | 8 |
| Bo'shliq va ritm | 8 |
| Aniqlik | 7 |
| O'ziga xoslik | 8 |
| Telefon | 7 |

Topilgan va tuzatilgan:
- Deraza romi burchagida qora dog': ikki bo'lak bir tekislikda ustma-ust tushgan edi, endi yotiq bo'lak tiklar orasida.
- Gilam charmga o'xshardi: endi ip qatorlari ko'rinadi. Katta barglar silliq, tuvakda tuproq, kiyim yelkasi yumaloq.
- Tortma tutqichlari old panel ortida qolardi. Sababi ajratish rejasida edi (B2 tuzatdi), sahnada ham tekshiruv bor.
- Bosh sahifaning telefon kadrida tortmalar endi eshiklardan ajralib turadi.
- Oq fasadlar pushti ko'rinardi: terrakota xonadagi nur neytralroq.

### 4-aylana: O'TMADI, o'rtacha 7,7
| Mezon | Baho |
|---|---|
| Birinchi taassurot | 8 |
| Tasvir sifati | 7 |
| Ierarxiya | 8 |
| Bo'shliq va ritm | 8 |
| Aniqlik | 7 |
| O'ziga xoslik | 8 |
| Telefon | 8 |

Darvoza 8, demak modul o'tmagan. Quyidagilar bahodan **keyin** tuzatildi, qayta baholanmagan (qoida bo'yicha ko'pi bilan 4 aylana). Mustaqil qayta baho D to'lqinda kerak.
- Taxlangan kiyimning yoni qop-qora edi: uchlari ochiq qolgan ekan, endi yopiq va bukilgan qatlami ko'rinadi.
- Osilgan kiyim naychaga o'xshardi: notekis burma, to'lqinli etak, har yeng boshqacha, uzun kiyim kamroq.
- Devor bo'laklari orasidagi ingichka chok yo'q. Eshiklar kengroq ochiladi, telefonda kamera to'g'riroq qaraydi.
- Idish yuvish mashinasi va havo tortgichda tirqish, tugma va ekran bor. Noutbuk ekrani qora emas.
- Ajratilgan ko'rinishda to'ldiruvchi nur kuchaydi.

- Material rasmlari katalog modulining bahosida ham past edi (6): kesik to'qimaga o'xshardi, tolasi xira, har biri mavhum tasma. Endi hammasi bitta eshik burchagi, bitta kamera, tutqich va oldida ikkita kesilgan bo'lak. DSP kesigida har xil o'lchamli qirindi, ikki yuzga yaqin joyi mayda. Yaqindan tola va teshikchalar ko'rinadi. Qirra tasmasining naqshi qirra bo'ylab yuradi.
- Deraza panjarasi kesishgan joydagi qora nuqta yo'q.

Shu ro'yxatdagi uch narsa (oshxona tortmalari, devor ramkasi, duxovka oynasi) ham tuzatildi.

### 4-aylanadan keyin: katalog bahosidan kelgan beshta izoh

Katalog moduli shu rasmlar bilan o'z bahosini o'tkazdi (rasm sifati 8,2-8,6) va baholovchi ko'rgan kamchiliklarni yubordi. Hammasi tuzatildi:

| Izoh | Nima qilindi |
|---|---|
| Ajratilganda eshiklar juda uzoq, o'rtasi bo'sh | Eshik yo'li qisqardi, lekin tortmalarni to'smaydigan joygacha (test bor) |
| Qora romli shisha fonda yo'qoladi | Shisha va ko'zgu yorug' derazani aks ettiradi |
| Telefon uchun tik kadr yo'q | 27 ta `namuna-*-ajratilgan-telefon`, 1080×1350 |
| Shpon va plyonka bir xil | Shpon to'qroq, uch keng varaq, baland gul |
| Ko'zgu rasmida faqat fon | Ko'zgu sal orqaga yotadi, unda deraza ko'rinadi |
| Ochiq bo'limda faqat tokcha | Osma bo'lim birinchi ochiladi: kiyim va tortmalar ko'rinadi, quyosh yuzani oqartirmaydi |

Yo'l-yo'lakay: ajratilgan komod va javonda oyoq kadr chetida kesilardi, endi kadr oyoqni ham hisobga oladi (test bor).

### 5-aylana: O'TMADI, o'rtacha 7,86

Birinchi taassurot 8,5 · tasvir 8 · ierarxiya 8 · bo'shliq 8 · aniqlik 7 · o'ziga xoslik 8 · telefon 7,5.

Tuzatilgan:
- Devor ramkasi javon orqasidan ko'rinardi; kechki derazada ufq chizig'i bor edi.
- Yon devor naqshi yotiq edi: dvigatelda endi tik (B1).
- Past mebel, stol va TV ajratilganda kadrda mayda edi: har mebel turiga o'z yoyilishi.
- Vintlar bir xil halqa bo'lib uchardi: endi 4-6 ta, har biri boshqa masofada.
- Ko'zgu va shisha namunasi bo'sh edi: deraza aksi bor.
- Plita devorga tiralib turardi: yashil oshxonada tortmalar bilan o'rni almashdi.
- Bolalar shkafida kattalar kiyimi bor edi: kiyim kichik, polda to'p va kublar.
- Telefonda xona rasmi kesilardi: 27 ta yangi `namuna-*-telefon` (1080×1350), mebel to'liq.

### 6-aylana: O'TDI, o'rtacha 8,0 (zaxirasiz)

Birinchi taassurot 8,5 · tasvir 8 · ierarxiya 8,5 · bo'shliq 8 · aniqlik 7,5 · o'ziga xoslik 8 · telefon 7,5.

Shundan keyin tuzatilgan:
- Oq shkaf terrakota xonada pushti edi: yorug' xonaga ko'chdi, nomidagi "devor rangida yo'qoladi"ga ham mos.
- Ajratilganda oq sarg'ish, eman to'q sariq edi: studiya nuri neytral.
- Ajratilgan ko'zgu va shisha yo'l-yo'l bo'yoqqa o'xshardi: ularda romli deraza aks etadi.
- Osma shkaf yonining pastki qirrasi ochiq edi: dvigatelda kromka qo'shildi (B1).
- Kreslo tirgagi havoda tugardi, gilam chizig'i chetida egilardi, qora adyol osilgan qutiga o'xshardi.

Ma'lum, tuzatilmagan: buyumlar (savat, quti, gilam) xonadan xonaga takrorlanadi; oshxona ajratilganda zich (joylashuv `src/lib/explode` da muzlatilgan); mato va barg yaqindan render ekani bilinadi; `material-hdf` oddiy.

Jami 133 rasm: 27 xona, 27 xona (telefon), 27 ajratilgan, 27 ajratilgan (telefon), 7 tur, 7 tur (telefon), 11 material. Bitta rasmni qayta chizish: `npx tsx scripts/render/index.ts <id> --force`. TS o'zgarsa kerakli rasmlar o'zi topiladi; faqat Python o'zgarsa `--force` yoki `index.ts` dagi `LOOKS` ning o'sha turi (xona, ajratilgan, material) oshiriladi.
