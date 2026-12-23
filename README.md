# Summit Rush (ishchi nom)

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **4-bosqich**: 11 mashina, garaj va yaxshilashlar, ob-havosi har xil 6 xarita, tanga, benzin, to‘siqlar va ovoz.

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

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, unga `&map=qum` qo‘shilsa boshqa xaritada (`vodiy`, `qum`, `qor`, `botqoq`, `neft`, `tuz`), `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?drive` menyusiz, `?intro=0` ochilish sahnasisiz. `npm run dev` da `?car=tovron` mashinani majburlaydi. `?seed` bilan yurilgan masofa yangi yo‘l ochmaydi.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer va telefon testlari (Chrome kerak) |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |
| `npm run hulls` | Kuzov shakli o‘zgarsa, fizika konturini qayta hisoblaydi |
| `npm run portraits` | Menyudagi kichik mashina va xarita rasmlarini o‘yinning o‘zidan qayta oladi (Chrome kerak) |

## Tuzilishi

- `packages/content` — mashinalar, narxlar, yaxshilashlar, yo‘llar, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `cpp` — yuborilgan C++ namunaning tuzatilgan nusxasi (o‘yindan mustaqil)
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar, `docs/LICENSES.csv` — litsenziya jurnali (yangi rasm yoki ovoz qo‘shilsa, shu yerga yoziladi)

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
