# Muzika

O‘yindagi kuylar shu yerda noldan yozilgan: tayyor qo‘shiq, namuna (sample) yoki boshqa odamning ishi ishlatilmagan. Cholg‘ular ham formula bilan yasaladi.

1. `gcc -O3 -march=native -ffast-math -shared -fPIC dsp.c -o dsp.so -lm`
2. `python3 kuy.py tungi choqqi` (numpy, scipy, ffmpeg): kuy bilan bir xil nomdagi `.wav` chiqadi. Nomzodlar ham shu ikki faylda: `kuy.py` va `kuy2.py`.

O‘yindagi `apps/game/src/assets/music/*.mp3` da kuy boshiga oxirgi 0,2 soniyasi, oxiriga birinchi 0,3 soniyasi qo‘shilgan: MP3 chetidagi bo‘shliq eshitilmaydi, kuy uzilmay aylanadi (`sound/music.ts`).
