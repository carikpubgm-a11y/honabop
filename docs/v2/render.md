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
