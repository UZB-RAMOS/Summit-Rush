# Summit Rush (ishchi nom)

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **4-bosqich**: 21 mashina, garaj va yaxshilashlar, ob-havosi har xil 6 xarita, ko‘priklar, tanga, benzin, to‘siqlar, ovoz, arvoh, kunlik trassa, takror ko‘rish va foto rejimi.

```powershell
npm install
npm run dev
```

O‘yin `http://localhost:5190` da ochiladi. Shu Wi-Fi’dagi telefonda terminal ko‘rsatgan “Network” manzilini oching.

| Tugma | Vazifasi |
|---|---|
| → yoki D | Gaz (havoda old qism yuqoriga) |
| ← yoki A | Tormoz, to‘xtagach orqaga (havoda old qism pastga) |
| R / Esc | Qayta start / pauza |
| M | Ovozni o‘chirish va yoqish |
| Garajda ← → va Enter | Mashina tanlash, haydash |
| Takrorda bo‘shliq, ← → | Yurgizish yoki to‘xtatish, yarim soniya surish (Shift bilan bitta kadr) |

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, unga `&map=qum` qo‘shilsa boshqa xaritada (`vodiy`, `qum`, `qor`, `botqoq`, `neft`, `tuz`), `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?drive` menyusiz, `?intro=0` ochilish sahnasisiz. `npm run dev` da `?car=tovron` mashinani majburlaydi. `?seed` bilan yurilgan masofa yangi yo‘l ochmaydi. `#arvoh=…` — do‘st yurishi: uning yozuvi havolaning o‘zida, server kerak emas.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer va telefon testlari (Chrome kerak) |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |
| `npm run hulls` | Kuzov shakli o‘zgarsa, fizika konturini qayta hisoblaydi |
| `npm run portraits` | Menyudagi kichik mashina va xarita rasmlarini o‘yinning o‘zidan qayta oladi (Chrome kerak) |

## Yozuv, arvoh va kunlik trassa

Yurish tugma bosishlar ro‘yxati sifatida yoziladi (`packages/sim/src/replay.ts`), qisqa matnga aylantiriladi (`code.ts`) va arvoh sifatida ikkinchi dunyoda qayta haydaladi. Takror ko‘rish alohida: `apps/game/src/tape.ts` ekrandagi holatni soniyasiga 60 marta yozib boradi, shuning uchun lentani orqaga surish darhol ishlaydi.

Kunlik trassalar ro‘yxati `packages/content/src/dailyList.ts` da, 90 kunlik, keyin boshidan. Fizika yoki yo‘l quruvchi o‘zgarsa, `$env:DAILY=1; npx vitest run daily` hammasini haydab tekshiradi.

## Tuzilishi

- `packages/content` — mashinalar, narxlar, yaxshilashlar, yo‘llar, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `cpp` — yuborilgan C++ namunaning tuzatilgan nusxasi (o‘yindan mustaqil)
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar, `docs/LICENSES.csv` — litsenziya jurnali (yangi rasm yoki ovoz qo‘shilsa, shu yerga yoziladi)

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
