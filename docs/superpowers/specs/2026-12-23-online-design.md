# Onlayn poyga va yangi mashina nomlari

Foydalanuvchi so‘rovi (2026-12-23): mashinalar nomi hayotdagini eslatsin, lekin litsenziya talab qilmasin; o‘yinni boshqa odamlar bilan onlayn o‘ynash uchun server; o‘yin ustida ishlashda davom etish. Savol berilmadi: qarorlar quyida, foydalanuvchi natijani ko‘rib o‘zgartirishi mumkin.

## 1. Nomlar (bekor qilingan)

- (2026-12-23 da bekor qilindi: foydalanuvchi hayotdagi nom va oxirida “JGU” ni tanladi, masalan “Chevrolet Spark JGU”.) Avvalgi qoida: har nom — o‘zimiz to‘qigan zavod nomi va model.
- Hayotdagi mashinaga ishora **ma’noda yoki ohangda**, harflarda emas. Bitta harfi almashtirilgan brend (“Ferrani”) baribir adashtiradigan darajada o‘xshash hisoblanadi, shuning uchun bunday nom yo‘q.
- Haqiqiy brend va model nomi kodda ham, saytda ham yozilmaydi.
- Mashinaning ichki kaliti (`qadam`, `bekat`) o‘zgarmaydi: saqlangan garaj buzilmaydi. `id` yangi nomdan olinadi, eski `id` lar arvoh kodlari uchun `carById` da tan olinadi.

## 2. Onlayn poyga: yo‘llar

| Yo‘l | Afzali | Kamchiligi |
|---|---|---|
| Server hamma mashinani o‘zi hisoblaydi | Aldab bo‘lmaydi | Tugma kechikib ishlaydi; bitta poyga serverda juda qimmat |
| Tugmalar yuboriladi, har telefon hamma raqibni hisoblaydi | Ma’lumot kam, joylar aniq | 5 raqib = 5 ta qo‘shimcha fizika; arzon telefon sekinlashadi |
| **Har kim o‘z mashinasini hisoblaydi, joyini soniyasiga 20 marta yuboradi — tanlov** | Boshqaruv darhol javob beradi, telefon uchun yengil, uzilishga chidamli | Raqib ~0,1–0,2 soniya kechikib ko‘rinadi |

Mashinalar bir-biriga urilmaydi (arvoh kabi), shuning uchun kechikish natijaga ta’sir qilmaydi: o‘rin ekrandagi joy bilan emas, yurish vaqti bilan aniqlanadi.

## 3. O‘yinchi nima ko‘radi

- **Tez poyga:** hozir kirgan odamlar bilan. Ikki kishi yig‘ilsa, 10 soniyadan keyin boshlanadi; 6 kishigacha. Hammaga bir xil mashina va daraja (kunlik trassalar ro‘yxatidan: ular tekshirilgan).
- **Xona:** 4 belgili kod yoki havola. Xona egasi xarita va mashinani tanlaydi: hammaga bir xil yoki har kim o‘ziniki.
- **Kompyuter raqiblar** alohida yozuv bilan (“Kompyuter”). Soxta “onlayn o‘yinchi” yo‘q; ekrandagi son haqiqiy ulanishlar soni.
- Poygada to‘xtatib turish yo‘q. Yo‘l chizig‘ida raqiblarning nuqtalari, mashinalar ustida nomlari, tepada nechanchi o‘rinda ekani.
- Tugagach natijalar jadvali, o‘rin uchun tanga, “Yana poyga”.
- **Kunlik reyting:** o‘yinchi o‘zi rozi bo‘lsagina natijasi yuboriladi. Birinchi o‘rinning arvohi bilan bellashsa bo‘ladi.

## 4. Xavfsizlik va maxfiylik

- Akkaunt, email, chat, erkin matn yo‘q. Ism tayyor so‘zlardan: “Chaqqon Burgut 482”. Muloqot — oltita tayyor ibora.
- Server IP manzilni faqat xotirada, ulanishlar sonini cheklash uchun ishlatadi; diskka faqat kunlik natijalar yoziladi (ism, masofa, vaqt, tugmalar yozuvi, brauzer kalitining bir tomonlama izi) va 7 kundan keyin o‘chiriladi.
- Reytingga kiradigan yurish serverda o‘sha fizika bilan qayta haydab tekshiriladi (alohida oqimda). Tez poygada marraga yetganlar ham tekshiriladi.
- Vaqtni aldash: yurish vaqti server soatidan 4 soniyadan ortiq qolib ketsa, server vaqti olinadi.
- Har xabar turi, hajmi (64 KB) va tezligi tekshiriladi; bitta manzildan 30 tagacha ulanish.

## 5. Tuzilish

```
packages/net/     xabarlar shakli, ismlar, joy kodlash (o‘yin ham, server ham ishlatadi)
apps/server/      hub (kim qayerda), room (poyga holati), bots, board (kunlik reyting), judge (tekshiruvchi oqim), static (sayt)
apps/game/src/online/  link (ulanish, soat), lobby (oyna), race (raqiblar)
```

Bitta dastur sayt, o‘yin va onlaynni bitta portda beradi: `npm run site`. Bir Wi-Fi’dagi telefonlar kompyuter manzili orqali kiradi. Internetga chiqarish uchun hosting akkaunti foydalanuvchidan; joylash alohida ruxsat bilan.

**Bu bosqichda yo‘q:** akkaunt, doimiy do‘stlar ro‘yxati, ovozli aloqa, mavsumlar, bir nechta serverga bo‘linish.
