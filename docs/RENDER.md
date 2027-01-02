# Internetdagi nusxalar

| Qayerda | Nima ishlaydi | Yangilanishi |
|---|---|---|
| [summit-rush.onrender.com](https://summit-rush.onrender.com/) (Render, bepul tarif, Frankfurt) | Hammasi: sayt, o‘yin, akkaunt, do‘stlar, onlayn poyga | `main` ga har push’dan keyin o‘zi (`render.yaml`) |
| [uzb-ramos.github.io/Summit-Rush](https://uzb-ramos.github.io/Summit-Rush/) (GitHub Pages) | O‘yin. Akkaunt, do‘stlar, onlayn poyga va reyting Render’dagi serverdan keladi, ya’ni akkaunt ikkala manzilda bitta | `main` ga har push’dan keyin o‘zi (`.github/workflows/deploy.yml`) |

## Akkauntlar qayerda turadi

Server har yozuvni diskka ham, bazaga ham yozadi (`apps/server/src/vault.ts`), yoqilganda esa hammasini bazadan qaytarib oladi. Shuning uchun server uxlasa yoki yangilansa ham akkaunt, do‘stlar va reyting o‘chmaydi, akkaunt istalgan qurilmada ochiladi. Baza ulanganini shu manzil ko‘rsatadi: [/health](https://summit-rush.onrender.com/health) dagi `"store":"db"`. Baza ishlamasa, `"store":"disk"` chiqadi va server fayllar bilan davom etadi.

**Render’ning bepul bazasi ochilganidan 30 kun keyin to‘xtaydi**, yana 14 kundan keyin o‘chadi ([Render hujjati](https://render.com/docs/free), 2026-12-25 da o‘qilgan). Shu muddatdan oldin doimiysiga o‘tish kerak. Eng osoni [Neon](https://neon.com/pricing): bepul tarifi muddatsiz, karta so‘ramaydi.

1. Neon’da hisob oching va Frankfurt’da (`AWS Europe Central 1`) loyiha yarating.
2. Loyihada **Connect** ni bosib, ulanish qatorini (`postgresql://…`) nusxalang. Bu maxfiy qiymat: kodga, GitHub’ga, chatga va hech kimga berilmaydi.
3. Render’da **summit-rush → Environment → Add variable**: nomi `NEON_URL`, qiymati o‘sha qator. Saqlang, server o‘zi qayta yoqiladi. `DATABASE_URL` ga tegmang: eski yozuvlar o‘sha yerdan olinadi.
4. [/health](https://summit-rush.onrender.com/health) da `"base":"new"` chiqsa, ko‘chish tugagan. `"base":"old"` chiqsa, Neon’ga ulanib bo‘lmadi (ko‘pincha parol xato). `"neon":"missing"` — o‘zgaruvchi serverga yetmagan, `"neon":"bad"` — qiymati `postgresql://` qatori emas. Uchalasida ham server eski bazada ishlab turadi, hech narsa yo‘qolmaydi. `"neon":"direct"` — Neon qatori `DATABASE_URL` ga yozilib qolgan: uni Render bazasiga qaytarib, qatorni `NEON_URL` ga qo‘ying. `"since"` — server oxirgi marta yongan vaqt (UTC, Toshkentdan 5 soat orqada): o‘zgaruvchi shundan keyin saqlangan bo‘lsa, **Manual Deploy → Deploy latest commit** kerak.

Ko‘chirishni server o‘zi qiladi (`apps/server/src/move.ts`): birinchi ulanishda hamma yozuv bir yo‘la ko‘chadi, yangilanish paytida eski nusxada saqlangani ham 3 daqiqa davomida o‘tkaziladi. Ko‘chgandan keyin eskisiga qaytilmaydi. `"base":"new"` ko‘ringach, `render.yaml` dan `databases:` va `DATABASE_URL` ni olib tashlash mumkin.

Neon’ning bepul tarifi ([sahifasi](https://neon.com/docs/introduction/plans), 2027-01-02 da o‘qilgan): 1 GB joy, oyiga 5 GB trafik va 400 soat ish vaqti (0,25 CU da). Baza 5 daqiqa so‘rov bo‘lmasa uxlaydi. Chegaradan oshsa, keyingi oygacha to‘xtaydi.

## Premium va mashina kodlarini sotish

To‘lov tizimi (Payme, Click) ulanmagan: buning uchun ular bilan shartnoma kerak. Shuning uchun Premium kod bilan ochiladi: o‘yinchi Telegram’da yozadi, siz pulni qabul qilib, unga bitta kod berasiz.

1. O‘yinda o‘zingizga akkaunt oching (hozirgisi ham bo‘ladi). **Avval akkaunt, keyin 2-qadam**: aks holda o‘sha loginni boshqa odam ochib olishi mumkin.
2. Render’da **summit-rush → Environment → Add variable**: nomi `OWNER_LOGIN`, qiymati loginingiz. Saqlang, server o‘zi qayta yoqiladi.
3. O‘yinda toj belgisini bosing → **Kodlar** → nima uchun ekanini tanlang (Premium yoki mashina) → 1, 5 yoki 10 ta kod. Kodlar bir marta ko‘rsatiladi: saqlab qo‘ying.

Har kod bitta akkauntga, bir marta, shu oy uchun ishlaydi. Oyning oxirgi 7 kunida ochilsa, keyingi oy ham qo‘shiladi. Kod serverda ochiq holda turmaydi, faqat muhri.

**Doimiy parol.** Kodlardan tashqari bitta parol ham bor: uni Premium oynasiga yozgan har qanday akkauntga shu oyning Premiumi ochiladi, soni cheklanmagan. Parolni begonaga bermang. Repoda faqat izi turadi (`MASTER`, `apps/server/src/seal.ts`). Almashtirish: `npm run parol -- "yangi parol"`, chiqqan qatorni o‘sha yerga qo‘yib, push qiling.

**Pullik mashinalar.** Eng qimmat beshtasi tangaga olinmaydi: Voltspur 80 000, Featherwind 105 000, Windlace 130 000, Farlight 155 000, Crownstorm 180 000 so‘m (`SOUM`, `packages/content/src/premium.ts`). Mashina kodi faqat o‘sha mashinani ochadi va mashina akkauntda butunlay qoladi. Oldin tangaga olganlarda ham qoladi.

Premium narxi: `packages/content/src/premium.ts` dagi `PREMIUM_PRICE` (hozir `null`, oynada narx chiqmaydi). Telegram nomi shu yerda, `PREMIUM_SELLER`. Muzokara gaplarini repoga yozmang: u ochiq.

Premium akkaunt bilan birga bazada turadi. Bazani 2027-01-24 gacha `pg_dump` bilan ko‘chirmasangiz, pul to‘lagan odam Premiumini yo‘qotadi: qurilmadan tiklangan akkauntda u bo‘lmaydi. Pullik mashina esa yutuqlar ichida ham yoziladi, qurilmadagi nusxa bilan qaytadi.

## Google bilan kirish

**Hozir o‘chiq:** o‘yin egasi 2026-12-25 da kerak emas dedi, tugma hech kimga ko‘rinmaydi. Kodi tayyor turibdi: serverda `GOOGLE_CLIENT_ID` qo‘yilsa, tugma o‘zi chiqadi. Shunda saytning maxfiylik sahifasiga ham Google haqida yozish shart (`apps/site/src/text/pages.ts`). Google Cloud faqat ikki bosqichli tasdiqlash yoqilgan hisobni kiritadi. Raqamni olish tartibi:

1. [Google Cloud Console](https://console.cloud.google.com/auth/clients) ga kiring, loyiha yarating va kirish oynasida ko‘rinadigan o‘yin nomini yozing.
2. **Create client → Web application** ni tanlang.
3. **Authorized redirect URIs** ga ikkala manzilni qo‘shing:
   - `https://summit-rush.onrender.com/game/`
   - `https://uzb-ramos.github.io/Summit-Rush/`
4. Chiqqan **Client ID** (`….apps.googleusercontent.com`) maxfiy emas: uni `render.yaml` dagi `envVars` ga `GOOGLE_CLIENT_ID` nomi bilan yozing. **Client secret** kerak emas, uni hech qayerga qo‘ymang.
5. **Audience** bo‘limida ilovani **In production** holatiga o‘tkazing: aks holda faqat siz kira olasiz.

O‘yin Google’dan faqat `openid` so‘raydi: ism, email va rasm olinmaydi. Android ilovasida va Instagram kabi ilovalar ichidagi oynada tugma chiqmaydi, chunki Google u yerda kirishga ruxsat bermaydi.

## Render’ga ulash

2026-12-25 da ulangan. Boshqa hisobga qayta joylash kerak bo‘lsa:

1. [Deploy to Render](https://render.com/deploy?repo=https://github.com/UZB-RAMOS/Summit-Rush) havolasini oching va GitHub orqali kiring.
2. **Apply** (yoki **Deploy**) tugmasini bosing. Sozlamalar `render.yaml` dan olinadi.
3. Yig‘ish tugagach, Render `https://….onrender.com` ko‘rinishidagi manzilni beradi. O‘yin shu manzilda, `/game/` da.

## Bepul tarifning cheklovlari

- 15 daqiqa hech kim kirmasa, server uxlaydi. Keyingi kirishda bir daqiqacha uyg‘onadi. GitHub Pages’dagi o‘yin bu paytda ochilaveradi, faqat akkaunt va onlayn bo‘limlar kutadi.
- Bepul tarifga doimiy disk ulab bo‘lmaydi, shuning uchun yozuvlar bazada turadi.

O‘zbekistondagi o‘z serveringizga o‘rnatish: [SERVER.md](SERVER.md).
