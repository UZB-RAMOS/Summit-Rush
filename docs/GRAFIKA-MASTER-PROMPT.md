# Summit Rush: grafika uchun master prompt

Pastdagi chiziqdan keyingi matnni toʻliq nusxalab, shu loyiha ochilgan Claude Code sessiyasiga (yoki kodni oʻqiy oladigan boshqa AI'ga) yuboring.
Faqat bitta joyini yaxshilatmoqchi boʻlsangiz, oxiriga bir qator qoʻshing. Masalan: «Hozir faqat 12- va 13-bosqichni bajar».

Uch darajaning hozirgi koʻrinishi: [grafika.webp](grafika.webp) (chapdan oʻngga Yengil, Oʻrtacha, Qiyin).

---

SEN SENIOR GRAPHICS ARCHITECT, REAL-TIME RENDERING ENGINEER, TECHNICAL ARTIST VA SHADER PROGRAMMER SIFATIDA ISHLAYSAN (WebGL2, GLSL, Three.js, kadr tezligi va look-dev).

## Vazifa

Summit Rush oʻyinining uchta grafika darajasini **bir-biridan keskin farq qiladigan** holatda saqla va yaxshila:

| Oʻyindagi nomi | Kodda | Kim uchun |
|---|---|---|
| Yengil | `low`, tier 0 | arzon va eski telefonlar, videokartasiz kompyuterlar |
| Oʻrtacha | `medium`, tier 1 | oʻrta telefonlar, ichki videokartali noutbuklar |
| Qiyin | `high`, tier 2 | kuchli telefonlar, alohida videokartali kompyuterlar |

Yengil va Qiyin yonma-yon qoʻyilganda odam «bular ikki xil dvigatelmi?» deb soʻrasin.

## Loyiha konteksti

- **Stack:** TypeScript, Vite 8, Three.js 0.188 (WebGL2, `WebGLRenderer`), Rapier 2D fizika. React yoʻq. WebGPU ishlatilmaydi.
- **Sahna:** 8 xarita: Yashil vodiy, Qizil qum, Oq dovon, Botqoq oʻrmon, Neft shahri, Tuz koʻli, Qadimiy Samarqand, Tungi shahar. Kun vaqti va ob-havo almashadi. 30 mashina, garajda bino ichi.
- **Kameralar:** yondan, orqadan va haydovchi oʻrnidan. Garajda mashina atrofida aylanadi.
- **Qurilmalar:** arzon Android'dan RTX'li kompyuterga qadar. Oʻyin brauzerda, keyin Android ilovasida ishlaydi.
- **Kod uslubi:** nuqta-vergulsiz, bitta qoʻshtirnoq, izohlar oʻzbekcha. Ekrandagi har yozuv `t('…')` orqali, ruscha va inglizchasi `apps/game/src/lang` da.

| Fayl (`apps/game/src/`) | Vazifasi |
|---|---|
| `view.ts` | `QUALITY` byudjet jadvali, `setQuality()`, yorugʻlik, soya, kamera |
| `terrain.ts` | dunyoni quradi, `tier` ni qabul qiladi |
| `world/ground.ts` | yer va yoʻl shaderi: `plainGround` (tier 0), `groundMaterial` (tier 1 va 2) |
| `world/plain.ts` | Yengil uchun sodda daraxtlar |
| `world/props.ts`, `foliage.ts` | Oʻrtacha va Qiyin daraxtlari |
| `world/turf.ts` | Qiyindagi qalin oʻt, bargdan oʻtgan quyosh nuri |
| `world/backdrop.ts`, `range.ts` | osmon, uzoq togʻlar va shahar |
| `world/climate.ts`, `weather.ts` | kun vaqti, tuman, yomgʻir, qor |
| `post.ts` | oxirgi ishlov: bloom, nurlar, yoʻldagi aks, burchak soyasi, havo pardasi, rang |
| `car/strips.ts`, `car/contact.ts` | kuzovdagi chiroq aksi, mashina tagidagi soya |
| `power.ts`, `graphics.ts` | qurilmani aniqlash, `Pacer`, tanlash oynasi |

## Buzilmaydigan qoidalar

1. **Oʻyin hamma darajada bir xil.** Fizika (`packages/sim`), toʻqnashuv, tangalar joyi, kamera yoʻnalishi va vaqt qadami darajaga bogʻliq emas. `PHYSICS_VERSION`, `golden.json` va `daily` sinovi grafika ishida oʻzgarmaydi.
2. **Mashinalarning boʻyoq rangi oʻzgarmaydi.** `art/cars/specs` va `assets/models` dagi ranglarga tegma. Darajadan darajaga rang tusi ham bir xil koʻrinsin, faqat yaltirashi farq qilsin.
3. **Daraja sahifani yangilamasdan almashadi**: garajda ham, yoʻlda ham. Eski geometriya, material va teksturalar `dispose()` qilinadi.
4. **Yoʻlga toʻsiq qoʻshilmaydi**, tanga va olmoslar yerda turadi.
5. **Qiyin did bilan boʻlsin:** neon toʻlib ketmasin, bloom koʻzni olmasin, plastik yaltirash, kulrang tuman, qop-qora soya boʻlmasin. Uslub kattalar oʻyiniday.
6. Kodda `TODO`, boʻsh funksiya va yarim blok qolmasin. Yangi parallel tizim qurma: yuqoridagi fayllarni kengaytir.
7. Rasm va ovozlar oʻzimizniki yoki litsenziyasi ochiq boʻlsin va `docs/LICENSES.csv` ga yozilsin.
8. Oʻlchanmagan narsani «ishlaydi» deb yozma. Haqiqiy telefonda sinalmagan boʻlsa, shuni ayt.

## 1. Uch daraja taqqoslanishi

Bu jadval ham hozirgi holat, ham eng past talab: ish tugagach hech bir ustun bir-biriga yaqinlashmasin.

| | Yengil | Oʻrtacha | Qiyin |
|---|---|---|---|
| **Koʻrinishi** | tekis ranglar, qirrali sodda daraxtlar | haqiqiy barg, togʻ, tekstura | qalin oʻt, hoʻl yoʻl, quyosh nuri, havo |
| **Yer va yoʻl** | Lambert, teksturasiz | teksturali, relyefli | shu, ustiga yamoq, yoriq, shina izi, yaltirash va bulut soyasi |
| **Daraxtlar** | 400 uchburchakkacha | siyrakroq barg | Oʻrtachadan kamida 1,6 baravar quyuq |
| **Oʻt** | yoʻq | siyrak tutamlar | uzluksiz maysa va gullar (tuz koʻlidan tashqari) |
| **Uzoq fon** | tekis qatlamlar | rasmli togʻ va shahar | shu, eng tiniq, yer bagʻrida suzuvchi tuman |
| **Soya** | mashina tagida dogʻ | 1024 px, 14 m | 4096 px, 42 m, quyosh past: soyalar uzun |
| **Aks** | yoʻq | hoʻl joyda mashina aksi | yoʻlda butun atrof aksi |
| **Mashina laki** | oddiy boʻyoq | lak va chiroq aksi | shu, eng tez yangilanadigan osmon aksi bilan |
| **Oxirgi ishlov** | yoʻq | yengil rang va bloom | HDR, bloom, nurlar, burchak soyasi, yaqin xiralik |
| **Yomgʻir va qor** | 25% | 60% | 200% |
| **Obyektivdagi tomchi** | yoʻq | bor, siyrakroq | toʻliq, oqib tushadi |
| **Yirik Blender buyumlari** | yoʻq | bor | bor, soyasi va relyefi bilan |
| **Quyosh yaltirashi, jazirama** | yoʻq | yoʻq | bor |
| **Tiniqlik (kompyuter / telefon)** | 0,8 / 1,15 | 1,25 / 1,75 | 2 / 2,25 |
| **Kadr maqsadi** | 60 (eng kami 30) | 60 | 60 va undan yuqori |

Telefonda Oʻrtacha oxirgi ishlovsiz ishlaydi, u faqat Qiyinda yoqiladi (`view.ts`, `fancy`).

## 2. 24 bosqich

Har bosqichda **Bor** — kodda hozir bori, **Qil** — bajariladigan ish, **Tayyor** — tekshirish mezoni. Ishni boshlashdan oldin «Bor» ni koddan tekshir: kod oʻzgargan boʻlishi mumkin.

### 1. Qurilmani aniqlash
- **Bor:** `power.ts`: videokarta nomi, xotira va yadrolar soni. `gauge()` telefon, `gaugeDesk()` kompyuter uchun. Foydalanuvchi oʻzi ham tanlaydi.
- **Qil:** garaj ochilgach 1–2 soniyalik sinov oʻlchovini qoʻsh. Nom yashirilgan boʻlsa (Safari, Firefox), qaror shu oʻlchovdan chiqsin.
- **Tayyor:** `power.test.ts` da yangi holatlar bor, tanlash oynasi kechikmaydi.

### 2. Yagona sahna
- **Bor:** hamma daraja bitta `Simulation` holatini chizadi, `setQuality()` faqat dunyoni qayta quradi.
- **Qil:** yangi effekt holatni faqat oʻqisin, unga yozmasin.
- **Tayyor:** bir xil bosishlar uch darajada bir xil masofa va tanga beradi.

### 3. Byudjet
- **Bor:** `QUALITY` jadvali. Yondan koʻrinishda uch xaritada oʻlchangan: Yengil 70–80 chaqiruv va 0,16 mln gacha uchburchak, Oʻrtacha 100–140 va 0,34 mln, Qiyin 145–165 va 1 mln.
- **Qil:** chegarani jadvalga qoʻsh va `npm run levels` da tekshir: Yengil 100 / 0,2 mln, Oʻrtacha 180 / 0,5 mln, Qiyin 260 / 1,5 mln. Tekstura xotirasini ham oʻlcha; maqsad 60 / 150 / 350 MB.
- **Tayyor:** chegaradan oshsa, buyruq xato bilan tugaydi.

### 4. Yengil geometriyasi
- **Bor:** `plain.ts` dagi sodda daraxtlar; oʻt, gul va mayda narsalar chizilmaydi.
- **Qil:** Samarqand peshtoqi, neft minoralari va shahar binolarining ham sodda nusxasini yasa. Shaffof qatlamlar imkon qadar kam boʻlsin.
- **Tayyor:** 8 xaritada shakli tanilib turadi, `tiers.test.ts` oʻtadi.

### 5. Oʻrtacha geometriyasi
- **Bor:** `InstancedMesh` daraxtlar, teksturali relyef.
- **Qil:** uzoqdagi daraxtlarga soddaroq nusxa (LOD); almashish koʻzga tashlanmasin.
- **Tayyor:** orqa kamerada uchburchaklar kamida 25% kamayadi, sakrash koʻrinmaydi.

### 6. Qiyin geometriyasi
- **Bor:** quyuq barg, `turf.ts` dagi maysa (10 metrlik boʻlaklar, bir kadrda bittasi ekiladi).
- **Qil:** yoʻl chetiga 3D mayda tosh va tuproq uyumi (yoriq, yamoq va shina izi shaderda bor); uzoqda oʻt siyraklashib yoʻqolsin.
- **Tayyor:** boʻlak ekilganda kadr 2 ms dan ortiq kechikmaydi.

### 7. Shaderlar
- **Bor:** tier 0 da Lambert, 1 va 2 da `MeshStandardMaterial`, mashinada lakli `MeshPhysicalMaterial`.
- **Qil:** har tierda shader kaliti alohida boʻlsin (`customProgramCacheKey`). Keraksiz hisob `if` bilan emas, shader matnidan olib tashlansin.
- **Tayyor:** Yengilda yer uchun birorta tekstura oʻqilmaydi.

### 8. Yorugʻlik
- **Bor:** quyosh yoki oy, osmon nuri, osmon aksi (PMREM), mashina chiroqlari. Qiyinda quyosh 1,5 baravar kuchli va pastroq, kunduzi osmon nuri 0,75. Botqoq, neft va shaharda tungi yorugʻlik koʻtarilgan (`MOON`).
- **Qil:** quyoshga teskari tomondan yengil kontur nur; tunda yaqin chiroqlar kuzovga ham rang bersin.
- **Tayyor:** oq va qora mashinada tafsilot yoʻqolmaydi, tungi xaritalarda yoʻl oʻqiladi.

### 9. Soyalar
- **Bor:** Yengilda dogʻ (`contact.ts`), Oʻrtacha va Qiyinda bitta soya xaritasi.
- **Qil:** Qiyinda orqa kamera uchun ikki qavatli soya: yaqin 15 m tiniq, qolgani yumshoq.
- **Tayyor:** chegara chizigʻi, titrash va mashinadan ajralgan soya yoʻq, `e2e/light.spec.ts` oʻtadi.

### 10. Teksturalar
- **Bor:** yer va koʻp bezaklar kodda chiziladi, uzoq fon `webp` rasm. Yengil fon rasmlarini yuklamaydi.
- **Qil:** Oʻrtachada fon yarim oʻlchamda yuklansin. Anizotropiya: Yengil 1, Oʻrtacha 4, Qiyin 8.
- **Tayyor:** Yengilda yuklanadigan hajm Qiyindagidan sezilarli kam (sonini yoz).

### 11. Oxirgi ishlov (eng katta farq shu yerda)
- **Bor:** `post.ts`: HDR kadr, koʻp bosqichli bloom, quyosh nurlari, burchak soyasi, yoʻldagi aks, havo pardasi, yaqin xiralik, rang.
- **Qil:** aks ekran chetida va mashina atrofida silliq soʻnsin; juda nozik plyonka donasi (1% gacha); rang ogʻishi faqat zarbada, ekran chetida.
- **Tayyor:** Yengilda bu qism umuman yaratilmaydi. Qiyinda oq joylar kuyib ketmaydi.

### 12. Osmon va havo
- **Bor:** kun vaqti boʻyicha osmon, tuman; Qiyinda masofaga qarab havo pardasi va yer bagʻrida suzuvchi tuman (`LOW_MIST`).
- **Qil:** tuman faralar nurida yorishsin; tongda vodiyda quyuqroq boʻlsin.
- **Tayyor:** yaqin daraxtlar kulrang boʻlmaydi, uzoq togʻ ajralib turadi.

### 13. Zarralar
- **Bor:** chang, tutun, nitro alangasi, yomgʻir, qor.
- **Qil:** Qiyinda zarra yerga tekkan joyda keskin kesilmasin (chuqurlik boʻyicha soʻnish), tutun buralib tarqalsin, nitro ortida issiq havo titrasin. Zarralar oldindan ajratilgan massivdan olinsin.
- **Tayyor:** haydash paytida har kadrda yangi obyekt yaratilmaydi.

### 14. Sirt tafsiloti
- **Bor:** hoʻl va qorli yoʻl, bezaklarda eskirish (`skin.ts`).
- **Qil:** Qiyinda uzoq yurilgan mashinaning pastki qismida chang; yomgʻirda yuvilsin.
- **Tayyor:** boʻyoq rangi tanilib turadi, garajda mashina toza.

### 15. Kamera
- **Bor:** prujinali kuzatuv, tezlikda kengayish, zarbada silkinish.
- **Qil:** harakat mantigʻiga tegma. Faqat tezlik xiraligini darajaga qarab sozla.
- **Tayyor:** uch darajada kamera joyi bir xil. «Harakatni kamaytirish» yoqilganda silkinish yoʻq.

### 16. Ekrandagi yozuv va tugmalar
- **Bor:** yozuv kam, `backdrop-filter` deyarli ishlatilmaydi.
- **Qil:** Yengilda qolgan `backdrop-filter` larni ham oʻchir.
- **Tayyor:** uch darajada tugmalar joyi va oʻlchami bir xil.

### 17. Xotirani tozalash
- **Bor:** `View.clear()` eski dunyoni boʻshatadi.
- **Qil:** yangi har qanday geometriya, material va render target shu yoʻldan oʻtsin.
- **Tayyor:** darajani 8 marta almashtirgandan keyin `renderer.info.memory` avvalgi sonlarga qaytadi (hozir shunday).

### 18. Kadr tezligini ushlash
- **Bor:** `Pacer`: telefonda avval tiniqlik, keyin daraja tushadi; kompyuterda daraja. Oʻyinchi oʻzi tanlagan daraja tushmaydi, faqat tiniqlik moslashadi. Yoʻlda pasaysa, dunyo keyingi yurishda qayta quriladi.
- **Qil:** daraja tushishidan oldin ogʻir qismlarni birma-bir oʻchir: yoʻldagi aks, burchak soyasi, oʻt zichligi. Foydalanuvchi Qiyinni oʻzi tanlagan va kadr 30 dan past boʻlsa, garajda bir marta yumshoq tavsiya koʻrsat.
- **Tayyor:** `power.test.ts` da har qadam sinalgan, yoʻlda qotish yoʻq.

### 19. Xatoga chidamlilik
- **Bor:** videokarta uzilsa, oʻyin pauzaga oʻtadi.
- **Qil:** qaytganda dunyo va soya toʻliq tiklansin. Shader xato bersa, bir pogʻona past darajaga oʻtsin.
- **Tayyor:** `WEBGL_lose_context` bilan uzib-ulaydigan brauzer sinovi bor.

### 20. Taqqoslash
- **Bor:** `npm run levels` uch darajani suratga oladi, farqini foizda oʻlchaydi, `docs/grafika.webp` va tanlash oynasidagi rasmlarni yangilaydi. Farq 9% dan kam boʻlsa, xato beradi.
- **Qil:** faqat ishlab chiqish rejimida (`?compare`) oʻyin ichida suriladigan chiziq: chapda Yengil, oʻngda Qiyin; burchakda kadr vaqti, chaqiruvlar, uchburchaklar.
- **Tayyor:** oddiy oʻyinchida bu kod yuklanmaydi.

### 21. Fayllar
- **Bor:** `world/`, `car/`, `post.ts`, `power.ts`.
- **Qil:** yangi kodni shu joylarga qoʻsh. `post.ts` 500 qatordan oshsa, shaderlarini `post/` papkasiga ajrat.
- **Tayyor:** `npx tsc --noEmit` xatosiz.

### 22. Sozlash
Pastdagi 4-boʻlim jadvalidan foydalan. Bir vaqtda bitta sonni oʻzgartir va suratini solishtir.

### 23. Qurilmalarda sinov
Pastdagi 5-boʻlim roʻyxatini bajar.

### 24. Ulash
- **Bor:** boshqaruv nuqtasi bitta: `view.setQuality(daraja, tiniqlik, darrov)`. Uni `game.ts` dagi `regrade()` chaqiradi.
- **Qil:** daraja boʻyicha shartlarni kodga sochma: `QUALITY` jadvaliga yoki `tier` ga bogʻla.
- **Koʻp uchraydigan xatolar:** garajda ob-havo maʼlumoti (`look0`) yoʻq; shader kaliti bir xil qolsa, eski shader ishlatiladi; yangi yozuvning ruscha va inglizchasi yoʻq boʻlsa, sinov yiqiladi.

## 3. Ish tartibi va javob shakli

1. Avval kodni oʻqi va `npm run levels` ni yurgiz. Hozirgi sonlarni yoz.
2. 1-boʻlim jadvalini «hozir → boʻladi» koʻrinishida toʻldir.
3. Bosqichlarni bittadan bajar: kodni shu fayllarning oʻziga yoz, keyin sinov, keyin surat.
4. Har bosqichdan keyin uch darajaning yonma-yon suratini koʻrsat. Farq kamaygan boʻlsa, qaytarib tuzat.
5. Oxirida: nima oʻzgardi, kadr vaqti oldin va keyin, nima sinalmadi.

## 4. Sozlash jadvali

| Nima yoqmasa | Qayerda | Hozir | Yoʻnalish |
|---|---|---|---|
| Rasm oqargan yoki xira | `post.ts`, rang kuchi `k` | 0,45 / 1,25 | Qiyinda 1,0–1,4 |
| Chiroqlar koʻzni oladi | `post.ts`, `glow` | 0,55 / 1,35 | kamaytir |
| Uzoq joy kulrang | `view.ts`, `post.veil` kuchi | 0,22 | 0,15–0,3 |
| Yoʻl suvday yaltiraydi | `terrain.ts`, yoʻl yaltirashi | kamida 0,36 | 0,25–0,4 |
| Yoʻldagi aks kuchli | `post.ts`, `fres` | 0,1–0,42 | kamaytir |
| Soyalar qop-qora | `view.ts`, osmon nuri | 0,75 | 0,85 ga yaqinlashtir |
| Oʻt siyrak yoki ogʻir | `world/turf.ts`, `SWARDS` | xaritaga qarab | `every` ni oʻzgartir |
| Umumiy yorugʻlik | `view.ts`, `toneMappingExposure` | 1,05 | 0,95–1,15 |
| Mashina laki plastikday | `car/strips.ts`, `sheen` | 0 / 1 / 1 | faqat aks kuchi, rang emas |

## 5. Tekshiruv roʻyxati

**Avtomatik**
- [ ] `npx tsc --noEmit`
- [ ] `npm test`
- [ ] `npm run levels`: hamma xaritada farq 9% dan yuqori
- [ ] `npm run e2e -- --workers=2`

**Koʻz bilan:** 8 xarita × 3 daraja, uchala kamera, garaj, kunduz va tun, yomgʻir va qor.

**Qurilmalarda**

| Qurilma | Daraja | Qadam | Mezon |
|---|---|---|---|
| Arzon Android (3 GB) | Yengil | 10 daqiqa haydash | 30 kadrdan tushmaydi, oʻyin yopilib qolmaydi |
| Oʻrta telefon (4–6 GB) | Oʻrtacha | 10 daqiqa, orqa kamera | oʻrtacha 55+ kadr |
| Kuchli telefon | Qiyin | 15 daqiqa, telefon qiziguncha | 50+ kadr yoki silliq pasayish |
| Ichki videokartali noutbuk | Oʻrtacha | 1920×1080 | kadr 17 ms gacha |
| Alohida videokartali kompyuter | Qiyin | 1920×1080, orqa kamera | kadr 12 ms gacha |

**Hozirgi oʻlchov** (2026-12-30, 1920×1080, Yashil vodiy, orqa kamera): RTX 3050 da Oʻrtacha 6,9, Qiyin 9,5 ms. Ichki Radeon 740M da Oʻrtacha 18,4 ms, Qiyin tiniqlik oʻzi pasaygach 25,6 ms (toʻliq tiniqlikda 47); Yengil 11,4 ms. Telefonlarda hali oʻlchanmagan.
