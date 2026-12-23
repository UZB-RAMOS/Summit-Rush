import { CAR_KEYS, FACTORY, GIFTS, LADDERS, PAINTS, partPrice, PEAKS, SLOTS, STATS, TUNING } from '@sr/content'
import { beforeEach, expect, test } from 'vitest'
import { accentOf, contrast, paintColor } from '../src/accent.ts'
import { withSpoiler } from '../src/car/extras.ts'
import { SHAPES } from '../src/car/shapes.ts'
import { Save } from '../src/save.ts'

const disk = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) } })
const load = (data: unknown) => { disk.set('sr:save', typeof data === 'string' ? data : JSON.stringify(data)); return new Save() }
const again = () => new Save()
beforeEach(() => disk.clear())

test('qism tangaga olinadi, oʻrnatiladi va qayta ochilganda ham turadi', () => {
  const save = load({ coins: 1000 })
  expect(save.fit('cityCoupe', 'paint', 'anor')).toBe(true)
  expect(save.data.coins).toBe(400)
  expect(again().style('cityCoupe')).toEqual({ ...FACTORY, paint: 'anor' })
  // Zavod holatiga qaytish ham, olingan qismni qayta qo'yish ham bepul.
  expect(save.fit('cityCoupe', 'paint', '')).toBe(true)
  expect(save.fit('cityCoupe', 'paint', 'anor')).toBe(true)
  expect(save.data.coins).toBe(400)
})

test('tanga yetmasa, mashina oʻzinikimas yoki qism yoʻq boʻlsa oʻrnatilmaydi', () => {
  const save = load({ coins: 500 })
  expect(save.fit('cityCoupe', 'paint', 'anor')).toBe(false)
  expect(save.fit('sedan', 'paint', 'qor')).toBe(false)
  expect(save.fit('cityCoupe', 'paint', 'yoqbunday')).toBe(false)
  expect(save.data.coins).toBe(500)
  expect(save.style('cityCoupe')).toEqual(FACTORY)
})

test('qism bitta mashinaniki: boshqasiga oʻtmaydi', () => {
  const save = load({ coins: 5000, cars: { sedan: [0, 0, 0, 0, 0] } })
  save.fit('sedan', 'neon', 'feruza')
  expect(save.hasPart('sedan', 'neon', 'feruza')).toBe(true)
  expect(save.hasPart('cityCoupe', 'neon', 'feruza')).toBe(false)
})

test('buzilgan yozuvdan faqat toʻgʻri va olingan qismlar oʻqiladi', () => {
  const on = { paint: 'anor', tint: 'kok', wheels: 7, neon: '__proto__', rim: 'oltin' }
  const save = load({ coins: 10, styles: { cityCoupe: { on, got: ['paint:anor', 'rim:yoq', 'neon:__proto__', 'x:y', 5, 'paint:anor'] }, sedan: { on: { paint: 'qor' }, got: ['paint:qor'] }, drift: null }, stats: { metres: 'x', air: 2.4, flips: -3 }, done: { flips: 99 }, gift: 4 })
  expect(save.style('cityCoupe')).toEqual({ ...FACTORY, paint: 'anor' })
  expect(save.data.styles.cityCoupe?.got).toEqual(['paint:anor'])
  expect(save.data.styles.sedan).toBeUndefined()
  expect(save.data.stats).toMatchObject({ metres: 0, air: 2.4, flips: 0 })
  expect(save.data.done.flips).toBe(LADDERS.find((l) => l.stat === 'flips')!.steps.length)
  expect(save.gift(5)).toEqual({ ready: true, step: 0 })
})

test('vazifa: yigʻindi qoʻshiladi, choʻqqi eng kattasi boʻladi, mukofot bir marta beriladi', () => {
  const save = load({})
  save.count({ flips: 1, air: 2.2 })
  save.count({ flips: 2, air: 1.1 })
  expect(save.data.stats).toMatchObject({ flips: 3, air: 2.2 })
  expect(save.tasks().find((t) => t.ladder.stat === 'flips')).toMatchObject({ goal: 1, now: 3, ready: true })
  expect(save.claim('flips')).toBe(300)
  expect(save.claim('flips')).toBe(0)
  expect(save.tasks().find((t) => t.ladder.stat === 'flips')).toMatchObject({ goal: 10, now: 3, ready: false })
  expect(again().data.coins).toBe(300)
})

test('vazifa: garaj, yaxshilash va xarita hisobi oldingi yutuqlarni ham koʻradi', () => {
  const save = load({ cars: { sedan: [2, 1, 0, 0, 0] }, best: { vodiy: 3000, qum: 100 } })
  const now = Object.fromEntries(save.tasks().map((t) => [t.ladder.stat, t.now]))
  expect(now).toMatchObject({ cars: 2, upgrades: 3, maps: 1 })
  expect(save.tasks()[0].ready).toBe(true)
})

test('kunlik sovgʻa: kuniga bir marta, qoldirilgan kun hech narsani kuydirmaydi', () => {
  const save = load({})
  expect(save.takeGift(100)).toBe(GIFTS[0])
  expect(save.takeGift(100)).toBe(0)
  expect(save.takeGift(140)).toBe(GIFTS[1])
  for (let i = 2; i < 7; i++) expect(save.takeGift(140 + i)).toBe(GIFTS[i])
  expect(save.takeGift(200)).toBe(GIFTS[0])
})

test('vazifalar roʻyxati: har koʻrsatkich bor, maqsad va mukofot oʻsib boradi', () => {
  expect(LADDERS.map((l) => l.stat).sort()).toEqual([...STATS].sort())
  expect(PEAKS.every((p) => STATS.includes(p))).toBe(true)
  for (const { steps, goal } of LADDERS) {
    expect(goal).toContain('{n}')
    for (let i = 1; i < steps.length; i++) for (const k of [0, 1]) expect(steps[i][k]).toBeGreaterThan(steps[i - 1][k])
  }
  expect(LADDERS.find((l) => l.stat === 'cars')!.steps.at(-1)![0]).toBe(CAR_KEYS.length)
})

test('tuning roʻyxati: id takrorlanmaydi, hamma qismning narxi bor, zavod holati bepul', () => {
  expect(TUNING.map((t) => t.slot)).toEqual([...SLOTS])
  for (const { slot, parts } of TUNING) {
    expect(new Set(parts.map((p) => p.id)).size).toBe(parts.length)
    for (const p of parts) expect(partPrice(slot, p.id)).toBeGreaterThan(0)
    expect(partPrice(slot, '')).toBe(0)
  }
})

test.each(CAR_KEYS)('%s: toʻrtta spoyler toʻrt xil, zavodniki yechiladi', (key) => {
  const sets = ['lab', 'dum', 'qanot', 'baland'].map((id) => withSpoiler(SHAPES[key], id))
  expect(new Set(sets.map((s) => s.join())).size).toBe(4)
  const bare = withSpoiler(SHAPES[key], 'yoq')
  for (const s of sets) expect(s.length).toBe(bare.length + 1)
})

test('menyu urgʻu rangi har qanday boʻyoqda oʻqiladi', () => {
  for (const key of CAR_KEYS) expect(contrast(accentOf(paintColor(key, FACTORY))), key).toBeGreaterThanOrEqual(6.4)
  for (const p of PAINTS) expect(contrast(accentOf(paintColor('cityCoupe', { ...FACTORY, paint: p.id }))), p.id).toBeGreaterThanOrEqual(6.4)
})
