# Doʻkon nashri: Windows, Android va bitta faylli nusxa

`npm run nashr` bir kishilik, internetsiz oʻyinni yigʻib, `nashr/` papkasidagi qobiqlarga joylaydi. Akkaunt, doʻstlar, onlayn poyga va Premium sotuvi bu nusxada koʻrinmaydi (`SOLO`, `apps/game/src/place.ts`). Yutuqlar shu qurilmaning oʻzida saqlanadi.

| Fayl | Nima |
|---|---|
| `nashr/OYNASH.html` | Chrome yoki Edge'da ikki marta bosib ochiladi, oʻrnatish kerak emas |
| `nashr/Windows/SummitRush.exe` | Kompyuter ilovasi (Electron 45). Butun `Windows` papkasi birga turadi. F11 toʻliq ekran |
| `nashr/Android/SummitRush-unsigned.aab` | Google Play paketi, **imzosiz**: telefonda toʻgʻridan-toʻgʻri ochilmaydi |
| `nashr/Android/IMZOLASH.cmd` | Paketni imzolaydi (kalit va parolni egasi yaratadi va saqlaydi) |
| `nashr/Steam/STEAM_VDF.cmd` | Steam uchun yuklash fayllarini yozadi, oʻzi hech narsa yubormaydi |
| `nashr/Store/` | Doʻkon sahifasi rasmlari: `npm run dev`, soʻng `node tools/nashr/rasmlar.ts` |
| `nashr/Build/` | Android qobigʻining manbasi (`MainActivity.java`, manifest, `build.sh`) |

`nashr/` gitga kirmaydi: 400 MB dan katta, qobiqlar oʻyin egasi bergan `Summit_Rush_Store.zip` dan olingan. Yoʻqolsa, zipdagi `Windows`, `Android`, `Tools`, `Steam` va `Build` papkalarini `nashr/` ga qayta koʻchirib, buyruqni yurgizing.

## Cheklovlari

- Windows ilovasida raqamli imzo yoʻq: birinchi ochilishda Windows ogohlantirishi mumkin.
- Android paketi haqiqiy telefonda sinalmagan. Mazmuni brauzerda, telefon oʻlchamida sinalgan.
- Paketda `versionCode` 1. Play'ga keyingi yangilanishda uni oshirib, qobiqni qayta yigʻish kerak: `nashr/Build/Android/build.sh` (Java 21 va Android SDK 37 bilan).
- `apps/mobile` dagi Capacitor ilovasi alohida yoʻl boʻlib qoladi (`docs/ANDROID.md`): unda onlayn va akkaunt ishlaydi. Ikkalasining belgisi bitta (`uz.tepalik.poyga`), doʻkonga faqat bittasi qoʻyiladi.
