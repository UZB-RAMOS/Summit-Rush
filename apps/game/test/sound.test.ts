import { CAR_KEYS, CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { filter, level, RATE } from '../src/sound/dsp.ts'
import { EFFECTS, LOOPS, type EffectName } from '../src/sound/effects.ts'
import { engineLoop, engineSteps, VOICES } from '../src/sound/engine.ts'
import { airLevels } from '../src/sound/sound.ts'
import { print } from './voiceprint.ts'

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
      // Ikki quvurli motorda quloq har ikkinchi yoki to'rtinchi zarbani alohida ajratadi: V8 ning «g'udurlashi» shu.
      const beat = Math.max(...[1, 2, 4].map((k) => pulse(heard, fire / k)))
      expect(beat + harmonics.reduce((a, b) => a + b)).toBeGreaterThan(0.1)
      expect(Math.max(...harmonics)).toBeLessThan(0.7)
    }
})

test('30 ta mashinaning ovozi bir-biridan farq qiladi', () => {
  const all = CAR_KEYS.map((key) => ({ key, mark: print(key) }))
  const close: string[] = []
  for (let i = 0; i < all.length; i++)
    for (let j = 0; j < i; j++) {
      const [a, b] = [all[i].mark, all[j].mark]
      const apart = Math.sqrt(a.reduce((s, v, n) => s + (v - b[n]) ** 2, 0) / a.length)
      if (apart < 4.5) close.push(`${CARS[all[i].key].name} va ${CARS[all[j].key].name}: ${apart.toFixed(1)} dB`)
    }
  expect(close).toEqual([])
}, 30_000)

const CALM = { cover: 0, rain: 0, hail: 0, snow: 0, dust: 0, leaves: 0, fog: 0, wind: 0, storm: 0, bow: 0, wet: 0, white: 0, pool: 0 }
/** Ob-havo ovozi: kuzovning o'zidagilari ochiq, ko'chadagilari salonda oyna filtridan o'tib qo'shiladi. */
function heard(air: Partial<typeof CALM>, inside: boolean): Float32Array {
  const [own, out] = [new Float32Array(4 * RATE), new Float32Array(4 * RATE)]
  for (const [name, gain] of Object.entries(airLevels({ air: { ...CALM, ...air }, day: 1 }, inside, 20))) {
    if (!gain) continue
    const x = EFFECTS[name as EffectName]()
    const to = ['drum', 'drips', 'knock', 'grit'].includes(name) ? own : out
    for (let i = 0; i < to.length; i++) to[i] += x[i % x.length] * gain
  }
  if (inside) filter(out, 'low', 1500, 0.4)
  return own.map((v, i) => v + out[i])
}
const hiss = (x: Float32Array) => level(filter(x.slice(), 'high', 2500)) / level(filter(x.slice(), 'low', 900))

test.each([['yomg‘ir', { rain: 0.8, cover: 0.88, wind: 0.35 }], ['do‘l', { hail: 1, rain: 0.2, wind: 0.5 }]] as const)('salonda %s tomga uriladi: shuvullash oynadan tashqarida qoladi', (_name, air) => {
  const [inside, outside] = [heard(air, true), heard(air, false)]
  expect(hiss(inside)).toBeLessThan(hiss(outside) * 0.35)
  expect(level(inside)).toBeGreaterThan(level(outside))
  const calm = airLevels({ air: CALM, day: 1 }, true, 20)
  expect(Object.values(calm).every((v) => v === 0)).toBe(true)
})
