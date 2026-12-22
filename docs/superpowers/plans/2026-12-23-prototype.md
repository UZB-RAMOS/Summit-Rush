# Prototip (2-bosqich) ish rejasi

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (native, shu sessiyada). Qadamlar `- [ ]` bilan belgilanadi.

**Maqsad:** Velkor City Coupe bilan Yashil vodiyning 3 km yo‘lida haydash yoqimlimi — shuni brauzer va telefonda sinab ko‘rish.

**Tuzilish:** `packages/sim` ekrandan mustaqil, urug‘ + mashina + tugmalardan holat hisoblaydi (1/120 s). `apps/game` uni Three.js bilan chizadi va tugmalarni o‘qiydi. Raqamlar `packages/content` da.

**Texnologiya:** TypeScript 7.1, Vite 8.4, three 0.188, @dimforge/rapier2d-deterministic 0.21.0, vitest 5.1, playwright 1.66 (o‘rnatilgan Chrome bilan), npm workspaces.

**Hujjat:** `docs/superpowers/specs/2026-12-22-summit-rush-design.md`

## Umumiy cheklovlar

- Fizika qadami 1/120 s. `sim` ichida `Math.random`, `Math.sin/cos/tan/atan2/pow/hypot/exp` yo‘q (test tekshiradi).
- Asfalt 1,00, tuproq 0,80 tishlashish. City Coupe: 1100 kg, 130 o.k., old yuritma, osma yo‘li 160 mm.
- Tomda 2 soniya yotish yurishni tugatadi.
- Kirmaydi: tanga, yoqilg‘i, yaxshilash, ovoz, ob-havo, chiroyli model.
- Interfeys o‘zbek lotinida (o‘ g‘ ’). Brend nomi faqat `packages/content/src/brand.ts` da.

## Ko‘zdan qochishi mumkin bo‘lgan holatlar

1. Tab yashirilib qaytsa — o‘yin pauzada qoladi, mashina “sakrab” ketmaydi (Vazifa 4).
2. Tugma bosilgan holda oyna fokusi yo‘qolsa — gaz bosilib qolmaydi (Vazifa 4).
3. Telefonda ikkala pedal birga bosilsa yoki barmoq pedaldan sirg‘alsa — to‘g‘ri ishlaydi (Vazifa 4).
4. Mashina chuqurlikda yoki tomda qolib ketsa — yurish tugaydi yoki qayta start bir bosishda (Vazifa 2, 4).
5. WebGL2 yo‘q — bo‘sh ekran emas, tushunarli xabar (Vazifa 3).

---

### Vazifa 1: Asos, raqamlar, trassa

**Fayllar:** `package.json`, `tsconfig.json`, `vitest.config.ts`, `tools/rapier-wasm.ts`, `packages/content/src/{brand,surfaces,cars,index}.ts`, `packages/sim/src/{rng,dmath,track,index}.ts`, `packages/sim/test/{dmath,track}.test.ts`

**Beradi:** `createRng(seed): () => number`; `dsin/dcos(x)`; `generateTrack(seed, lengthM): Track` (`xs, ys: Float32Array`, `surface: Uint8Array`, `heightAt(x)`, `slopeAt(x)`, `surfaceAt(x)`); `CARS.cityCoupe: CarSpec`; `SURFACES`.

- [ ] Test: `dsin/dcos` xatosi −20…20 da 1e-6 dan kam
- [ ] Test: bir urug‘ — bir xil trassa, boshqa urug‘ — boshqa trassa
- [ ] Test: 200 ta urug‘da asosiy tiklik `SURFACES[s].maxSlope` dan oshmaydi, balandlikda sakrash yo‘q
- [ ] Yozish, testlar o‘tishi, commit

### Vazifa 2: Mashina va simulyatsiya

**Fayllar:** `packages/sim/src/{vehicle,simulation,replay,bot}.ts`, testlar

**Beradi:** `class Simulation { constructor({seed, car, lengthM}); step(input: Input): void; readonly state: SimState; hash(): string; free() }`, `Input = {gas: boolean; brake: boolean}`, `InputLog.encode/decode`, `runReplay(log): Simulation`.

- [ ] Test: turgan mashina 3 s da tinchlanadi, osma siqilishi yo‘lning 20–70% i
- [ ] Test: tekis asfaltda gaz bilan 0–100 km/soat 8–16 s; tormozlash 100–0 35–70 m
- [ ] Test: havoda gaz old qismni ko‘taradi, tormoz tushiradi
- [ ] Test: tomda 2 s → `status === 'crashed'`
- [ ] Test: oddiy bot 10 ta urug‘ning hammasida 3 km ni o‘tadi
- [ ] Test: bir xil yozuv ikki marta — bir xil `hash()`; manbada taqiqlangan `Math.*` yo‘q
- [ ] Yozish, testlar o‘tishi, commit

### Vazifa 3: 3D ko‘rinish

**Fayllar:** `apps/game/index.html`, `apps/game/vite.config.ts`, `apps/game/src/{main,scene,terrain,carModel,camera,particles}.ts`

- [ ] Yo‘l, tepaliklar, daraxtlar, tog‘lar, osmon, soya; mashina (kuzov, oyna, chiroq, aylanadigan disk, ishlaydigan osma)
- [ ] Ikki fizika qadami orasini silliqlash; past/o‘rta/yuqori grafika; WebGL2 yo‘q bo‘lsa xabar
- [ ] Skrinshot bilan tekshirish, commit

### Vazifa 4: Boshqaruv, interfeys, sozlash paneli

**Fayllar:** `apps/game/src/{input,loop,hud,tuning}.ts`, `apps/game/src/style.css`

- [ ] Klaviatura (→/D, ←/A, R, Esc), sensor pedallar, gamepad (RT/LT/Y/Start)
- [ ] Masofa, tezlik, uzatma, FPS; pauza; tugash oynasi; qayta start
- [ ] Sozlash paneli: kuch, tishlashish, osma qattiqligi, so‘ndirish, havodagi burilish, tortishish kuchi; “nusxa olish”
- [ ] Brauzer testlari: 1–4-holatlar; commit

### Vazifa 5: Tekshiruv va topshirish

- [ ] Bir yozuv Node, Chromium, Firefox, WebKit’da bir xil `hash()`
- [ ] Yig‘ish hajmi 10 MB dan kam; konsolda xato yo‘q; telefon o‘lchamida skrinshot
- [ ] `docs/KNOWN-ISSUES.md`, `README.md`; foydalanuvchiga ochib berish
