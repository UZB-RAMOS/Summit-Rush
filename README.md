# Summit Rush (ishchi nom)

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **3-bosqich**: 8 mashina, garaj va yaxshilashlar, 3 yo‘l, tanga, benzin va to‘siqlar.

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
| Garajda ← → va Enter | Mashina tanlash, haydash |

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?drive` menyusiz, `?intro=0` ochilish sahnasisiz. `npm run dev` da `?car=tovron` mashinani majburlaydi. `?seed` bilan yurilgan masofa yangi yo‘l ochmaydi.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer va telefon testlari (Chrome kerak) |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |
| `npm run hulls` | Kuzov shakli o‘zgarsa, fizika konturini qayta hisoblaydi |

## Tuzilishi

- `packages/content` — mashinalar, narxlar, yaxshilashlar, yo‘llar, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `cpp` — yuborilgan C++ namunaning tuzatilgan nusxasi (o‘yindan mustaqil)
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
