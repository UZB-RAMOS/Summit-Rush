import { CAR_KEYS, CARS, FACTORY, GROUPS, KITS, partPrice, SLOTS, TUNING, type Slot, type Style } from '@sr/content'
import type { BufferGeometry } from 'three'
import { beforeEach, expect, test } from 'vitest'
import { buildBody, lofts } from '../src/car/body.ts'
import { SHAPES } from '../src/car/shapes.ts'
import { fitParts, shapeKey, type Stuff } from '../src/car/tuning.ts'
import { sample } from '../src/icons.ts'
import { Save } from '../src/save.ts'

const disk = new Map<string, string>()
Object.assign(globalThis, { localStorage: { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v) } })
beforeEach(() => disk.clear())
const load = (data: unknown) => { disk.set('sr:save', JSON.stringify(data)); return new Save() }
const BUILT: Slot[] = ['front', 'hood', 'skirts', 'arches', 'roof', 'rear', 'exhaust', 'plate']

test('har guruhda boʻlim bor, har qismning belgisi chiziladi', () => {
  expect([...new Set(TUNING.map((t) => t.group))].sort()).toEqual(GROUPS.map(([id]) => id).sort())
  for (const { slot, parts } of TUNING) for (const p of [null, ...parts]) {
    const art = sample(slot, p, '#888')
    expect(art, `${slot}/${p?.id}`).toMatch(/^<(svg|i)/)
    expect(art, `${slot}/${p?.id}`).not.toMatch(/undefined|NaN/)
  }
})

test('tayyor toʻplamlar faqat bor qismlardan tuzilgan va bir-biridan farq qiladi', () => {
  for (const { id, style } of KITS) for (const [slot, part] of Object.entries(style)) expect(partPrice(slot as Slot, part), `${id}: ${slot}/${part}`).toBeGreaterThan(0)
  expect(new Set(KITS.map((k) => JSON.stringify(k.style))).size).toBe(KITS.length)
})

test('bir nechta qism birga olinadi: tanga yetmasa hech biri olinmaydi', () => {
  const wish = { paint: 'anor', neon: 'feruza', front: 'lab' }
  const price = Object.entries(wish).reduce((n, [s, id]) => n + partPrice(s as Slot, id)!, 0)
  const poor = load({ coins: price - 1 })
  expect(poor.fitAll('cityCoupe', wish)).toBe(false)
  expect(poor.data.coins).toBe(price - 1)
  expect(poor.style('cityCoupe')).toEqual(FACTORY)
  const rich = load({ coins: price })
  expect(rich.priceOf('cityCoupe', wish)).toBe(price)
  expect(rich.fitAll('cityCoupe', wish)).toBe(true)
  expect(rich.data.coins).toBe(0)
  expect(rich.style('cityCoupe')).toEqual({ ...FACTORY, ...wish })
  // Olingan qismlar qayta sotilmaydi.
  expect(rich.priceOf('cityCoupe', wish)).toBe(0)
})

test('eski yozuv (8 boʻlimli) yangi boʻlimlar bilan ham oʻqiladi', () => {
  const save = load({ styles: { cityCoupe: { on: { paint: 'anor', wheels: 'tig' }, got: ['paint:anor', 'wheels:tig'] } } })
  expect(save.style('cityCoupe')).toEqual({ ...FACTORY, paint: 'anor', wheels: 'tig' })
  expect(Object.keys(save.style('cityCoupe'))).toEqual([...SLOTS])
})

test('shakl oʻzgarsa model qayta quriladi, rang oʻzgarsa yoʻq', () => {
  const key = (s: Partial<Style>) => shapeKey({ ...FACTORY, ...s })
  for (const slot of [...BUILT, 'wheels', 'size', 'tyre', 'spoiler'] as Slot[]) for (const p of TUNING.find((t) => t.slot === slot)!.parts) if (p.id !== 'karbon') expect(key({ [slot]: p.id }), `${slot}/${p.id}`).not.toBe(key({}))
  for (const s of [{ paint: 'anor' }, { stripe: 'olov' }, { ink: 'oq' }, { hood: 'karbon' }, { smoke: 'oq' }, { stance: 'past' }, { helmet: 'oq' }]) expect(key(s)).toBe(key({}))
})

test.each(CAR_KEYS)('%s: har detal kuzovga tushadi, yerga tegmaydi va joyidan uchib ketmaydi', (key) => {
  const shape = SHAPES[key]
  const loft = lofts(shape)
  const s = buildBody(shape, loft, 0.4)
  const floor = -CARS[key].wheel.radius
  const [tail, nose] = shape.frame.x
  const build = (style: Partial<Style>) => {
    const list: [BufferGeometry, Stuff][] = []
    fitParts({ shape, loft, s, add: (g, m) => list.push([g, m]) }, { ...FACTORY, ...style })
    return list
  }
  const size = (list: [BufferGeometry, Stuff][]) => list.reduce((n, [g]) => Array.from(g.attributes.position.array).reduce((a, v, i) => a + v * v * ((i % 7) + 1), n), 0)
  const plain = size(build({}))
  for (const slot of BUILT) for (const { id } of TUNING.find((t) => t.slot === slot)!.parts) {
    const at = `${key} ${slot}/${id}`
    const list = build({ [slot]: id })
    // Zavodda shu qism bo'lsa yoki faqat bo'yalsa, shakl o'zgarmasligi mumkin.
    if (!['yoq', 'karbon', 'diffuzor', 'havo'].includes(id)) expect(Math.abs(size(list) - plain), at).toBeGreaterThan(0.01)
    for (const [g] of list) {
      const p = g.attributes.position.array
      expect(Array.prototype.every.call(p, Number.isFinite), at).toBe(true)
      expect(Array.prototype.every.call(g.attributes.normal.array, Number.isFinite), at).toBe(true)
      g.computeBoundingBox()
      const { min, max } = g.boundingBox!
      expect(min.y, at).toBeGreaterThan(floor + 0.03)
      expect(max.y, at).toBeLessThan(2.6)
      expect(min.x, at).toBeGreaterThan(tail - 0.6)
      expect(max.x, at).toBeLessThan(nose + 0.5)
      expect(Math.max(-min.z, max.z), at).toBeLessThan(1.35)
    }
  }
})
