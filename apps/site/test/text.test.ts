import { globSync, readFileSync } from 'node:fs'
import { BRAND, CAR_KEYS, CARS, ROUTES, SLOTS, SURFACES } from '@sr/content'
import { SAFE_SPEED } from '@sr/sim'
import { describe, expect, it } from 'vitest'
import { GUIDE } from '../src/lib/guide.ts'
import { LANGS, num } from '../src/lib/i18n.ts'
import { CAR_TEXT } from '../src/text/cars.ts'
import { POSTS } from '../src/text/devlog.ts'
import { MAP_TEXT } from '../src/text/maps.ts'

const best = (score: (k: (typeof CAR_KEYS)[number]) => number) => CAR_KEYS.reduce((a, b) => (score(b) > score(a) ? b : a))
const grip = Object.fromEntries(SURFACES.map((s) => [s.key, s.grip]))

describe('matnlardagi daʼvolar raqamlarga mos', () => {
  it('mashinalar haqidagi “eng” soʻzlari', () => {
    expect(best((k) => CARS[k].tank)).toBe('serenat')
    expect(best((k) => -CARS[k].tank)).toBe('zarba')
    expect(best((k) => -GUIDE.cars[k].stock.stop)).toBe('libellula')
    expect(best((k) => GUIDE.cars[k].climb.asphalt)).toBe('zarba')
    expect(best((k) => CARS[k].air.maxSpin)).toBe('fiamma')
    expect(best((k) => CARS[k].price)).toBe('parsek')
    expect(ROUTES.filter((r) => best((k) => GUIDE.cars[k].maps[r.id].fuel) === 'serenat')).toHaveLength(2)
  })
  it('mashina matnlaridagi sonlar', () => {
    for (const lang of LANGS) {
      expect(CAR_TEXT.vespero.tip[lang]).toContain(num(lang, GUIDE.cars.vespero.stock.to100, 1))
      expect(CAR_TEXT.tovron.tip[lang]).toContain(String(GUIDE.cars.tovron.stock.stop))
      expect(CAR_TEXT.libellula.tip[lang]).toContain(String(GUIDE.cars.libellula.stock.stop))
      expect(CAR_TEXT.parsek.tip[lang]).toContain(`${GUIDE.cars.parsek.climb.asphalt}%`)
    }
  })
  it('xaritalar haqidagi sonlar', () => {
    const { vodiy, qum, qor, neft } = GUIDE.maps
    expect(vodiy.decks[0]).toMatchObject({ from: 574, speed: 56 })
    expect([vodiy.spans.length, vodiy.spans[0].from, vodiy.steepest.at]).toEqual([12, 226, 1162])
    expect([qum.steepest.down, qor.steepest.down, neft.spans.length]).toEqual([31, 31, 18])
    expect(Math.max(...Object.values(GUIDE.maps).map((m) => m.spans.length))).toBe(18)
    expect([qum.surfaces, qor.surfaces].map((s, i) => s.find((x) => x.key === ['sand', 'ice'][i])!.share)).toEqual([41, 18])
    expect(SURFACES).toHaveLength(13)
    expect(SLOTS).toHaveLength(23)
    expect(SAFE_SPEED * 3.6).toBeCloseTo(22, 0)
    expect(neft.steepest.at).toBeGreaterThan(3900)
    expect(grip.asphalt / grip.ice).toBeCloseTo(6.25)
    expect(grip.boards / grip.mud).toBeGreaterThan(1.5)
    for (const k of CAR_KEYS) for (const r of ROUTES) expect(GUIDE.cars[k].maps[r.id].coins).toBeLessThanOrEqual(GUIDE.cars[k].maps.tuz.coins)
    const three = [...CAR_KEYS].sort((a, b) => GUIDE.cars[a].maps.qor.time - GUIDE.cars[b].maps.qor.time).slice(0, 3)
    for (const k of three) expect(CARS[k].drive.front).toBeGreaterThan(0)
  })
})

describe('matnlar butun', () => {
  it('hech bir tilda boʻsh joy yoʻq', () => {
    for (const lang of LANGS) {
      for (const k of CAR_KEYS) expect(CAR_TEXT[k].about[lang].length * CAR_TEXT[k].tip[lang].length).toBeGreaterThan(0)
      for (const r of ROUTES) expect(MAP_TEXT[r.id].tips[lang]).toHaveLength(3)
      for (const p of POSTS) expect(p.body[lang]).toHaveLength(p.body.uz.length)
    }
  })
  it('oʻyin nomi faqat brand.ts da yozilgan', () => {
    const files = globSync('apps/{site,game}/{src,public}/**/*.{ts,astro,css,js,svg}')
    expect(files.length).toBeGreaterThan(40)
    expect(files.filter((f) => readFileSync(f, 'utf8').includes(BRAND.name))).toEqual([])
  })
})
