# Summit Rush (ishchi nom)

**O‘ynash: https://summit-rush.onrender.com** (akkaunt, do‘stlar va onlayn poyga bilan; server uxlab qolgan bo‘lsa, birinchi ochilishi bir daqiqagacha kutdiradi). Darrov ochiladigan nusxa: https://uzb-ramos.github.io/Summit-Rush/ (akkauntlar bitta, ikkala manzilda ham ochiladi). Tuzilishi va cheklovlari: [docs/RENDER.md](docs/RENDER.md).

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **6-bosqich**: sayt uch tilda, onlayn server va O‘zbekistondagi serverga o‘rnatish to‘plami tayyor. O‘yin ham uch tilda (o‘zbek, rus, ingliz), belgilar bilan, telefon, planshet va kompyuter uchun alohida joylashadi. Login va parolli akkaunt, onlayn poyga (6 kishigacha), kunlik trassa reytingi, 30 mashina, garaj, yaxshilash va tuning (23 bo‘lim, tayyor to‘plamlar), do‘stlar bo‘limi (kod, chaqiruv, sovg‘a), vazifalar va kunlik sovg‘a, ob-havosi har xil 6 xarita, sinadigan va baland ko‘priklar, tanga, benzin, ovoz, arvoh, kunlik trassa, takror ko‘rish va foto rejimi.

```powershell
npm install
npm run dev
```

O‘yin `http://localhost:5190` da ochiladi. Shu Wi-Fi’dagi telefonda terminal ko‘rsatgan “Network” manzilini oching. Boshqalar bilan o‘ynash uchun yana server kerak: [Onlayn](#onlayn).

| Tugma | Vazifasi |
|---|---|
| → yoki D | Gaz (havoda old qism yuqoriga) |
| ← yoki A | Tormoz, to‘xtagach orqaga (havoda old qism pastga) |
| Bo‘shliq (Space) | Nitro: gazni ham o‘zi bosadi, o‘z balonidan yonadi: 10 soniyaga yetadi, bosmasangiz 17 soniyada 0 dan to‘ladi (telefon va planshetda alohida tugma) |
| R / Esc | Qayta start / pauza |
| M | Ovozni o‘chirish va yoqish |
| Garajda ← → va Enter | Mashina tanlash, haydash (sichqoncha yoki barmoq bilan sudrasangiz, mashina aylanadi) |
| Takrorda bo‘shliq, ← → | Yurgizish yoki to‘xtatish, yarim soniya surish (Shift bilan bitta kadr) |

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, unga `&map=qum` qo‘shilsa boshqa xaritada (`vodiy`, `qum`, `qor`, `botqoq`, `neft`, `tuz`, `samarqand`, `shahar`), `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?drive` menyusiz, `?intro=0` ochilish sahnasisiz, `?lang=ru` til. `npm run dev` da `?car=tovron` mashinani majburlaydi. `?seed` bilan yurilgan masofa yangi yo‘l ochmaydi. `#arvoh=…` — do‘st yurishi: uning yozuvi havolaning o‘zida, server kerak emas.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer, telefon va onlayn testlari (Chrome kerak). Onlayn testlar 4330-portda o‘z serverini ochadi |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |
| `sh art/cars/run.sh <kalit>` | Mashina modelini Blender’da qayta yasaydi (tavsifi `art/cars/specs`), natija `apps/game/src/assets/models` ga tushadi. Keyin `hulls`, `portraits` va `node tools/cards.ts <kalit>` |
| `npm run hulls` | Kuzov shakli o‘zgarsa, fizika konturini qayta hisoblaydi |
| `npm run portraits` | Mashina rasmlarini o‘yinning o‘zidan qayta oladi (Chrome kerak); `-- seasons` Premium plakatlarini. Xarita rasmlari `assets/photo` dagi suratlar |
| `node tools/cards.ts` | Menyu va saytdagi mashina kartalarini qayta yasaydi (`npm run dev` ishlab turganda) |
| `npm run icon` | Ilova, brauzer va sayt belgilarini `art/start` dagi rasmdan yig‘adi |
| `npm run scenes` | Ufqdagi orqa fon rasmlarini `world/panorama.ts` dagi sahnalardan qayta chizadi |

## Tillar va belgilar

Matn kodda o‘zbekcha yoziladi: `t('Haydash')`. Shu matnning o‘zi lug‘atda kalit bo‘ladi: `apps/game/src/lang/ru.ts` va `en.ts`. Yangi matn qo‘shilib, tarjimasi yozilmasa, `apps/game/test/lang.test.ts` yiqiladi va qaysi matn ekanini aytadi. Belgilar `apps/game/src/symbols.ts` da, kod bilan chizilgan.

## Narx va tezlik

Har mashinaning hayotdagi narxi (`dollars`) va tezligi (`kmh`) `packages/content/src/cars.ts` da. O‘yindagi eng yuqori tezlik ham xuddi shu, narx esa ikkalasidan `priceOf()` da chiqadi: arzon mashinada 3 barobar, qimmatida 1,5 barobar, tezrog‘i 15 foizgacha qimmat. Bir yurishdan ko‘pi bilan 4 000 tanga olinadi (`RUN_LIMIT`, `routes.ts`).

## Yurish qoidalari

- **Ag‘darilish**: tomi yerga tegishi bilan yurish tugaydi (`packages/sim/src/simulation.ts`). Singan ko‘prikdan tushayotganda pedal mashina yerga o‘tirguncha ishlamaydi, aks holda bosib turilgan gaz mashinalarning yarmini ag‘darib yuborardi.
- **Davom etish**: yurishda birinchisi bepul (`revive`), keyingisi reklama evaziga (`ad`).
- **Olmos va daraja**: `packages/content/src/levels.ts` — har darajaning narxi, tangasi va u ochadigan xarita. Olmoslar yo‘lga `packages/sim/src/items.ts` da qo‘yiladi.
- **Olmosni sarflash**: tanga yetmasa, 1 olmos 300 tanga o‘rnini bosadi (`GEM_COINS`), avval tasdiq oynasi ochiladi (`apps/game/src/swap.ts`). Narxi `gems` bilan yozilgan noyob qismlar va ulardan yig‘ilgan 3 to‘plam (`packages/content/src/styles.ts`) faqat olmosga olinadi.

## Reklama

Hozir reklama yo‘q: natija oynasida bo‘sh joy turadi va «Reklama» tugmasi «Hozircha reklama yo‘q» deydi. Ulash uchun bitta joy bor, `apps/game/src/ads.ts`:

```ts
setAds({ show: async (joy) => { /* reklamani `joy` elementida ko‘rsatish */ return 'watched' } })
```

`'watched'` qaytsa (reklama oxirigacha ko‘rildi), yurish davom etadi, `'closed'` yoki `'none'` qaytsa yo‘q. Ulangan kuni saytdagi “reklama yo‘q” degan jumlalar, maxfiylik sahifasi va `apps/site/public/_headers` dagi ruxsatlar ham o‘zgartirilishi kerak.

## Premium

Har oyning 1-kuni Toshkent vaqti bilan 00:00 da yangi mavsum boshlanadi: 50 daraja, bepul va pullik mukofotlar, har hafta yangi missiyalar. Qoidalari `packages/content/src/premium.ts` da, 12 oylik bezaklar bir yildan keyin takrorlanadi. Kod chiqarish va sotish: [docs/RENDER.md](docs/RENDER.md).

## Internetsiz o‘ynash

«O‘yinni yuklab olish» tugmasi hamma faylni (20 MB atrofida) brauzer xotirasiga oladi. Ro‘yxat va xizmatchini `tools/offline.ts` yig‘ishda yozadi, yangi nusxa chiqsa ortda o‘zi yangilanadi. `npm run dev` da va Android ilovasida bu tugma yo‘q.

## Saqlash

Saqlangan yozuv yangilanishda yo‘qolmaydi: `apps/game/src/save.ts` eski shaklni yangisiga o‘tkazadi, noma’lum qiymatni o‘chirmaydi va buzuq yozuvning nusxasini olib qo‘yadi. `apps/game/test/owned.json` — o‘yinchida bo‘lishi mumkin bo‘lgan hamma mashina, qism, xarita va hisoblar ro‘yxati. Undan hech narsa o‘chirilmaydi, yangisi qo‘shiladi: biror narsa o‘yindan tushib qolsa, test yiqiladi. Akkauntlar serverda qanday saqlanishi: [docs/ONLINE.md](docs/ONLINE.md).

## Onlayn

```powershell
npm run site
```

Sayt, o‘yin va onlayn server bitta portda ochiladi: `http://localhost:4321/game/`. Shu Wi-Fi’dagi telefon uchun manzilni server o‘zi yozadi. `npm run dev` dagi o‘yin ham onlayn uchun shu serverga ulanadi. Sozlamalar, tekshiruv qanday ishlashi: [docs/ONLINE.md](docs/ONLINE.md). Internetga chiqarish (`npm run deploy`): [docs/SERVER.md](docs/SERVER.md).

Android ilovasi: `npm run android`, tafsiloti [docs/ANDROID.md](docs/ANDROID.md).

Windows ilovasi, Google Play paketi va internetsiz bitta HTML fayl: `npm run nashr`, tafsiloti [docs/NASHR.md](docs/NASHR.md).

`#xona=KODI` havolasi to‘g‘ri xonaga olib kiradi.

## Sayt

```powershell
npm run site:build
npm run site
```

Sayt `http://localhost:4321` da ochiladi, o‘yin uning ichida `/game/` da turadi. Matnlar `apps/site/src/text` da (o‘zbek, rus, ingliz), ism va aloqa `apps/site/src/owner.ts` da, o‘yin nomi `packages/content/src/brand.ts` da.

| Buyruq | Nima qiladi |
|---|---|
| `npm run site:dev` | Matn yoki ko‘rinishni tahrirlash uchun (o‘yinsiz) |
| `npm run guide` | Qo‘llanmadagi raqamlarni o‘yin fizikasida qayta o‘lchaydi. Fizika, mashina yoki yo‘l o‘zgarsa shart, aks holda test yiqiladi. Bitta mashina o‘zgarsa: `npm run guide -- sedan` |
| `npm run shots` | Saytdagi rasm va videoni o‘yindan qayta oladi (video uchun `pip install imageio-ffmpeg` yoki `FFMPEG` manzili kerak) |

`SITE_URL` berilmasa, sahifalar qidiruv tizimlariga yopiq (`noindex`) yig‘iladi. Joylashda: `$env:SITE_URL='https://domen'; npm run site:build`, keyin `apps/site/dist` yuklanadi. Xavfsizlik sarlavhalari `apps/site/public/_headers` da.

## Yozuv, arvoh va kunlik trassa

Yurish tugma bosishlar ro‘yxati sifatida yoziladi (`packages/sim/src/replay.ts`), qisqa matnga aylantiriladi (`code.ts`) va arvoh sifatida ikkinchi dunyoda qayta haydaladi. Takror ko‘rish alohida: `apps/game/src/tape.ts` ekrandagi holatni soniyasiga 60 marta yozib boradi, shuning uchun lentani orqaga surish darhol ishlaydi.

Kunlik trassaga kuniga 5 marta chiqish mumkin (`DAILY_TRIES`, `packages/content/src/daily.ts`): birinchi start, qayta start va arvoh bilan bellashish bir xil sanaladi, ag‘darilgandan keyin davom etish sanalmaydi. Hisob o‘yinchi yozuvida (`daily`), akkaunt bilan qurilmalar orasida qo‘shiladi; akkauntsiz o‘ynalsa, har qurilmada alohida.

Kunlik trassalar ro‘yxati `packages/content/src/dailyList.ts` da, 90 kunlik, keyin boshidan. Fizika yoki yo‘l quruvchi o‘zgarsa, `$env:DAILY=1; npx vitest run daily` hammasini haydab tekshiradi.

## Tuzilishi

- `packages/content` — mashinalar, narxlar, yaxshilashlar, yo‘llar, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `packages/net` — brauzer va server orasidagi xabarlar, akkaunt so‘rovlari, tayyor ismlar va iboralar
- `apps/server` — server: akkauntlar, xonalar, kompyuter raqiblar, yurishni tekshirish, kunlik reyting
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `art/cars` — mashina modellarini yasaydigan Blender skriptlari
- `apps/site` — uch tilli sayt (Astro, tayyor HTML)
- `cpp` — yuborilgan C++ namunaning tuzatilgan nusxasi (o‘yindan mustaqil)
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar, `docs/LICENSES.csv` — litsenziya jurnali (yangi rasm yoki ovoz qo‘shilsa, shu yerga yoziladi)

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
