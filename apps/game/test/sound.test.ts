import { CAR_KEYS, CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { filter, level, RATE } from '../src/sound/dsp.ts'
import { EFFECTS, LOOPS, type EffectName } from '../src/sound/effects.ts'
import { engineLoop, engineSteps, VOICES } from '../src/sound/engine.ts'

const names = Object.keys(EFFECTS) as EffectName[]
const loops = new Set<string>(LOOPS)
const peak = (x: Float32Array) => x.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
/** Halqa chokidagi sakrash oddiy qo'shni namunalar farqidan katta bo'lsa, «chirt» etadi. */
function seam(x: Float32Array): number {
  let big = 0
  for (let i = 1; i < x.length; i++) big = Math.max(big, Math.abs(x[i] - x[i - 1]))
  return Math.abs(x[0] - x[x.length - 1]) / big
}
/** Bitta chastotaning ovozdagi ulushi, 0…1. */
function share(x: Float32Array, hz: number): number {
  let [re, im] = [0, 0]
  for (let i = 0; i < x.length; i++) { const a = (6.283185307 * hz * i) / RATE; re += x[i] * Math.cos(a); im += x[i] * Math.sin(a) }
  return (2 * (re * re + im * im)) / x.length ** 2 / level(x) ** 2
}
/** Ovoz balandligi shu chastotada qanchalik «uradi»: 0 — tekis shovqin, 1 — to'liq zarbalar. */
function pulse(x: Float32Array, hz: number): number {
  let [re, im, all] = [0, 0, 0]
  for (let i = 0; i < x.length; i++) { const v = Math.abs(x[i]); const a = (6.283185307 * hz * i) / RATE; re += v * Math.cos(a); im += v * Math.sin(a); all += v }
  return (2 * Math.hypot(re, im)) / all
}

test.each(names)('%s: buzilmagan, kesilmagan, choksiz', (name) => {
  const x = EFFECTS[name]()
  expect(x.every(Number.isFinite)).toBe(true)
  expect(peak(x)).toBeGreaterThan(0.1)
  expect(peak(x)).toBeLessThan(1)
  expect(Math.abs(x.reduce((s, v) => s + v, 0) / x.length)).toBeLessThan(0.01)
  if (loops.has(name)) expect(seam(x)).toBeLessThan(1)
  else expect(Math.abs(x[x.length - 1])).toBeLessThan(0.02) // oxirida «chirt» etib uzilmaydi
})

test.each(CAR_KEYS)('%s: dvigatel ohangi aylanishga mos, sof ton emas', (key) => {
  const { idle, redline } = CARS[key].engine
  for (const rpm of engineSteps(idle, redline))
    for (const load of [false, true]) {
      const x = engineLoop(VOICES[key], rpm, load, 1)
      expect(x.every(Number.isFinite)).toBe(true)
      expect(peak(x)).toBeLessThan(1)
      expect(seam(x)).toBeLessThan(1)
      const fire = (Math.round((x.length / RATE) * (rpm / 120)) * VOICES[key].cylinders) / (x.length / RATE)
      // Quloq (va telefon karnayi) past tovushni kam eshitadi: o'lchov shu eshitiladigan qismda.
      const heard = filter(x.slice(), 'high', 420, 0.5, 0, 2)
      const harmonics = Array.from({ length: 10 }, (_, k) => share(heard, fire * (k + 1)))
      // Portlashlar seziladi: pastda alohida zarba, yuqorida ohang bo'lib. Lekin bitta tekis «g'uv» emas.
      expect(pulse(heard, fire) + harmonics.reduce((a, b) => a + b)).toBeGreaterThan(0.1)
      expect(Math.max(...harmonics)).toBeLessThan(0.7)
    }
})
