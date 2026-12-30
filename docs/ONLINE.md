# Onlayn poyga serveri

Bitta Node dasturi (`apps/server`) to‘rt ishni qiladi: saytni va o‘yinni beradi, akkauntlarni saqlaydi, onlayn poygalarni yurgizadi, kunlik trassa reytingini yuritadi. Alohida ma’lumotlar bazasi kerak emas. Kunlik trassa va kunlik sovg‘a Toshkent vaqti bilan yarim tunda almashadi.

## Ishga tushirish

```powershell
npm run site:build
```

```powershell
npm run site
```

- Shu kompyuterda: `http://localhost:4321/game/`
- Shu Wi-Fi’dagi telefonda: server yozib chiqargan `http://192.168.…:4321/game/` manzili. O‘yindagi “Onlayn” oynasi ham shu manzilni ko‘rsatadi. Windows birinchi marta “ruxsat berilsinmi?” deb so‘raydi: “Xususiy tarmoqlar” uchun ruxsat bering, aks holda telefon ulana olmaydi.
- O‘yin kodi ustida ishlayotganda: `npm run site` va `npm run dev` ni birga yoqing. `npm run dev` ochgan o‘yin (`:5190`) onlayn uchun shu serverga ulanadi.

## Sozlamalar

| O‘zgaruvchi | Odatiy | Nima qiladi |
|---|---|---|
| `PORT` | `4321` | Port |
| `HOST` | hamma manzil | Faqat shu manzilda tinglaydi. Oldida proksi tursa `127.0.0.1` |
| `PLACE` | bo‘sh | Server turgan joy, masalan `Toshkent, Oʻzbekiston`: “Onlayn” oynasida javob vaqti yonida ko‘rinadi |
| `SITE_DIR` | `apps/site/dist` | Beriladigan sayt papkasi |
| `DATA_DIR` | `apps/server/data` | Kunlik reyting (`board-<kun>.json`, 7 kundan keyin o‘zi o‘chadi) do‘stlar bo‘limi (`friends-<belgi>.json`) va akkauntlar (`accounts/<belgi>.json`, o‘chirilganlari raqami `erased.json`). Server ko‘chirilsa, shu papkani ham olib o‘ting |
| `MAX_BOTS` | `12` | Butun serverdagi kompyuter raqiblar chegarasi: ular protsessorni eng ko‘p ishlatadi |
| `OWNER_LOGIN` | bo‘sh | O‘yin egasining logini: shu akkaunt Premium kodlarini chiqaradi ([RENDER.md](RENDER.md)) |
| `RACE_M` | xaritaga qarab | Hamma poyga uchun bir xil uzunlik. Faqat sinov uchun |
| `TRUST_PROXY` | o‘chiq | `1` bo‘lsa, o‘yinchi manzili `X-Forwarded-For` ning oxirgi qiymatidan olinadi. Faqat oldida o‘z proksingiz turganda yoqing |

`GET /health` server holatini beradi: `{"ok":true,"online":3,"rooms":1,"checking":0}`.

## Qanday ishlaydi

- Har kimning mashinasini o‘z brauzeri hisoblaydi va joyini soniyasiga 20 marta yuboradi (35 bayt). Server ularni yig‘ib, xonadagilarga tarqatadi. To‘qnashuv yo‘q.
- Poyga hammada bir vaqtda boshlanadi: o‘yin server soatini o‘lchab, sanoqni shunga moslaydi.
- Marrada brauzer pedal bosishlar yozuvini yuboradi. Tez poyga va kunlik reytingda server uni alohida oqimda qayta haydaydi (yurishga qarab 1–3 soniya): masofa va vaqt bir xil chiqmasa, natija hisoblanmaydi. Kod bilan ochilgan xonada bu tekshiruv qilinmaydi. Tekshiruv navbatida 8 tadan ko‘p yurish tursa, tez poyga natijasi ham tekshiruvsiz qoladi; reyting esa hech qachon tekshirilmagan yurishni olmaydi.
- To‘r raketasi: joylari yo‘l urug‘idan chiqadi (`placeRockets`), shuning uchun hammada bir xil. Otishni server hal qiladi (`fire` → `web`): otgan odam raketaga yetib borgan, nishon esa himoyasiz bo‘lishi kerak. To‘r 5 soniya ushlaydi, keyin 9 soniya himoya beradi. To‘r pedal yozuviga ham tushadi va server uni aytilganidan ko‘p bo‘lsa rad etadi.
- Aloqa uzilsa, o‘rin 20 soniya saqlanadi.
- Har kim garajida turgan o‘z mashinasida, o‘z yaxshilashlari bilan yuradi (xonaning o‘zida ham almashtirsa bo‘ladi). Hammaniki birdek pasaytiriladi: `RACE_TRIM` (`packages/content/src/upgrades.ts`) — dvigatel 92%, eng yuqori tezlik 94%, nitro 85%. Yozuvda `race` belgisi turadi: to‘liq kuchdagi yurish poygada hisobga olinmaydi.
- Yo‘l — xaritaning asosiy yo‘li: u 30 mashinaning hammasi bilan tekshirilgan. Kompyuter raqiblarning mashinasi narxi bo‘yicha o‘yinchinikiga yaqin olinadi.
- Nom takrorlanmaydi. Do‘stlar va kod bilan ochilgan xonada akkaunt logini ko‘rinadi: brauzer `/api` dan 2 daqiqalik belgi oladi (`do: 'ticket'`) va uni onlayn ulanishda ko‘rsatadi (`sign`), shuning uchun birovning logini bilan kirib bo‘lmaydi. Notanishlar poygasi va reytingda tayyor so‘zlardan tuzilgan ism chiqadi; u ham do‘stlar daftarida yoki xonada band bo‘lsa, server boshqasini beradi (`named`).
- Yozishma tayyor iboralardan iborat. Erkin matn serverda umuman qabul qilinmaydi.

## Akkauntlar

- So‘rovlar `POST /api` ga boradi (`packages/net/src/account.ts`): ochish, kirish, saqlash, chiqish, parol almashtirish, o‘chirish. Boshqa saytdan kelgan so‘rov rad etiladi.
- Parol qurilmadan chiqmaydi: brauzer undan iz hisoblaydi, server esa izni tuzlab (scrypt) saqlaydi. Parolni tiklash yo‘q.
- Qurilma tasodifiy belgili cookie bilan taniladi (`sr_device`, faqat `/api` uchun). Brauzer xotirasi tozalansa ham, server shu qurilmadagi akkauntlarni qaytaradi va o‘yin eng boyini o‘zi ochadi. “Chiqish” bosilsa, bu bog‘lanish uziladi.
- “Eng zo‘r” akkaunt garajining umumiy qiymati bilan tanlanadi: tanga, mashinalar, yaxshilashlar.
- Ikki qurilma bir vaqtda yozsa, server ikkinchisiga ziddiyatni aytadi, brauzer ikkala o‘zgarishni qo‘shib qayta yuboradi. Tanga farqlari qo‘shiladi, mashina va rekordlarning ko‘pi qoladi.
- Server akkauntni unutsa (yozuvlari o‘chsa), o‘yin uni qurilmadagi nusxadan parolsiz tiklaydi (`back`). Buning uchun serverga parol izi emas, qurilmada turgan `sha256(iz + tuz)` ketadi. Har ochilgan nusxaning o‘z belgisi bor (`line`): u almashgan bo‘lsa, ikki qurilmadagi tanga qo‘shilmaydi, ko‘pi olinadi. Ikkinchi qurilma parolni bir marta qayta kiritadi. Egasi o‘chirgan akkaunt raqami `erased.json` da turadi va tiklanmaydi.
- Bitta login — bitta akkaunt. Mavjud login va to‘g‘ri parol bilan “Yangi akkaunt” bosilsa ham o‘sha akkaunt ochiladi; qurilmada shu login bilan alohida nusxa qolgan bo‘lsa, yutug‘i server akkauntiga qo‘shiladi.
- Boshqa qurilmada parolsiz ochish: “Akkaunt” → “Boshqa qurilmada ochish” QR kod va 6 belgili kod ko‘rsatadi (`do: 'link'`), u bir marta va 10 daqiqa ishlaydi. QR `#kirish=KOD` havolasini ochadi (`apps/game/src/account/qr.ts`).
- Internet yo‘q bo‘lsa, akkaunt shu qurilmada ochiladi va ulanish paydo bo‘lgach serverga yoziladi.
- Chegaralar: bitta manzildan soatiga 60 ta yangi akkaunt, bitta loginga 15 daqiqada 10 ta parol, akkauntga 12 ta qurilma. Ikki yil kirilmagan akkaunt o‘chiriladi.
- Buzilgan fayl `.bad` nomi bilan chetga olinadi, qolganlari ishlayveradi.

## Do‘stlar bo‘limi

- O‘yinchi bo‘limni o‘zi yoqadi. Shunda brauzer tasodifiy kalit yaratadi, server esa 6 belgili kod beradi. Telefon raqami so‘ralmaydi.
- Do‘st kod, havola (`#dost=KOD`) yoki bitta xonada turganda “Do‘st bo‘lish” tugmasi bilan taklif qilinadi. Ro‘yxatga faqat ikkinchi tomon qabul qilsa tushadi. Rad etilgan odamga bu aytilmaydi va u qayta so‘rasa ham ko‘rinmaydi.
- Holatlar: garajda, yakka yuryapti, xonada, poygada, necha kun oldin kirgan. “Chaqirish” xona ochadi va do‘stning ekraniga taklif chiqaradi: garajda ham, yakka yurishda ham. Bitta do‘stni 8 soniyada bir marta chaqirsa bo‘ladi.
- Har do‘stga kuniga bitta sovg‘a (50 tanga) yuboriladi. Tangalar brauzerda turgani uchun bu hisobni buzish mumkin; foydasi yo‘q, chunki tanga reytingga ta’sir qilmaydi.
- Chegaralar: 50 do‘st, 20 javobsiz so‘rov, 10 yig‘ilgan sovg‘a. Kodni taxmin qilib chiqishga yo‘l yo‘q: ketma-ket 12 ta so‘rovdan keyin 10 soniyada bitta.
- Saqlash: `DATA_DIR` ichida, kalitning o‘zi emas, izi (sha256) yoziladi. 180 kun kirmagan o‘yinchi o‘chiriladi. “Bo‘limni o‘chirish” hammasini darrov o‘chiradi. Buzilgan fayl `.bad` nomi bilan chetga olinadi, qolganlari ishlayveradi.
- Kalit brauzerda turadi, akkaunt ochilgan bo‘lsa u bilan birga ko‘chadi: telefon va kompyuterda bitta kod bo‘ladi. Akkauntsiz o‘ynalsa va brauzer tozalansa, eski kod qaytmaydi.

Xabarlar shakli `packages/net/src/protocol.ts` da. Uni o‘zgartirsangiz, `PROTOCOL` ni oshiring. Fizika o‘zgarsa, `PHYSICS_VERSION` ni oshirish yetarli: eski sahifa ochiq qolgan o‘yinchidan sahifani yangilash so‘raladi. Server va o‘yin doim bitta yig‘ishdan chiqishi kerak.

## Qancha odam sig‘adi

2026-12-23 da shu noutbukda (Ryzen 7 7445HS) o‘lchangan, hamma o‘yinchi 6 kishilik xonalarda soniyasiga 20 marta joy yuborgan, kompyuter raqiblarsiz:

| O‘yinchi | Bitta yadroning bandligi | Xotira | Javob vaqti (99%) |
|---|---|---|---|
| 60 | 3,7% | 139 MB | 1,5 ms |
| 300 | 11,2% | 142 MB | 4,7 ms |

O‘yinchilar shu kompyuterning o‘zidagi dastur edi, ya’ni internet kechikishi bu yerda yo‘q. Kompyuter raqiblar va yurishni tekshirish qo‘shimcha yuk beradi.

## Internetga chiqarish

To‘plam tayyor, hali joylanmagan: server va domenni egasi ijaraga oladi. O‘zbekistondagi provayderlar, bitta buyruqli o‘rnatish va yangilash: [SERVER.md](SERVER.md).

Faqat fayl beradigan hosting (GitHub Pages, oddiy Cloudflare Pages) o‘yinning o‘zini beradi, akkaunt va onlayn bo‘limlar esa boshqa manzildagi serverdan keladi: nusxa `VITE_ONLINE=wss://server/ws` bilan yig‘iladi, serverda esa shu nusxaning manzili `ALSO` ga yoziladi. U yerga cookie bormaydi, qurilma belgisi brauzer xotirasida turadi. `VITE_ONLINE=off` butunlay serversiz nusxa yig‘adi: o‘yin login so‘ramaydi va bu bo‘limlarda sababini aytadi. Hamma narsa bilan joylash: [RENDER.md](RENDER.md). Ikki nusxa server yoqilmaydi: xonalar bitta dastur xotirasida turadi.
