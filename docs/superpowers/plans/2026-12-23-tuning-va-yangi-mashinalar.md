# Tonirovka, tuning, menyu, qiziqarli narsalar va 7 yangi mashina

So'rov (2026-12-23): mashinalarni tonirovka qilish, tuning funksiyasi, menyuni o'zgartirish, odamlarni tortadigan chiroyli narsalar, rasmdagi mashinalarni qo'shish.

Qoida: bichim, nisbat va xarakter rasmdagidek; nom, belgi, panjara va chiroqlar o'zimizniki (topshiriq: haqiqiy brend yoki modelga o'xshamasin).

- [x] Tonirovka: yon va orqa oynalar to'q (`tint`, `apps/game/src/carModel.ts`), kichik rasmlar yangilandi.
- [x] 7 mashina (`packages/content/src/cars.ts`, `apps/game/src/car/shapes.ts`, `npm run hulls`, `npm run portraits`, `dailyList.ts` da ham bo'lishi shart):
  1. Oq ixcham baland sedan: qisqa baland kapot, katta chiroq, baland yukxona, tik orqa chiroq, 10 spitsali disk.
  2. Oq eski yengil sedan: past yassi kapot, ingichka keng chiroq, uchta yon oyna, eshikda tasma, juft spitsali disk.
  3. Tilla rang mushakdor kupe: uzun kapot, tor yon oyna, keng orqa yelka, bamperda tik LED, har yonda ikkitadan orqa chiroq, 5 qirrali disk.
  4. Qora yumaloq sedan: cho'zinchoq chiroq, tumanga qarshi chiroq, eshikda qora tasma, 5 juft spitsali disk.
  5. Qora uzun sedan: tomi dumgacha tushadi, oyna atrofida xrom, ikki qavatli katta panjara, burchakli LED, ikki xrom egzoz.
  6. Qora katta yo'ltanlamas: tik tumshuq, keng gorizontal panjara, uchta yon oyna, tomda relslar, zinapoya, ko'p spitsali disk.
  7. To'q sariq qisqa sport kupe: uzun kapot, ikki do'ngli tom, juda keng orqa son, ko'tarilgan dum, qora juft spitsali disk, qizil kaliper.
- [x] Tuning: rang, tonirovka darajasi, disk, spoyler, neon, chiroq va kaliper rangi. Faqat ko'rinish, o'yin tangasiga, har mashina uchun `save.ts` da saqlanadi. Hozirgi «Sozlash» tugmasi bilan nomi chalkashmasin.
- [x] Menyuni yangidan chizish (garaj qorong'i studiya, kichik 3D rasmlar qoladi).
- [x] Vazifalar, kunlik sovg'a, marra effektlari: majburlovsiz, 60 FPS.
- [x] Sayt 28 mashinaga: `npm run guide`, `npm run shots`, uch tildagi matnlar, sitemap 150.
- [x] To'liq sinov (vitest, keyin alohida e2e), artifact yangilash.
