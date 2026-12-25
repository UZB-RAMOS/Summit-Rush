# O‘yinni O‘zbekistondagi serverga chiqarish

To‘plam tayyor: bitta buyruq sayt, o‘yin va onlayn serverni yig‘adi, serverga yuboradi va o‘rnatadi. Server ijarasi, domen va to‘lovni egasi o‘zi qiladi.

## 1. Server ijarasi

Kerakli server: Ubuntu 22.04 yoki 24.04, `root` huquqi, o‘zining IPv4 manzili, kamida 1 yadro va 1 GB xotira. 2 yadro yaxshiroq: marradagi tekshiruv alohida yadroda ishlaydi. Dastur o‘lchovda 140 MB atrofida xotira olgan.

2026-12-23 da provayderlarning o‘z sahifalarida ko‘rilgan narxlar (buyurtmadan oldin qayta tekshiring):

| Provayder | Eng kichik mos tarif | Narxi, oyiga | Izoh |
|---|---|---|---|
| [Hostmaster.uz](https://hostmaster.uz/vds/tariffs/) | SSD Universal: 2 yadro, 2 GB, 30 GB SSD, 1 ta IP | 119 900 so‘m | Toshkentda, Ubuntu bor, internet va TAS-IX 100 Mbit/s. **Tavsiya** |
| [Airnet](https://airnet.uz/uz/vds) | 2 yadro, 4 GB, 50 GB SSD, 1 ta IP | 250 000 so‘m | Ubuntu 24.04 bor, TAS-IX 1 Gbit/s |
| [aHOST](https://www.ahost.uz/uz/vds) | sahifada tarif narxi ko‘rinmadi | so‘raladi | Germaniyada ham serverlari bor: O‘zbekistondagisini so‘rang |
| [UZSCINET](https://uzsci.net/en/vps/) | hozir sotilmayapti | — | Sahifasida “uskuna yangilanmoqda” deyilgan |

Provayderdan bitta narsani yozma so‘rang: “Server jismonan O‘zbekistonda turadimi va TAS-IX’ga ulanganmi?”

## 2. Domen

`.uz` domen: [Airnet](https://airnet.uz/uz/domains) 27 000 so‘m, [Eskiz](https://eskiz.uz/uz/domain) 29 000 so‘m (2026-12-23 dagi narx). Domen olishdan oldin o‘yinning yakuniy nomi tanlangan bo‘lishi kerak: hozirgi nom vaqtincha.

Domen sozlamasida **A** yozuvi server IP manziliga qaratiladi (`@` uchun, xohlasangiz `www` uchun ham). HTTPS sertifikatini server o‘zi oladi va yangilab turadi.

## 3. O‘rnatish

Loyiha papkasida, manzil va domenni o‘zingiznikiga almashtirib:

```powershell
npm run deploy -- root@1.2.3.4 domen.uz
```

Birinchi marta `ssh` server barmoq izini tasdiqlashni so‘raydi (`yes`), keyin provayder bergan parolni. Parol faqat shu oynaga yoziladi, hech qayerga saqlanmaydi.

Domen hali yo‘q bo‘lsa, `npm run deploy -- root@1.2.3.4` ham ishlaydi: o‘yin `http://1.2.3.4/game/` da ochiladi. Bu faqat sinash uchun, HTTPS bo‘lmaydi va qidiruv tizimlariga yopiq turadi.

Skript ([deploy/setup.sh](../deploy/setup.sh)) nima qiladi:

- Node’ning sinalgan versiyasini nodejs.org dan oladi va yig‘indisini tekshiradi; Caddy’ni rasmiy manbasidan o‘rnatadi.
- O‘yinni huquqi cheklangan `poyga` foydalanuvchisi nomidan xizmat qilib yoqadi: qulasa yoki server o‘chib yonsa, o‘zi ko‘tariladi. Faqat `/var/lib/poyga` ga yoza oladi.
- O‘yin porti tashqaridan yopiq, hamma so‘rov HTTPS orqali kiradi.
- 80-portda boshqa sayt tursa, tegmaydi va to‘xtaydi.

## 4. Yangilash va kuzatish

Yangilash ham o‘sha buyruq. Yangi nusxa ishga tushmasa, oldingisi o‘zi qaytariladi. Yangilanish paytida xonalar yopiladi: ketayotgan poyga uziladi.

Serverda:

| Buyruq | Nima ko‘rsatadi |
|---|---|
| `systemctl status poyga` | ishlayaptimi |
| `journalctl -u poyga -n 50` | oxirgi xabarlar |
| `curl -s localhost:4321/health` | nechta odam va xona bor |
| `nano /etc/poyga.env`, keyin `systemctl restart poyga` | sozlamalar |

`/etc/poyga.env` ga qo‘shsa bo‘ladigan sozlamalar: `GOOGLE_CLIENT_ID` (Google bilan kirish, olish tartibi [RENDER.md](RENDER.md) da), `ALSO` (o‘yinning shu serverga ulanadigan boshqa manzili). `DATABASE_URL` bu yerda kerak emas: disk doimiy, yozuvlar o‘chmaydi.

### Zaxira nusxa

Akkauntlar (login, parol izi, tanga va mashinalar) serverda, `/var/lib/poyga/accounts` da turadi. Disk buzilsa, har akkaunt faqat egasi o‘yinni o‘z qurilmasida ochgandagina tiklanadi, do‘stlar ro‘yxati esa qaytmaydi. Haftada bir marta shu kompyuterga ko‘chirib oling:

```powershell
scp -r root@1.2.3.4:/var/lib/poyga zaxira-poyga
```

Yangilash (`npm run deploy`) bu papkaga tegmaydi. Boshqa serverga ko‘chganda uni birga olib o‘ting, egasi `poyga` bo‘lsin: `chown -R poyga:poyga /var/lib/poyga`. Nusxani hech kimga bermang.

## Server joyi

O‘yindagi “Server: Toshkent, Oʻzbekiston, javob 12 ms” yozuvi `/etc/poyga.env` dagi `PLACE` dan, maxfiylik sahifasidagisi `apps/site/src/owner.ts` dagi `SERVER_PLACE` dan olinadi. Server boshqa shahar yoki davlatda bo‘lsa, ikkalasini ham to‘g‘rilang. Lokal ishlaganda joy ko‘rsatilmaydi.

## Hali tekshirilmagan

`setup.sh` haqiqiy Linux’da sinalmagan: bu kompyuterda Linux yo‘q. Git Bash’da tizim buyruqlarining soxta nusxalari va haqiqiy o‘yin serveri bilan tekshirilgan: birinchi o‘rnatish, yangilash, domen ulanmagan holat, buzuq nusxadan qaytish, band port, almashtirilgan Node fayli. systemd va Caddy sozlamasi, sertifikat olish hamda parol bilan yuborish birinchi haqiqiy o‘rnatishda ko‘riladi.
