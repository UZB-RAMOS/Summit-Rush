# Android ilovasi

O‘yin [Capacitor 9](https://capacitorjs.com) bilan ilovaga o‘raladi: hamma fayl telefonning o‘zida, internetsiz ham ishlaydi.

| Buyruq | Nima qiladi |
|---|---|
| `npm run android` | Sinash uchun APK: `apps/mobile/out/poyga-sinov.apk` |
| `npm run android -- www` | Faqat o‘yin qismini yig‘adi, Android vositalari kerak emas |
| `npx playwright test --project=app` | Ilova qobig‘ining sinovi: “orqaga” tugmasi, ulashish, serversiz holat |
| `npm run icon -- korish.png` | Ilova belgisini `art/start` dagi rasmdan qayta yigʻadi |

## Nima kerak

- **Java 21** (`JAVA_HOME`) va **Android SDK 37** (`ANDROID_HOME`). Berilmasa `C:\Users\<siz>\Android\jdk` va `...\Android\sdk` dan qidiriladi.
- Telefon: Android 8 (API 26) va yangisi, Android System WebView 111 va yangisi.

## Qayerda nima turadi

- `apps/mobile/src/index.ts`: telefon bilan ko‘prik (orqaga tugmasi, ulashish, to‘liq ekran). Brauzer versiyasiga kirmaydi.
- `apps/game/src/place.ts`: ilovada havola va server manzili qayerdan olinishi.
- `apps/mobile/android/`: Android loyihasi. `capacitor.config.json` va `strings.xml` ni `tools/android.ts` yozadi, qo‘lda o‘zgartirmang.
- Ilova nomi `packages/content/src/brand.ts` dan olinadi. Belgisi (`uz.tepalik.poyga`) do‘konga qo‘yilgach **o‘zgarmaydi**, shuning uchun unda o‘yin nomi yo‘q.

## Server ochilgach

`SITE_URL=https://domen.uz npm run android`: do‘stlar, onlayn poyga va havolalar yoqiladi. Havolani bosganda ilovaning o‘zi ochilishi hali qilinmagan, u domen bilan birga qo‘shiladi.

## Google Play uchun qolgan ishlar

1. Yakuniy nom (“Summit Rush” band).
2. Imzo kaliti. Uning parolini faqat egasi biladi, u yo‘qolsa ilovani yangilab bo‘lmaydi. Repoga qo‘yilmaydi.
3. Imzolangan `bundleRelease` (AAB).
4. Maxfiylik sahifasining ochiq manzili (sayt internetga chiqqach).
5. Google Play akkaunti, 12 nafar sinovchi va 14 kunlik yopiq sinov: bularni egasi qiladi.
