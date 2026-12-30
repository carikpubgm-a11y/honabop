# Saytni ishga tushirish

Hisob ochish, toʻlov va kalitlarni sayt egasi oʻzi qiladi. Avval 1-qadamni bajaring: sayt demo rejimda ochiladi, buyurtmalar faqat oʻsha qurilmada turadi. Haqiqiy buyurtma olish uchun 2 va 3-qadamlar kerak.

## 1. Vercel

1. vercel.com da **Add New > Project** ni bosing va GitHub'dagi `honabop` reposini tanlang.
2. Vercel Next.js ekanini oʻzi taniydi. Build sozlamalarini oʻzgartirmang. Node.js 22 yoki yangiroq boʻlsin.
3. **Deploy** ni bosing. Berilgan manzilni oching, tepada “Demo rejim” yozuvi turadi.
4. Oʻz domeningiz boʻlsa, **Settings > Domains** da ulang.

## 2. Supabase

1. supabase.com da yangi loyiha oching. Baza parolini ishonchli joyda saqlang.
2. **SQL Editor** ni oching. `supabase/migrations/20261229000000_init.sql` faylini toʻliq qoʻyib, bir marta ishga tushiring. U jadvallar, himoya qoidalari va rasmlar uchun yopiq papkani yaratadi.
3. **Authentication > Sign In / Providers** da **Allow new users to sign up** ni oʻchiring va saqlang. Bu shart: har bir yangi hisob avtomatik usta boʻladi. Ochiq qolsa, begona odam oʻziga usta kabineti ochib oladi.
4. **Authentication > Users > Add user** da har bir usta uchun email va parol yozing, emailni tasdiqlangan deb belgilang. `makers` jadvalida “Yangi usta” nomli qator oʻzi paydo boʻladi.
5. Usta `/usta` sahifasida email va parol bilan kiradi (avval 3-qadam bajarilgan boʻlsin). **Havola** boʻlimida nomi, telefoni, shahri va havola nomini yozadi, masalan `akmal-mebel`. Mijoz havolasi shunday boʻladi: `/m/akmal-mebel`. **Narxlar** boʻlimida narxlarini yozib, tasdiqlaydi.
6. Buni siz ham **Table Editor > makers** da qila olasiz: `name`, `phone`, `city`, `slug`. `slug` faqat kichik lotin harfi, raqam va chiziqcha, 3 tadan 40 tagacha belgi. `id`, `user_id` va `price_list` ga tegmang.

7. V2 uchun: `supabase/migrations/20261230000000_workshop.sql`, undan keyin `20261230000001_hardware_rules_and_owner.sql` ni ham bir marta ishga tushiring (qoldiqlar, kalendar, usta doʻkoni, demo soʻrovlari). Oxirida `20261230000002_order_revision_and_rules.sql`: buyurtma oʻlchami necha marta oʻzgarganini sanaydi, chizmadagi “Oʻzgarish” raqami shundan, va buyurtma “Kesildi”ga oʻtganda mahkamlagich qoidasini unga yozib qoʻyadi. Demo soʻrovlarini kim koʻrishini belgilash uchun **Table Editor > site_owners** ga oʻz hisobingizning `id` sini qoʻshing (u **Authentication > Users** da turadi).

`namuna-usta` qatori namuna uchun. Unga buyurtma berib boʻlmaydi.

## 3. Sozlamalar

Vercel'da **Settings > Environment Variables** ga yozing. Supabase qiymatlari: loyiha manzili va **Settings > API Keys**. Har oʻzgarishdan keyin saytni qayta deploy qiling, aks holda eski qiymat qoladi.

| Nomi | Nima yoziladi | Kerakmi |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Sayt manzili, masalan `https://xonabop.uz`. Havola va QR kod shundan olinadi | Ha |
| `NEXT_PUBLIC_HOME_MAKER_SLUG` | Bosh sahifadan kelgan buyurtmani oladigan ustaning havola nomi. Boʻsh boʻlsa, namuna ochiladi | Haqiqiy buyurtma uchun |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase loyihasi manzili | Haqiqiy buyurtma uchun |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Ochiq kalit, `sb_publishable_` bilan boshlanadi | Haqiqiy buyurtma uchun |
| `SUPABASE_SECRET_KEY` | Maxfiy kalit, `sb_secret_` bilan boshlanadi. Bazaga toʻliq ruxsat beradi: hech kimga yubormang, nomini `NEXT_PUBLIC_` bilan boshlamang | Haqiqiy buyurtma uchun |
| `ANTHROPIC_API_KEY` | Boʻsh qoldiring, hozir ishlatilmaydi | Yoʻq |

Uchala Supabase qiymatini birga yozing. Maxfiy kalit yetishmasa, demo rejim oʻchadi, lekin buyurtma saqlanmaydi.

### Telegram bot (ixtiyoriy)

Yangi buyurtma ustaga, holat oʻzgarishi mijozga xabar boʻlib boradi. Bot ulanmasa, sayt avvalgidek ishlaydi.

1. Supabase **SQL Editor** da `supabase/migrations/20261231000000_telegram.sql` ni bir marta ishga tushiring.
2. Telegramda **@BotFather** ga `/newbot` yozing. U kalit (token) beradi. Kalitni hech kimga yubormang: u bilan bot nomidan yozish mumkin.
3. Vercel'da va kompyuterdagi `.env.local` da yozing: `TELEGRAM_BOT_TOKEN` (kalit) va `NEXT_PUBLIC_TELEGRAM_BOT` (bot nomi, `@` siz). Saytni qayta deploy qiling.
4. Kompyuterda bir marta: `npx tsx --env-file=.env.local scripts/telegram-setup.ts`. `NEXT_PUBLIC_SITE_URL` ham yozilgan boʻlsin. Sayt manzili yoki kalit oʻzgarsa, qayta ishga tushiring.
5. Usta: `/usta/havola` > **Telegramni ulash**. Mijoz: buyurtma sahifasi > **Telegramda kuzatish**.

## 4. Ishga tushgach tekshiring

- [ ] Tepadagi “Demo rejim” yozuvi yoʻqolgan.
- [ ] Bosh sahifadagi buyurtma tugmasi kerakli ustaga olib boradi.
- [ ] Telefondan sinov buyurtmasi berildi, rasm ham qoʻshildi.
- [ ] Usta kabinetida oʻsha buyurtma, rasm va kesish sxemasi koʻrinadi.
- [ ] Usta holatni oʻzgartirsa, mijoz sahifasida ham oʻzgaradi.
- [ ] Bot ulangan boʻlsa: yangi buyurtma ustaga, holat oʻzgarishi mijozga Telegramda keldi.
- [ ] Ikkinchi usta hisobi birinchi ustaning buyurtmasini koʻrmaydi.
- [ ] Ustaning narxlari tasdiqlangan, yangi buyurtmada “namuna narx” yozuvi yoʻq.
- [ ] QR kod telefonda toʻgʻri sahifani ochadi.
- [ ] Supabase'da yangi hisob ochish oʻchirilgan.

## Pul masalasi

Narx va shartlar oʻzgarib turadi, toʻlashdan oldin rasmiy sahifani koʻring.

- **Vercel**: bepul Hobby tarifi faqat shaxsiy, tijoratsiz ish uchun. Haqiqiy mijozlardan buyurtma olish uchun pullik tarif kerak boʻladi: [shartlar](https://vercel.com/docs/limits/fair-use-guidelines).
- **Supabase**: sinovga bepul tarif yetishi mumkin. Joy chegarasi, zaxira nusxa va loyiha toʻxtab qolishi shartlarini tekshiring: [narxlar](https://supabase.com/pricing).
- **Domen**: har yili alohida toʻlanadi.

## Hali sinalmagan

- Sayt haqiqiy Supabase loyihasida sinab koʻrilmagan. Jadval va himoya qoidalari kompyuterdagi sinov bazasida, kirish va rasm yuklash esa oʻxshatma serverda tekshirilgan. Shuning uchun 4-boʻlimni toʻliq bajaring.
- Vercel'ga hali joylanmagan.
- Telegram bot haqiqiy Telegram bilan sinab koʻrilmagan, faqat oʻxshatma javoblar bilan tekshirilgan. Bot ulanmasa, usta kabinetni oʻzi ochib koʻradi.
