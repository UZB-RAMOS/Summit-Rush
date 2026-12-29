import { CARS, type CarKey } from '@sr/content'
import { RATE } from '../src/sound/dsp.ts'
import { engineLoop, engineSteps, VOICES } from '../src/sound/engine.ts'

/** Tezkor Furye almashtirish, joyida. */
function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]] }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const w = -6.283185307 / len
    for (let i = 0; i < n; i += len)
      for (let k = 0; k < len / 2; k++) {
        const [c, s] = [Math.cos(w * k), Math.sin(w * k)]
        const [a, b] = [i + k, i + k + len / 2]
        const [x, y] = [re[b] * c - im[b] * s, re[b] * s + im[b] * c]
        re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y
      }
  }
}

const N = 16384
const BANDS = 26
/** Quloq ajratadigan yo'laklar bo'yicha balandlik, dB: past tovushdan 9 kHz gacha. Umumiy balandlik ayirib tashlanadi. */
function bands(x: Float32Array): number[] {
  const re = new Float64Array(N)
  const im = new Float64Array(N)
  for (let i = 0; i < N; i++) re[i] = x[i % x.length] * (0.5 - 0.5 * Math.cos((6.283185307 * i) / N))
  fft(re, im)
  const out = new Array<number>(BANDS).fill(1e-9)
  for (let i = 1; i < N / 2; i++) {
    const b = Math.floor((Math.log2((i * RATE) / N / 45) / Math.log2(9000 / 45)) * BANDS)
    if (b >= 0 && b < BANDS) out[b] += re[i] ** 2 + im[i] ** 2
  }
  const db = out.map((v) => 10 * Math.log10(v))
  const top = Math.max(...db)
  const cut = db.map((v) => Math.max(v, top - 42))
  const mean = cut.reduce((s, v) => s + v, 0) / BANDS
  return cut.map((v) => v - mean)
}
/** Dvigatelning «barmoq izi»: salt aylanish, o'rta va yuqori aylanishdagi tembr. */
export function print(key: CarKey): number[] {
  const { idle, redline } = CARS[key].engine
  const steps = engineSteps(idle, redline)
  return [0, 2, 3].flatMap((i) => bands(engineLoop(VOICES[key], steps[i], i > 0, i > 0 ? 7 : 3)))
}
