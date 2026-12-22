# Summit Rush (ishchi nom)

Brauzerda o‘ynaladigan original tepalik poygasi. Hozir **2-bosqich: prototip** — 1 mashina, 3 km yo‘l, fizika.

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

Manzilga qo‘shimchalar: `?seed=12` boshqa trassa, `?q=low` grafika, `?bot=1` o‘zi haydaydi, `?intro=0` kirish sahnasisiz.

## Tekshirish

| Buyruq | Nima qiladi |
|---|---|
| `npm test` | Fizika, trassa va kuzov yuzasi testlari |
| `npm run e2e` | Brauzer va telefon testlari (Chrome kerak) |
| `npm run typecheck` | Turlar tekshiruvi |
| `npm run build` | `apps/game/dist` ga yig‘adi |

## Tuzilishi

- `packages/content` — mashina va yer raqamlari, brend nomi
- `packages/sim` — fizika, trassa, yurish yozuvi (ekrandan mustaqil)
- `apps/game` — Three.js ko‘rinish, boshqaruv, interfeys
- `docs/superpowers/specs` — dizayn hujjati, `docs/KNOWN-ISSUES.md` — ma’lum kamchiliklar

Fizika ataylab o‘zgartirilsa: `packages/sim/src/replay.ts` dagi `PHYSICS_VERSION` ni oshiring va `$env:GOLDEN=1; npm test` bilan namunani yangilang.
