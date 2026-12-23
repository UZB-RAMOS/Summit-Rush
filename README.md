# Summit Rush (ishchi nom)

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **6-bosqich**: sayt uch tilda, onlayn server va O‘zbekistondagi serverga o‘rnatish to‘plami tayyor, hali internetga joylanmagan. O‘yinda onlayn poyga (6 kishigacha), kunlik trassa reytingi, 28 mashina, garaj, yaxshilash va tuning (23 bo‘lim, tayyor to‘plamlar), do‘stlar bo‘limi (kod, chaqiruv, sovg‘a), vazifalar va kunlik sovg‘a, ob-havosi har xil 6 xarita, sinadigan va baland ko‘priklar, tanga, benzin, ovoz, arvoh, kunlik trassa, takror ko‘rish va foto rejimi.

```powershell
npm install
npm run dev
```

O‘yin `http://localhost:5190` da ochiladi. Shu Wi-Fi’dagi telefonda terminal ko‘rsatgan “Network” manzilini oching. Boshqalar bilan o‘ynash uchun yana server kerak: [Onlayn](#onlayn).

| Tugma | Vazifasi |
|---|---|
| → yoki D | Gaz (havoda old qism yuqoriga) |
| ← yoki A | Tormoz, to‘xtagach orqaga (havoda old qism pastga) |
| R / Esc | Qayta start / pauza |
| M | Ovozni o‘chirish va yoqish |
| Garajda ← → va Enter | Mashina tanlash, haydash (sichqoncha yoki barmoq bilan sudrasangiz, mashina aylanadi) |
| Takrorda bo‘shliq, ← → | Yurgizish yoki to‘xtatish, yarim soniya surish (Shift bilan bitta kadr) |

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, unga `&map=qum` qo‘shilsa boshqa xaritada (`vodiy`, `qum`, `qor`, `botqoq`, `neft`, `tuz`), `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?drive` menyusiz, `?intro=0` ochilish sahnasisiz. `npm run dev` da `?car=tovron` mashinani majburlaydi. `?seed` bilan yurilgan masofa yangi yo‘l ochmaydi. `#arvoh=…` — do‘st yurishi: uning yozuvi havolaning o‘zida, server kerak emas.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer, telefon va onlayn testlari (Chrome kerak). Onlayn testlar 4330-portda o‘z serverini ochadi |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |
| `npm run hulls` | Kuzov shakli o‘zgarsa, fizika konturini qayta hisoblaydi |
| `npm run portraits` | Menyudagi kichik mashina va xarita rasmlarini o‘yinning o‘zidan qayta oladi (Chrome kerak); `-- maps` faqat xaritalarni |
| `npm run scenes` | Ufqdagi orqa fon rasmlarini `world/panorama.ts` dagi sahnalardan qayta chizadi |

## Onlayn

```powershell
npm run site
```

Sayt, o‘yin va onlayn server bitta portda ochiladi: `http://localhost:4321/game/`. Shu Wi-Fi’dagi telefon uchun manzilni server o‘zi yozadi. `npm run dev` dagi o‘yin ham onlayn uchun shu serverga ulanadi. Sozlamalar, tekshiruv qanday ishlashi: [docs/ONLINE.md](docs/ONLINE.md). Internetga chiqarish (`npm run deploy`): [docs/SERVER.md](docs/SERVER.md).

Android ilovasi: `npm run android`, tafsiloti [docs/ANDROID.md](docs/ANDROID.md).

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
| `npm run guide` | Qo‘llanmadagi raqamlarni o‘yin fizikasida qayta o‘lchaydi. Fizika, mashina yoki yo‘l o‘zgarsa shart, aks holda test yiqiladi. Bitta mashina o‘zgarsa: `npm run guide -- qadam` |
| `npm run shots` | Saytdagi rasm va videoni o‘yindan qayta oladi (video uchun `pip install imageio-ffmpeg` yoki `FFMPEG` manzili kerak) |

`SITE_URL` berilmasa, sahifalar qidiruv tizimlariga yopiq (`noindex`) yig‘iladi. Joylashda: `$env:SITE_URL='https://domen'; npm run site:build`, keyin `apps/site/dist` yuklanadi. Xavfsizlik sarlavhalari `apps/site/public/_headers` da.

## Yozuv, arvoh va kunlik trassa

Yurish tugma bosishlar ro‘yxati sifatida yoziladi (`packages/sim/src/replay.ts`), qisqa matnga aylantiriladi (`code.ts`) va arvoh sifatida ikkinchi dunyoda qayta haydaladi. Takror ko‘rish alohida: `apps/game/src/tape.ts` ekrandagi holatni soniyasiga 60 marta yozib boradi, shuning uchun lentani orqaga surish darhol ishlaydi.

Kunlik trassalar ro‘yxati `packages/content/src/dailyList.ts` da, 90 kunlik, keyin boshidan. Fizika yoki yo‘l quruvchi o‘zgarsa, `$env:DAILY=1; npx vitest run daily` hammasini haydab tekshiradi.

## Tuzilishi

- `packages/content` — mashinalar, narxlar, yaxshilashlar, yo‘llar, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `packages/net` — brauzer va server orasidagi xabarlar, tayyor ismlar va iboralar
- `apps/server` — onlayn server: xonalar, kompyuter raqiblar, yurishni tekshirish, kunlik reyting
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `apps/site` — uch tilli sayt (Astro, tayyor HTML)
- `cpp` — yuborilgan C++ namunaning tuzatilgan nusxasi (o‘yindan mustaqil)
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar, `docs/LICENSES.csv` — litsenziya jurnali (yangi rasm yoki ovoz qo‘shilsa, shu yerga yoziladi)

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
