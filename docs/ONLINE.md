# Onlayn poyga serveri

Bitta Node dasturi (`apps/server`) uch ishni qiladi: saytni va o‘yinni beradi, onlayn poygalarni yurgizadi, kunlik trassa reytingini saqlaydi. Alohida ma’lumotlar bazasi kerak emas.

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
| `SITE_DIR` | `apps/site/dist` | Beriladigan sayt papkasi |
| `DATA_DIR` | `apps/server/data` | Kunlik reyting fayllari (`board-<kun>.json`). 7 kundan eski fayl o‘zi o‘chadi |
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

Xabarlar shakli `packages/net/src/protocol.ts` da. Uni o‘zgartirsangiz, `PROTOCOL` ni oshiring. Fizika o‘zgarsa, `PHYSICS_VERSION` ni oshirish yetarli: eski sahifa ochiq qolgan o‘yinchidan sahifani yangilash so‘raladi. Server va o‘yin doim bitta yig‘ishdan chiqishi kerak.

## Qancha odam sig‘adi

2026-12-23 da shu noutbukda (Ryzen 7 7445HS) o‘lchangan, hamma o‘yinchi 6 kishilik xonalarda soniyasiga 20 marta joy yuborgan, kompyuter raqiblarsiz:

| O‘yinchi | Bitta yadroning bandligi | Xotira | Javob vaqti (99%) |
|---|---|---|---|
| 60 | 3,7% | 139 MB | 1,5 ms |
| 300 | 11,2% | 142 MB | 4,7 ms |

O‘yinchilar shu kompyuterning o‘zidagi dastur edi, ya’ni internet kechikishi bu yerda yo‘q. Kompyuter raqiblar va yurishni tekshirish qo‘shimcha yuk beradi.

## Internetga chiqarish

Hali qilinmagan: buning uchun domen va server akkaunti egasidan kerak. Kerakli narsa: Node (26-versiyada sinalgan) doim ishlab turadigan kichik server (VPS yoki doimiy ishlaydigan konteyner), oldida HTTPS beradigan proksi (masalan, Caddy yoki nginx). Faqat fayl beradigan hosting (GitHub Pages, oddiy Cloudflare Pages) o‘yinni ochadi, lekin onlayn poyga ishlamaydi: o‘yin “Serverga ulanib bo‘lmadi” deydi, yolg‘iz o‘ynash esa davom etadi.

Tartibi:

1. `$env:SITE_URL='https://domen'; npm run site:build` va `npm run server:build`.
2. Serverga ko‘chiriladi: `apps/server/dist`, `apps/site/dist`. Kutubxonalar yig‘ishda ichiga qo‘shilgan, u yerda `npm install` kerak emas.
3. `PORT=4321 TRUST_PROXY=1 SITE_DIR=… DATA_DIR=… node main.js`, qulasa o‘zi qayta yoqiladigan xizmat sifatida.
4. Proksi hamma so‘rovni shu portga beradi va `/ws` da WebSocket’ni o‘tkazadi.

Ikki nusxa server yoqilmaydi: xonalar bitta dastur xotirasida turadi.
