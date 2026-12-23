# Onlayn poyga serveri

Bitta Node dasturi (`apps/server`) uch ishni qiladi: saytni va o‘yinni beradi, onlayn poygalarni yurgizadi, kunlik trassa reytingini saqlaydi. Alohida ma’lumotlar bazasi kerak emas. Kunlik trassa va kunlik sovg‘a Toshkent vaqti bilan yarim tunda almashadi.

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
| `DATA_DIR` | `apps/server/data` | Kunlik reyting (`board-<kun>.json`, 7 kundan keyin o‘zi o‘chadi) va do‘stlar bo‘limi (`friends-<belgi>.json`). Server ko‘chirilsa, shu papkani ham olib o‘ting |
| `MAX_BOTS` | `12` | Butun serverdagi kompyuter raqiblar chegarasi: ular protsessorni eng ko‘p ishlatadi |
| `RACE_M` | xaritaga qarab | Hamma poyga uchun bir xil uzunlik. Faqat sinov uchun |
| `TRUST_PROXY` | o‘chiq | `1` bo‘lsa, o‘yinchi manzili `X-Forwarded-For` ning oxirgi qiymatidan olinadi. Faqat oldida o‘z proksingiz turganda yoqing |

`GET /health` server holatini beradi: `{"ok":true,"online":3,"rooms":1,"checking":0}`.

## Qanday ishlaydi

- Har kimning mashinasini o‘z brauzeri hisoblaydi va joyini soniyasiga 20 marta yuboradi (35 bayt). Server ularni yig‘ib, xonadagilarga tarqatadi. To‘qnashuv yo‘q.
- Poyga hammada bir vaqtda boshlanadi: o‘yin server soatini o‘lchab, sanoqni shunga moslaydi.
- Marrada brauzer pedal bosishlar yozuvini yuboradi. Tez poyga va kunlik reytingda server uni alohida oqimda qayta haydaydi (yurishga qarab 1–3 soniya): masofa va vaqt bir xil chiqmasa, natija hisoblanmaydi. Kod bilan ochilgan xonada bu tekshiruv qilinmaydi. Tekshiruv navbatida 8 tadan ko‘p yurish tursa, tez poyga natijasi ham tekshiruvsiz qoladi; reyting esa hech qachon tekshirilmagan yurishni olmaydi.
- Aloqa uzilsa, o‘rin 20 soniya saqlanadi.
- Ism tayyor so‘zlardan, yozishma tayyor iboralardan iborat. Erkin matn serverda umuman qabul qilinmaydi.

## Do‘stlar bo‘limi

- O‘yinchi bo‘limni o‘zi yoqadi. Shunda brauzer tasodifiy kalit yaratadi, server esa 6 belgili kod beradi. Akkaunt, parol va telefon raqami yo‘q.
- Do‘st kod, havola (`#dost=KOD`) yoki bitta xonada turganda “Do‘st bo‘lish” tugmasi bilan taklif qilinadi. Ro‘yxatga faqat ikkinchi tomon qabul qilsa tushadi. Rad etilgan odamga bu aytilmaydi va u qayta so‘rasa ham ko‘rinmaydi.
- Holatlar: garajda, yakka yuryapti, xonada, poygada, necha kun oldin kirgan. “Chaqirish” xona ochadi va do‘stning ekraniga taklif chiqaradi: garajda ham, yakka yurishda ham. Bitta do‘stni 8 soniyada bir marta chaqirsa bo‘ladi.
- Har do‘stga kuniga bitta sovg‘a (100 tanga) yuboriladi. Tangalar brauzerda turgani uchun bu hisobni buzish mumkin; foydasi yo‘q, chunki tanga reytingga ta’sir qilmaydi.
- Chegaralar: 50 do‘st, 20 javobsiz so‘rov, 10 yig‘ilgan sovg‘a. Kodni taxmin qilib chiqishga yo‘l yo‘q: ketma-ket 12 ta so‘rovdan keyin 10 soniyada bitta.
- Saqlash: `DATA_DIR` ichida, kalitning o‘zi emas, izi (sha256) yoziladi. 180 kun kirmagan o‘yinchi o‘chiriladi. “Bo‘limni o‘chirish” hammasini darrov o‘chiradi. Buzilgan fayl `.bad` nomi bilan chetga olinadi, qolganlari ishlayveradi.
- Kalit bitta brauzerda turadi: telefon va kompyuterda ikki xil kod bo‘ladi, brauzer tozalansa eski kod qaytmaydi. Buni hal qilish uchun akkaunt kerak bo‘lardi.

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

Faqat fayl beradigan hosting (GitHub Pages, oddiy Cloudflare Pages) o‘yinni ochadi, lekin onlayn poyga ishlamaydi: o‘yin “Serverga ulanib bo‘lmadi” deydi, yolg‘iz o‘ynash esa davom etadi. Ikki nusxa server yoqilmaydi: xonalar bitta dastur xotirasida turadi.
