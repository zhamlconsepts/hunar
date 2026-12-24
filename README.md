# Hunar

Hunar — qo‘lda yasalgan buyumlarni sotish va ustalarga buyurtma berish uchun o‘zbekcha bozor. Bir hisob bilan ham xarid qilish, ham sotish mumkin.

## Hostingga joylash

Loyiha Node.js 24, Express va SQLite bilan ishlaydi. Serverga yozish mumkin bo‘lgan doimiy disk kerak. SQLite va rasmlar bitta diskda saqlanadi. Bir vaqtning o‘zida bitta server nusxasini ishlating.

### Vercel

[Hunar sinov sahifasi](https://hunar-mu.vercel.app/) Vercel’da ishlaydi. `server.js` Express ilovasini eksport qiladi. `vercel.json` bosh sahifani `public/index.html` fayliga yo‘naltiradi. Shriftlar va rasmlar `public` ichida.

Vercel funksiyasining [vaqtinchalik diski](https://vercel.com/docs/functions/runtimes) faqat bitta server nusxasiga tegishli. Shu sababli Vercel’da faqat sinov to‘lovi ishlaydi. Hisoblar, rasmlar, xabarlar va e’lonlar yo‘qolishi yoki boshqa nusxada ko‘rinmasligi mumkin. Haqiqiy ma’lumot kiritmang. Doimiy saqlash uchun diskli hosting yoki alohida ma’lumotlar bazasi va fayl ombori kerak.

### Render

1. [Render boshqaruv panelida](https://dashboard.render.com/) **New → Blueprint** orqali GitHub’dagi `zhamlconsepts/hunar` repozitoriysini va `main` tarmog‘ini tanlang.
2. [render.yaml](render.yaml) konfiguratsiyasi Starter veb-xizmati va 1 GB doimiy diskni belgilaydi. [Doimiy disk pullik](https://render.com/docs/disks). Tasdiqlashdan avval Render ko‘rsatgan xarajatni ko‘ring.
3. Dastlab `PAYMENT_MODE=demo` holatida sinang. Joylangach, HTTPS manzilida `/healthz` ni oching. Javobda `{"ok":true}` chiqishi kerak. Keyin asosiy manzilni telefon brauzerida ochib, ilovani o‘rnating.
4. Keyingi o‘zgarishlar uchun [Blueprint](https://render.com/docs/blueprint-spec) GitHub tekshiruvlari muvaffaqiyatli yakunlanganda yangilanadigan qilib sozlangan.

### Docker Compose

```sh
docker compose up --build -d --wait
docker compose logs --tail 50 hunar
```

Standart manzil [127.0.0.1:3100](http://127.0.0.1:3100). Agar bu port band bo‘lsa, `.env` ichida `HUNAR_PORT=3101` ni belgilang. `hunar-storage` Docker volume qayta ishga tushirishda saqlanadi. To‘xtatish uchun `docker compose down` yetarli. Volume o‘chirilsa, ma’lumotlar yo‘qoladi.

Internetga chiqarishda server oldiga HTTPS proksi qo‘ying va `SECURE_COOKIES=true` ni belgilang. Serverga faqat bitta ishonchli proksi orqali kirilsa, `TRUST_PROXY_HOPS=1` ni ishlating. Payme kalitlarini hostingning maxfiy sozlamalarida saqlang.

### Boshqa Node.js hostingi

O‘rnatish buyrug‘i `npm ci --omit=dev`, ishga tushirish buyrug‘i `node server.js`. Hosting belgilagan `PORT` ustuvor, server `0.0.0.0` manzilini tinglaydi. Muhitni `NODE_ENV=production` qilib, `HUNAR_STORAGE_DIR` uchun doimiy disk yo‘lini belgilang. Server bu yo‘l ichida har bir to‘lov rejimi uchun alohida papka yaratadi. SQLite bazasi va `photos` papkasini muntazam zaxiralang.

## Ishga tushirish

Node.js 24 yoki yangiroq versiyasidan foydalaning. Terminalda shu `hunar` papkasini oching. Yangi nusxada paketlarni `npm ci` buyrug‘i bilan o‘rnating. So‘ng `npm start` buyrug‘ini bajaring va [Hunarni oching](http://127.0.0.1:3100). Server faqat shu kompyuterdagi ulanishlarni qabul qiladi.

## Telefonda sinab ko‘rish

1. Kompyuter va telefonni bir xil ishonchli Wi-Fi tarmog‘iga ulang.
2. Windows kompyuterda `Telefonda ochish.cmd` faylini ikki marta bosing. Terminaldan `npm run phone` ham ishlaydi.
3. Ochilgan sahifadagi QR-kodni telefon kamerasi bilan o‘qing. Terminalni ochiq qoldiring. QR-kodni boshqalarga bermang.
4. «Sinov hisobida davom etish»ni tanlang. Galereyadan rasm tanlang yoki kamera bilan oling. Kompyuterda QR-kod ostidagi havoladan ikkinchi sinov hisobini ochib, ikki tomonlama yozishish mumkin.

Bu rejim alohida vaqtinchalik bazadan foydalanadi. Unda asosiy server hisoblari va buyurtmalari ko‘rinmaydi. Haqiqiy ma’lumot kiritmang. Telefon uchun server bir soatdan so‘ng o‘chadi. Oldinroq yakunlash uchun terminalda Ctrl+C bosing. Tarmoq qurilmalar orasidagi ulanishni cheklasa, QR-kod manzili ochilmasligi mumkin.

## Ilovani o‘rnatish

Hunar o‘rnatiladigan veb-ilova (PWA). Server internetga chiqarilmagan. Wi-Fi sinovi HTTP orqali ochiladi. Telefonda to‘liq o‘rnatish va oflayn rejim uchun loyihaga [HTTPS orqali kirish](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable) kerak. Bu Android yoki iOS do‘koniga yuboriladigan paket emas.

- Android telefonida Chrome orqali HTTPS saytini oching. Sahifa pastidagi «Ilovani o‘rnatish» yoki brauzer menyusidagi o‘rnatish bandini tanlang.
- iPhone telefonida Safari orqali saytni oching. [Ulashish menyusidan bosh ekranga qo‘shing](https://support.apple.com/guide/iphone/iph42ab2f3a7/ios).

Birinchi yuklashdan keyin internet uzilsa, ommaviy katalogning oxirgi nusxasi va namuna rasmlari saqlanadi. Yangi yuklangan ayrim rasmlar tarmoqqa ulanishni talab qiladi. Suhbatlar, shaxsiy profil, buyurtma va to‘lov ma’lumotlari oflayn katalogga kiritilmaydi.

## Sinab ko‘rish

1. **Kirish** tugmasidan hisob yarating. Sinov hisobi ham bor. Undan chiqqach, qayta kirib bo‘lmaydi.
2. **Sotish** tugmasini bosing. Buyum rasmini, narxini, shaharni va tavsifini kiriting. Buyurtmaga tayyorlasangiz, **Buyurtma asosida** bandini tanlang.
3. Ikkinchi brauzer yoki maxfiy oynada boshqa hisob oching. Buyumni tanlab, **Ustaga yozish** tugmasini bosing. O‘lchamni so‘rang yoki **Narx taklif qilish** orqali bir dona buyum uchun summani yuboring.
4. Birinchi hisobda **Xabarlar** bo‘limini oching. Taklifni qabul qiling yoki o‘z narxingizni yuboring. Kelishilgan narxda xarid qilish uchun xaridor suhbatdagi **Buyurtma berish** tugmasini bosadi. Oddiy savatda e’londagi narx amal qiladi.
5. **Buyurtmalarim** bo‘limida sotuvchi yuborganini belgilaydi, xaridor qabul qilganini tasdiqlaydi. Yetkazishni usta va xaridor kelishadi.
6. **E’lonlarim** bo‘limida savdoni to‘xtatish uchun buyumni yashiring. Kerak bo‘lsa uni qayta ko‘rsating.

Standart `demo` rejimida 13 ta namuna bor. Namuna ustalariga yuborilgan xabarlarga dastur javob beradi. Ro‘yxatdan o‘tgan odamlar orasidagi xabarlarni suhbatdoshlar yozadi. Sinov to‘lovida pul yechilmaydi. Haqiqiy telefon yoki manzil kiritish shart emas.

Hisoblar, e’lonlar, suhbatlar, buyurtmalar va to‘lovlar `storage/<rejim>/hunar.db` SQLite bazasida, rasmlar `photos` papkasida saqlanadi. Savat va sevimlilar har bir hisob uchun joriy brauzerda qoladi. Ommaga ulashiladigan arxivga `storage`, `.env` va `node_modules` papkasini qo‘shmang.

## Onlayn to‘lov

To‘lov uchun Payme tanlangan. Karta ma’lumotlarini sayt yig‘maydi. Payme rejimlarida server buyurtma summasini hisoblaydi va xaridorni [Payme to‘lov sahifasiga](https://developer.help.paycom.uz/initsializatsiya-platezhey/otpravka-cheka-po-metodu-get/) yo‘naltiradi. Buyurtma faqat server [Merchant API](https://developer.help.paycom.uz/metody-merchant-api/) orqali tasdiq olganda to‘langan deb belgilanadi.

- `demo` mahalliy sinov uchun. Tashqi to‘lov so‘rovi yuborilmaydi.
- `sandbox` Payme Business sinov muhiti uchun. `.env.example` nusxasini `.env` deb saqlang. `PAYMENT_MODE=sandbox`, `SITE_ORIGIN` uchun oxirida qiya chiziqsiz HTTPS domen, `PAYME_MERCHANT_ID` uchun kassa IDsi va `PAYME_KEY` uchun sinov kalitini kiriting. Kalitni brauzerga yoki ochiq repozitoriyga qo‘ymang.
- Domen orqali kelgan so‘rovlarni HTTPS bilan mahalliy serverga yo‘naltiring. Kassada hisob maydoni sifatida `order_id` va Merchant API manzili sifatida `https://domeningiz/payme` ishlatiladi. [Payme sinov muhitida](https://developer.help.paycom.uz/pesochnitsa/) tasdiqlash va bekor qilish ssenariylarini tekshiring.
- `live` haqiqiy kassaga ulanadi. Har rejimning ma’lumotlar bazasi alohida. Sinov e’lonlari jonli rejimga ko‘chmaydi.

Hozircha tashqi kassa bilan sinov o‘tkazilmagan. Haqiqiy savdodan avval kassa hisobini, chek uchun mahsulot ma’lumotlarini va zaxiralashni sozlash kerak. Ushbu versiya bitta kassa uchun yozilgan. Tushumni turli sotuvchilar hisobiga avtomatik tarqatish va kuryer xizmati ulanmagan. Ombor soni kuzatilmaydi. Buyum tugaganda sotuvchi e’lonni yashiradi.

## Tekshirish

- `npm test` hisoblar, suhbatlar, narx kelishuvi, buyurtma va Payme so‘rovlarini mahalliy sinaydi.
- `npm run test:browser` o‘rnatilgan Chrome brauzerida ikki hisob va ikki ekran o‘lchami bilan xaridni boshidan oxirigacha sinaydi. Natija rasmlari `storage` ichida qoladi.
- `npm run test:mobile` sensorli boshqaruv, ekran o‘lchamlari, o‘rnatish talablari, oflayn katalog va QR-kodli serverni Chrome orqali tekshiradi. Sinov telefon kamerasi uchun tayyor rasm yuklaydi. QR-kodli server sinov vaqtida faqat kompyuterning ichida ochiladi.

[Rasmlar va ularni yaratish so‘rovlari](IMAGES.md)
