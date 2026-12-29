# Boshlanish rasmi

`apps/game/src/assets/start/fon.webp` (cho‘qqi, yo‘l, ikki mashina) va `oldi.webp` (bosh mashina, shaffof) shu yerda chizilgan. Tayyor surat yoki boshqa odamning ishi ishlatilmagan: tog‘ va osmon formula bilan, mashinalar o‘yinning o‘z modelidan.

1. `gcc -O3 -march=native -ffast-math -fopenmp tog.c -o tog -lm`, keyin `./tog 1920 1080 2 36 4.6 /tmp/x/fon.raw`: manzara, 2 yadroda 3 daqiqa.
2. `node uch.mjs '{"W":1920,"H":1080,"fov":36,"pitch":4.6,"camH":0.72,"cars":[{"key":"impuls","tag":"L","x":0.36,"z":11.4,"yaw":-2.1,"env":0.8,"sky":1},{"key":"palladio","tag":"R","x":4.42,"z":11.9,"yaw":-1.27,"env":0.9,"sky":1.2},{"key":"vespero","tag":"C","x":1.78,"z":7.45,"yaw":-1.84,"env":0.75,"sky":0.95,"warm":true}]}'`: mashinalar shu kameradan (5190-portda `npm run dev` ochiq tursin). L chap, C oʻrta, R oʻng. Faralar joyini o‘zi topadi.
3. `python3 uchlik.py yak impuls palladio vespero` (chap, o‘ng, o‘rta; numpy, opencv, pillow): archa, soya, aks, fara va rang qo‘shib, `yak_fon.webp` va `yak_oldi.webp` ni `/tmp/x` ga yozadi. Oxirida bosh mashina faralarining joyi (foizda) chiqadi: u `account.css` dagi `.beam` ga va `account/stage.ts` dagi `LAMPS` ga yoziladi.
