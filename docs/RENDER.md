# Internetdagi nusxalar

| Qayerda | Nima ishlaydi | Yangilanishi |
|---|---|---|
| [uzb-ramos.github.io/Summit-Rush](https://uzb-ramos.github.io/Summit-Rush/) (GitHub Pages) | O‘yinning o‘zi: 30 mashina, 6 xarita, tuning, kunlik trassa. Akkaunt, do‘stlar, onlayn poyga va reyting **yo‘q**, chunki u yerda server yo‘q | `main` ga har push’dan keyin o‘zi (`.github/workflows/deploy.yml`) |
| [summit-rush.onrender.com](https://summit-rush.onrender.com/) (Render, bepul tarif, Frankfurt) | Hammasi: sayt, o‘yin, akkaunt, do‘stlar, onlayn poyga | `main` ga har push’dan keyin o‘zi (`render.yaml`) |

## Render’ga ulash

2026-12-25 da ulangan. Boshqa hisobga qayta joylash kerak bo‘lsa:

1. [Deploy to Render](https://render.com/deploy?repo=https://github.com/UZB-RAMOS/Summit-Rush) havolasini oching va GitHub orqali kiring.
2. **Apply** (yoki **Deploy**) tugmasini bosing. Sozlamalar `render.yaml` dan olinadi.
3. Yig‘ish tugagach, Render `https://….onrender.com` ko‘rinishidagi manzilni beradi. O‘yin shu manzilda, `/game/` da.

## Bepul tarifning cheklovlari

[Render hujjatida](https://render.com/docs/free) yozilgan (2026-12-25 da o‘qilgan):

- 15 daqiqa hech kim kirmasa, server uxlaydi. Keyingi kirishda bir daqiqacha uyg‘onadi.
- Server uxlasa yoki qayta yoqilsa, undagi fayllar **o‘chib ketadi**. Bu yerda ular akkauntlar, do‘stlar ro‘yxati va reyting.
- Akkaunt o‘yinchi o‘yinni o‘sha qurilmada keyingi ochganida o‘zi tiklanadi (tanga, mashina, rekordlar bilan). Ungacha boshqa qurilmadan kirib bo‘lmaydi, bo‘sh qolgan loginni boshqa odam olib qo‘yishi mumkin. Do‘stlar va reyting tiklanmaydi.
- Bepul tarifga doimiy disk ulab bo‘lmaydi.

Hammasi doimiy saqlanishi uchun pullik tarif va disk kerak. Unda `render.yaml` da `plan` almashtiriladi va xizmatga shu qatorlar qo‘shiladi:

```yaml
    disk:
      name: malumot
      mountPath: /var/data
      sizeGB: 1
    # envVars ichiga:
      - key: DATA_DIR
        value: /var/data
```

O‘zbekistondagi o‘z serveringizga o‘rnatish: [SERVER.md](SERVER.md).
