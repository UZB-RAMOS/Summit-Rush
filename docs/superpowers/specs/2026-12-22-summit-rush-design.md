# Summit Rush: dizayn hujjati

Sana: 2026-12-22 · Holati: **tasdiq kutilmoqda** · Kod hali yozilmagan

Belgilar: **[Siz]** — topshiriqda siz aytgan qaror. **[Taklif]** — mening taklifim, o‘zgartirsa bo‘ladi.

---

## 1. Tasdiqlashdan oldin bilish kerak bo‘lgan 3 narsa

### 1.1. “Summit Rush” nomi band

| Qayerda | Natija (2026-12-22) |
|---|---|
| Google Play | “Summit Rush” nomli bepul 3D yugurish o‘yini bor (`com.summitrush.game`) |
| App Store va Google Play | “3726 MDPL: Summit Rush” bor (PT Falcon; App Store’da 2026-11-18 da chiqqan) |
| itch.io | Shu nomli kamida 2 ta o‘yin |
| Steam | Topilmadi |
| Domen | `summitrush.com` va `summit-rush.com` band; `summitrush.app`, `.dev`, `.org` ro‘yxatda ko‘rinmadi |
| Savdo belgisi | Ochiq qidiruvda aynan shu nom topilmadi. Bu yuridik tekshiruv emas: USPTO, EUIPO va O‘zbekiston bazalari alohida qaraladi |

**[Taklif]** Hozircha “Summit Rush” ishchi nom bo‘lib tursin, ammo saytdan oldin (5-bosqich) almashtiraylik. Nomzodim — **Dovon Rush**: “dovon” tog‘dan oshib o‘tiladigan joy, ya’ni o‘yinning o‘zi. `dovonrush.com` ro‘yxatda ko‘rinmadi, App Store va Steam’da shu nomli o‘yin topilmadi. Nom kodda bitta faylda turadi, almashtirish oson.

### 1.2. Ba’zi mashina nomlari sizning o‘z qoidangizga zid

Topshiriqda “nomlar haqiqiy brend yoki modelga o‘xshamasin” deyilgan. Ro‘yxatdagi beshtasi esa o‘xshaydi:

| Siz bergan nom | Muammo | Almashtirish **[Taklif]** |
|---|---|---|
| Vektor (brend) | Vector — AQSH superkar brendi | **Velkor** |
| Aurex Titan | Nissan Titan — pikap | **Aurex Monolit** |
| Aurex Sprint GT | Alfa Romeo Giulia Sprint GT | **Aurex Solenne GT** |
| Tempest X16 | Pontiac Tempest | **Tovron X16** |
| Zefiro Aria | Nissan Cefiro va Nissan Ariya’ga yaqin | **Aerenza Piuma** |

Aurex Regent va Rosso Vento Fiamma o‘z holicha qoladi (Aurex — Toshiba’ning eski audio brendi, avtomobil emas). “Velkor” va “Tovron” bo‘yicha qidiruvda avtomobil brendi topilmadi. Qolgan nomlar 4-bosqichdan oldin tekshiriladi. Hujjatning davomida yangi nomlar ishlatilgan.

### 1.3. Mashinalar qanchalik “haqiqiy” chiqadi

Modellarni kod bilan (Blender skriptlari) o‘zim yasayman. Natija toza, original va yaltiroq PBR ko‘rinish bo‘ladi, lekin katta studiyalar qo‘lda ishlagan poyga o‘yinlari darajasida emas. O‘yinda mashina yon tomondan va uzoqroqdan ko‘rinadi, shuning uchun bu yetarli bo‘ladi deb o‘ylayman. Garajda yaqindan ko‘ringanda farq seziladi. 4-bosqich boshida bitta mashinani to‘liq tayyorlab ko‘rsataman, qolgan o‘ntasi shundan keyin boshlanadi.

---

## 2. O‘yin nima va nima uchun

Brauzerda bir bosishda ochiladigan tepalik poygasi. O‘yinchi gaz va tormoz bilan mashinani muvozanatda tutib, yoqilg‘i tugaguncha imkon qadar uzoqqa boradi, tanga yig‘adi, mashina oladi va yaxshilaydi.

**Farqi bitta gapda:** ob-havo, yer turi va mashina og‘irligi haqiqatan sezilib turadi, reytingda esa hamma teng sharoitda.

**Muvaffaqiyat belgilari**
- Yangi o‘yinchi havoladan 10 soniya ichida hayday boshlaydi (o‘rtacha telefon, 4G).
- Ikki xil mashina bir tepalikda ko‘zga tashlanadigan darajada boshqacha yuradi.
- O‘rtacha telefonda 60 FPS ushlab turadi.

**Qilinmaydi**
- Boshqa o‘yindan nusxa: qahramon, xarita, belgi, matn, ovoz, nom. Siz bergan Hill Climb Racing qo‘llanmasi faqat janr qoidalarini tushunish uchun ishlatiladi. Uning nomi sayt sarlavhasi va kalit so‘zlarida ishlatilmaydi.
- Pulga ustunlik, majburiy reklama, soxta sharh yoki o‘yinchi soni.
- Birinchi versiyada: jonli onlayn poyga, akkaunt/parol, iOS ilovasi, trassa muharriri.

---

## 3. Yondashuvlar

Texnologiyani siz tanlagansiz (TypeScript, Vite, Three.js, Rapier 2D). Ochiq qolgan ikki savol:

**A. O‘yin va sayt qanday birlashadi**

| Yo‘l | Yutug‘i | Kamchiligi |
|---|---|---|
| **1. Bitta repo: o‘yin (Vite) + sayt (Astro) — tanlov** | Sayt sahifalari tayyor HTML, juda yengil; o‘yin kodi ularga yuklanmaydi; o‘yin yolg‘iz o‘zi Android’ga o‘raladi | Ikkita yig‘ish jarayoni |
| 2. Hammasi Next.js ichida | Bitta freymvork | O‘yinga keraksiz og‘irlik, Android uchun ajratish qiyin |
| 3. Faqat o‘yin, sahifalar uning ichida | Eng sodda | SEO va tezlik yomon, talabingizga to‘g‘ri kelmaydi |

Astro sahifalari yig‘ish paytida HTML bo‘ladi (prerender). Siz so‘ragan “server-rendered” maqsadi shu bilan bajariladi: qidiruv tizimi to‘liq matnni JavaScript’siz oladi.

**B. Reyting, arvoh (ghost) va replay qanday saqlanadi**

| Yo‘l | Yutug‘i | Kamchiligi |
|---|---|---|
| **1. Tugma bosishlar yozuvi — tanlov** | Bitta yozuvdan arvoh, replay va reyting tekshiruvi chiqadi; hajmi kichik | Fizika hamma qurilmada bir xil hisoblanishi shart |
| 2. Har kadr koordinatasi | Sodda | Katta hajm, soxtalashtirish oson |
| 3. Faqat natija raqami | Eng oson | Reytingni istagan odam buzadi |

Rapier hujjatida JavaScript versiyasi turli qurilma va brauzerlarda bir xil natija berishi aytilgan, paket tavsifida esa buning uchun maxsus `rapier2d-deterministic` varianti ko‘rsatilgan. Shu variantni olamiz (0.21.0, siqilgan WASM ~0,92 MB).

---

## 4. O‘ynash

### 4.1. Boshqaruv [Siz]

| | Klaviatura | Telefon | Gamepad |
|---|---|---|---|
| Gaz (havoda old qism yuqoriga) | → yoki D | O‘ng pedal | RT |
| Tormoz, to‘xtagach orqaga (havoda old qism pastga) | ← yoki A | Chap pedal | LT |
| Qayta boshlash | R | Tugma | Y |
| Pauza | Esc | Tugma | Start |

Telefonda pedallar ekranning pastki ikki burchagida. Vertikal ushlansa, “telefonni yotqizing” belgisi chiqadi.

### 4.2. Bir yurish [Taklif]

1. Mashina va xarita tanlanadi, start.
2. Yo‘lda tanga, yoqilg‘i, ayri yo‘llar, ob-havo o‘zgarishi.
3. Tugash: yoqilg‘i tugab mashina to‘xtasa yoki kabina sinsa.
4. Natija: masofa, tanga, triklar, rekord bilan farq. Bir bosishda qayta start.

### 4.3. Avariya: kabina mustahkamligi [Taklif]

Janrda odatda haydovchining boshi tegsa o‘yin tugaydi. Bizda boshqa qoida: kabinaning 100 birlik mustahkamligi bor. Tomga yengil tegish biroz oladi, kuchli zarba bir urinishda tugatadi, tomda 2 soniya yotish ham tugatadi. O‘yinchi xatosini tushunadi va kichik xato butun yurishni yo‘qqa chiqarmaydi.

Qolgan shikastlar (ezilgan panel, singan chiroq, loy) faqat ko‘rinish: tezlikka ta’sir qilmaydi.

### 4.4. Tanga va triklar

| Harakat | Mukofot (boshlang‘ich qiymat) |
|---|---|
| Yo‘ldagi tanga | 5 / 25 / 100, uzoqlashgan sari ko‘proq |
| Havoda turish | 1 soniyadan keyin har 0,5 soniyaga 25 |
| To‘liq aylanish | 200, ketma-ket ikkinchisi 500 |
| Toza qo‘nish (ikki g‘ildirak birga) | trik mukofotiga +25% |
| Nazorat nuqtasi (har 500 m) | 150 tanga + bakning 30% i |

Nazorat nuqtasidan **bir marta** davom etish mumkin. Bunday natija shaxsiy rekord va reytingga yozilmaydi.

### 4.5. Ayri yo‘llar [Siz: tavakkal va mukofot]

Yangi tugma yo‘q. Tezlik yetsa, tramplindan yuqori yo‘lga chiqasiz: tanga ko‘p, xavf katta. Yetmasa, pastki xavfsiz yo‘lda qolasiz. Har xaritada kamida 3 ta ayri.

### 4.6. Rivojlanish [Taklif]

- Bitta valyuta: tanga. Pulga sotilmaydi.
- Har mashinada 5 yaxshilash, 10 darajadan: dvigatel, shina, osma, bak, aerodinamika.
- Birinchi yangi mashina taxminan 20 daqiqada, 11 ta mashina taxminan 23 soatda ochiladi (yaxshilashlarsiz; daqiqasiga boshida 400, o‘rtacha 1000 tanga hisobida). Raqamlar 3-bosqichdagi sinovda aniqlashadi.
- Birinchi versiyada reklama ham, ichki xarid ham yo‘q. Keyin qo‘shilsa, faqat o‘yinchi o‘zi bosadigan reklama.

### 4.7. Kunlik trassa va arvohlar

- Har kuni UTC 00:00 da hamma uchun bir xil trassa (sana → urug‘ raqam).
- Hammaga **bir xil mashina, bir xil daraja** beriladi, shuning uchun reyting faqat mahoratga bog‘liq.
- Arvoh: o‘z rekordingiz bilan yoki do‘stingiz yuborgan havola orqali. Akkaunt kerak emas.
- Reyting nomi tayyor so‘zlardan tuziladi (masalan “Chaqqon Burgut 482”). Erkin matn yo‘q: shaxsiy ma’lumot ham, haqoratli nom ham tushmaydi.

### 4.8. Foto rejim va replay

Oxirgi yurishni qayta ko‘rish, kamerani aylantirish, vaqtni to‘xtatish, ob-havo va soatni tanlash, rasmni saqlash.

### 4.9. Qahramon [Taklif]

**Sayra** — tog‘ dovonlarida mashina sinovchisi, to‘q sariq dubulg‘a va ko‘k sharf. Kabina oynasidan ko‘rinadi, zarba va sakrashga harakat bilan javob beradi.

---

## 5. Fizika

- 2D hisob, 3D ko‘rinish. Qadam doimiy: 1/120 soniya. Ekran chastotasi fizikaga ta’sir qilmaydi, oradagi kadrlar silliqlanadi.
- Mashina: kuzov + 2 ta stupitsa (vertikal sirpanuvchi bo‘g‘in, prujina va amortizator) + 2 ta g‘ildirak.
- Dvigatel: moment egri chizig‘i → avtomatik uzatmalar → old/orqa/to‘liq yuritma → g‘ildirak.
- Havo qarshiligi va yerga bosish kuchi tezlik kvadratiga bog‘liq.
- Bak: sarf dvigatel yuklamasiga bog‘liq, faqat vaqtga emas.
- Fizika ichida `Math.random` va `Math.sin/cos` ishlatilmaydi: brauzerlarda farq qilishi mumkin va arvohni buzadi. Tasodif urug‘li generatordan olinadi.

**Tishlashish koeffitsiyenti (boshlang‘ich qiymatlar)**

| Yer | Quruq | Ho‘l | Qo‘shimcha |
|---|---|---|---|
| Asfalt | 1,00 | 0,75 | — |
| Tuproq | 0,80 | 0,60 | — |
| Qum | 0,55 | 0,60 | Yurishga qarshilik katta |
| Loy | 0,45 | 0,35 | Qarshilik eng katta, mashina ifloslanadi |
| Qor | 0,35 | 0,30 | Iz qoladi |
| Muz | 0,12 | 0,08 | Faqat tekis yoki inersiya bilan o‘tiladigan joyda |

Asosiy yo‘lning tikligi shu jadvalga bog‘lanadi: trassa yaratuvchi har bir ko‘tarilishni boshlang‘ich mashina chiqa olishiga tekshiradi. O‘tib bo‘lmaydigan trassa chiqmaydi.

---

## 6. Mashinalar (11 ta) [Siz: ro‘yxat; Taklif: raqamlar]

| # | Nomi | Massa, kg | Kuch, o.k. | Yuritma | Osma yo‘li, mm | Xarakteri | Narxi |
|---|---|---|---|---|---|---|---|
| 1 | Velkor City Coupe | 1100 | 130 | Old | 160 | Yengil, kechirimli | Bepul |
| 2 | Velkor Sedan | 1450 | 190 | Old | 170 | Tejamkor, barqaror | 8 000 |
| 3 | Velkor Off-road | 1900 | 240 | To‘liq | 320 | Loy va qorda kuchli, sekin | 20 000 |
| 4 | Velkor Drift | 1250 | 320 | Orqa | 130 | Orqasi sirpanchiq, trikka qulay | 35 000 |
| 5 | Aurex Solenne GT | 1600 | 560 | Orqa | 140 | Uzoq masofaga tez | 60 000 |
| 6 | Aurex Regent | 2200 | 450 | Orqa | 200 | Yumshoq, og‘ir, silliq | 80 000 |
| 7 | Aurex Monolit | 2700 | 520 | To‘liq | 300 | Hamma joydan o‘tadi, ko‘p yoqadi | 110 000 |
| 8 | Velkor Hyper | 1400 | 900 | To‘liq | 110 | Juda tez, past | 160 000 |
| 9 | Rosso Vento Fiamma | 1150 | 620 | Orqa | 110 | Yengil, chaqqon, havoda tez aylanadi | 220 000 |
| 10 | Aerenza Piuma | 1250 | 800 | Orqa | 100 | Yerga kuchli bosiladi | 300 000 |
| 11 | Tovron X16 | 2400 | 1900 | To‘liq | 120 | Eng tez, tormozi uzoq, bakni tez bo‘shatadi | 400 000 |

Har mashinaning kuchsiz joyi bor: Tovron tuz ko‘lida yengadi, botqoqda esa tiqilib qoladi.

**Dizayn qoidasi:** har brendga avval o‘z shakl tili yoziladi (Velkor — burchakli, Aurex — tik va vazmin, Rosso Vento — oquvchan, Aerenza — ochiq karbon, Tovron — monolit). Tayyor model haqiqiy avtomobillar bilan yonma-yon solishtiriladi. Chizma (blueprint) va 3D skan ishlatilmaydi.

---

## 7. Xaritalar (6 ta) [Taklif]

| # | Xarita | Yer | Ob-havo va vaqt | O‘ziga xosligi |
|---|---|---|---|---|
| 1 | Yashil vodiy | Asfalt, tuproq | Tongdan kechgacha, yomg‘ir | O‘rganish uchun, ko‘priklar |
| 2 | Qizil qum | Qum, tosh | Issiq, qum bo‘roni | Uzun to‘lqinlar, ko‘rinish yo‘qoladi |
| 3 | Oq dovon | Qor, muz | Qor bo‘roni | Muzda inersiya bilan o‘tish |
| 4 | Botqoq o‘rmon | Loy, yog‘och yo‘lak | Jala, tuman | Og‘ir yurish, egiluvchan yog‘och ko‘prik |
| 5 | Neft shahri | Asfalt, metall | Tun, yomg‘ir | Faqat faralar, estakada va quvurlar |
| 6 | Tuz ko‘li | Tuz, yupqa suv | Quyosh botishi, shamol | Eng yuqori tezlik, ulkan tramplinlar |

Har xaritaning boshi qo‘lda sozlanadi, davomi urug‘li generatordan cheksiz chiqadi. Xaritalar masofa yutug‘i bilan ochiladi, tanga bilan emas.

---

## 8. Ko‘rinish va ovoz

**Uslub (2026-12-23 da foydalanuvchi so‘rovi bilan o‘zgardi):** qorong‘i avtomobil studiyasi. To‘q qizil lak ustida uzun oq chiroq chiziqlari yuradi, pol jilolangan, ufq qorong‘i. Yo‘l shakli chetidagi uzluksiz yorug‘ chiziqdan o‘qiladi: oq — asfalt, sariq — tuproq.

- **Kuzov:** bikubik B-splayn yuzasi (`apps/game/src/car/loft.ts`, `coupe.ts`); oyna, g‘ildirak kamari va havo yo‘llari aniq kesiladi. Yuza uzluksizligi test bilan tekshiriladi.
- **Aks:** har piksel uchun aks nuri 7 ta uzun panel bilan kesishtiriladi (`strips.ts`). Lak ostida metall zarralar alohida qatlam.
- **Pol:** ikkinchi kamera mashinani yo‘l tekisligiga ko‘zgu qilib chizadi, shader uni yumshatadi. Past sifatda o‘chiq.
- **Kirish sahnasi:** kamera tumshuq tepasidan past yon ko‘rinishga tushadi; birinchi chiziq kapotdan o‘tganda faralar yonadi. Faqat ochilishda, gaz bosilsa o‘tib ketadi.
- **Hal qilindi (2026-12-23, “Aralash”):** garaj qorong‘i studiya bo‘lib qoladi. Yashil vodiy, Qizil qum va Tuz ko‘li kunduzgi, Oq dovon, Botqoq o‘rmon va Neft shahri tungi.

**Jonli detallar:** aylanadigan tormoz disklari, ishlaydigan osma, fara va stop-chiroq, g‘ildirakdan chang/qor/loy, asta to‘planadigan kir (yomg‘irda yuviladi).

**Ovoz:** dvigatel ovozi bir necha qatlamdan (past/o‘rta/yuqori aylanish, yuklama, shina, shamol). Manba — tijoratga ruxsati bor haqiqiy yozuvlar, sof sintez emas: uzluksiz g‘uvillash va sun’iy tonlar tez charchatadi. Ovozni alohida o‘chirish mumkin.

> **Hozirgi holat (2026-12-23):** hamma ovoz kod bilan, jismoniy modeldan hisoblanadi (`apps/game/src/sound`), yuklab olinadigan fayl yo‘q. Har mashinaning dvigateli o‘ziga xos (silindrlar soni, quvur uzunligi). Haqiqiy yozuv topilsa, faqat `engineLoop` almashtiriladi.

**Grafika darajalari** (qurilma o‘zi aniqlaydi, FPS tushsa pasaytiradi, qo‘lda ham tanlanadi)

| | Past | O‘rta | Yuqori |
|---|---|---|---|
| Ekran zichligi (maks.) | 1,0 | 1,5 | 2,0 |
| Soya | Oddiy dog‘ | 1 ta, 1024 | 1 ta, 2048 |
| Chizish chaqiruvi (maks.) | 80 | 150 | 250 |
| Uchburchak (maks.) | 80 ming | 200 ming | 500 ming |
| Effektlar | Yo‘q | Bloom | Bloom, aks, issiq havo jimirlashi |

---

## 9. Texnik tuzilish

```
apps/
  game/     Vite + Three.js: o‘yin (brauzer va Android)
  site/     Astro: sayt sahifalari (UZ / RU / EN)
  api/      reyting va arvoh havolalari
packages/
  sim/      fizika, trassa, qoidalar. Ekrandan mustaqil, Node’da ham ishlaydi
  content/  mashina, xarita, narx raqamlari va brend nomi
tools/      Blender skriptlari, model siqish, litsenziya tekshiruvi
docs/
```

**Asosiy qoida:** `sim` ekran haqida hech narsa bilmaydi. Kirish — urug‘, mashina va tugmalar; chiqish — holat. Shu tufayli bitta kod o‘yinda, arvohda, replayda, testda va serverdagi tekshiruvda ishlaydi.

**Versiyalar** (2026-12-22 dagi oxirgilari): three 0.188, rapier2d-deterministic 0.21, vite 8.4, typescript 7.1, astro 7.5, capacitor 9.2, vitest 5.1, playwright 1.66. Render — WebGL2; WebGPU keyinroq ko‘riladi.

**Birinchi yuklanish chegarasi: 10 MB dan kam [Siz]**

| Qism | Chegara |
|---|---|
| JavaScript | 0,70 MB |
| Fizika (WASM, o‘lchangan) | 0,95 MB |
| Draco va KTX2 ochuvchilar | 0,60 MB |
| Bitta mashina | 1,50 MB |
| Bitta xarita | 3,00 MB |
| Osmon/yorug‘lik | 0,80 MB |
| Ovoz | 1,00 MB |
| Interfeys, shrift | 0,30 MB |
| **Jami** | **8,85 MB** |

Boshqa mashina va xaritalar keyin, kerak bo‘lganda yuklanadi. Chegaradan oshsa, yig‘ish to‘xtaydi.

**Reytingni himoyalash:** o‘yin serverga natijani emas, tugma yozuvini yuboradi. Server reytingga kiradigan yurishlarni qayta hisoblab tekshiradi. Yozuv fizika versiyasiga bog‘liq: fizika o‘zgarsa, yangi mavsum boshlanadi, eski arvohlar “eski versiya” deb belgilanadi.

**Hosting [Taklif]:** Cloudflare (sayt, API, baza). Akkaunt va domenni siz ochasiz; bepul tarif yetishini 5-bosqichda hisoblab beraman.

**Xatolar**

| Holat | Nima bo‘ladi |
|---|---|
| WebGL2 yoki WASM yo‘q | Tushunarli xabar va qaysi brauzer kerakligi |
| Grafika uzilib qolsa | Pauza, tiklash, davom etish |
| Internet yo‘q | O‘yin ishlaydi, natija navbatga tushadi |
| Saqlangan fayl buzilsa | Oldingi nusxadan tiklanadi |
| Model yuklanmasa | Qayta urinish, keyin sodda model |

Yutuqlar qurilmada saqlanadi. Boshqa qurilmaga o‘tish uchun kod bilan eksport/import bor.

---

## 10. Sayt va E-E-A-T

**Sahifalar [Siz]:** Play, About, How to play, mashina va xarita qo‘llanmalari, Devlog, Contact, Privacy, Terms, Credits. Qo‘shimcha: press kit. Uch tilda, har biri o‘z manzilida (`/uz/`, `/ru/`, `/en/`).

- **Tajriba:** qo‘llanmadagi raqamlar haqiqiy yurishlardan. Avtomatik sinovdan olingan bo‘lsa, shunday deb yoziladi. Skrinshot va video o‘yinning o‘zidan.
- **Ekspertlik:** fizika va yaxshilashlar tushuntiriladi, muallif ko‘rsatiladi, AI yordami ochiq aytiladi.
- **Ishonch:** soxta baho, sharh va o‘yinchi soni yo‘q. Tuzilgan ma’lumotda (`VideoGame`) reyting maydoni haqiqiy baholar bo‘lmaguncha qo‘yilmaydi.
- **Cookie:** boshida faqat o‘yin uchun zarur saqlash. Statistika faqat rozilikdan keyin yoqiladi.
- **SEO:** sarlavha/tavsif, sitemap, hreflang, canonical, ulashish rasmlari. Maqsad: LCP 2,5 s dan, CLS 0,1 dan, INP 200 ms dan kam.

Maxfiylik va shartlar matnini men tayyorlayman, lekin bu yurist xulosasi emas. O‘yinchilar orasida bolalar bo‘lishi mumkin, shuning uchun ma’lumot umuman kam yig‘iladi.

**Litsenziya jurnali [Siz]:** `docs/LICENSES.csv` — fayl, manba, muallif, litsenziya. Jurnalda yo‘q fayl topilsa, yig‘ish to‘xtaydi.

---

## 11. Bosqichlar va qabul mezonlari

Har bosqich oxirida: sinov → sizga natija → ma’lum kamchiliklar ro‘yxati → **sizning tasdig‘ingiz**.

| Bosqich | Nima tayyor bo‘ladi | Qachon “bo‘ldi” deymiz |
|---|---|---|
| 1. Hujjat | Shu fayl | Siz tasdiqlaysiz |
| 2. Prototip | City Coupe, Yashil vodiyning 3 km qismi, fizika, klaviatura/sensor, qayta start, FPS ko‘rsatkichi, sozlash paneli. Sodda shakllar | Haydash sizga yoqadi; bir xil yozuv Node va brauzerda bir xil natija beradi |
| 3. O‘yin halqasi | Yoqilg‘i, tanga, trik, kabina, nazorat nuqtasi, yaxshilash, garaj, saqlash | Boshidan yangi mashinagacha o‘ynab o‘tiladi |
| 4. Kontent | Avval 1 ta namuna mashina, tasdiqdan keyin qolganlari; 6 xarita, ob-havo, ovoz, arvoh, replay, foto, kunlik trassa | Hamma mashina va xarita o‘ynaladi; litsenziya jurnali to‘liq |
| 5. Sayt | Barcha sahifalar 3 tilda, reyting serveri | Sahifalar JavaScript’siz o‘qiladi, tezlik maqsadlari bajariladi |
| 6. Chiqarish | Optimallash, haqiqiy telefon sinovi, joylash, Android | O‘rtacha telefonda 60 FPS, birinchi yuklanish 10 MB dan kam |

**2-bosqichga kirmaydi:** tanga, yoqilg‘i, chiroyli model, ovoz, ob-havo. Avval haydash yoqishi kerak, qolgani shuning ustiga quriladi.

**Sinovlar:** fizika va iqtisod uchun avtomatik testlar, bir xillik testi (Chromium, Firefox, WebKit va Node), sahifa testlari, yuklanish hajmi nazorati. Haqiqiy telefon menda yo‘q: telefon sinovini siz havola orqali o‘tkazasiz, ekrandagi FPS ko‘rsatkichi natijani aytadi.

---

## 12. Xavflar

| Xavf | Nima qilamiz |
|---|---|
| Haydash zerikarli chiqadi | Prototip faqat shuni tekshiradi; sozlash paneli bilan birga topamiz |
| O‘rtacha telefonda 60 FPS chiqmaydi | 2-bosqichdan boshlab o‘lchaymiz, avtomatik pasaytirish bor |
| Juda tez mashina yerdan “o‘tib ketadi” | 1/120 qadam va uzluksiz to‘qnashuv tekshiruvi; Tovron tezligida alohida test |
| Rapier bo‘g‘inlari osma uchun yetarli silliq bo‘lmaydi | Zaxira usul: nur bilan o‘lchanadigan osma, `sim` ichida almashtiriladi |
| 11 ta sifatli model katta ish | Avval bitta namuna; qolganlari umumiy qismlardan (g‘ildirak, disk, oyna) foydalanadi |
| Google Play talabi | Yangi shaxsiy akkaunt uchun yopiq sinov kerak: kamida 12 kishi, uzluksiz 14 kun |

---

## 13. Sizdan keyinroq kerak bo‘ladi

Prototip uchun hech narsa kerak emas.

| Qachon | Nima |
|---|---|
| 4-bosqichdan oldin | Blender o‘rnatishga ruxsat (hozir kompyuterda topilmadi, bepul) |
| 5-bosqichdan oldin | Yakuniy nom, domen, Cloudflare akkaunti, saytda ko‘rinadigan ism va aloqa manzili |
| 6-bosqichda | Android telefon, Google Play akkaunti (bir martalik to‘lovli), 12 nafar sinovchi |

---

## 14. Manbalar

- [3726 MDPL: Summit Rush, App Store](https://apps.apple.com/us/app/3726-mdpl-summit-rush/id6835750140)
- [Summit Rush, itch.io (1)](https://slicky-puppy.itch.io/summit-rush), [(2)](https://suman-karki.itch.io/summit-rush)
- [Rapier: determinizm](https://rapier.rs/docs/user_guides/javascript/determinism)
- [Google Play: yangi shaxsiy akkauntlar uchun sinov talabi](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
- [Pontiac Tempest](https://www.supercars.net/blog/all-brands/pontiac/pontiac-tempest)
- Janr qoidalari: siz bergan “Hill Climb Racing master qo‘llanma” fayli
