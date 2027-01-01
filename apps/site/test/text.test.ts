import { globSync, readFileSync } from 'node:fs'
import { BRAND, CAR_KEYS, CARS, ROUTES, RUN_LIMIT, SLOTS, SOUM, SURFACES } from '@sr/content'
import { COINS, REWARD, SAFE_SPEED } from '@sr/sim'
import { describe, expect, it } from 'vitest'
import { GUIDE, place } from '../src/lib/guide.ts'
import { LANGS, num } from '../src/lib/i18n.ts'
import { CAR_TEXT } from '../src/text/cars.ts'
import { POSTS } from '../src/text/devlog.ts'
import { GUIDE_TEXT } from '../src/text/guide.ts'
import { MAP_TEXT } from '../src/text/maps.ts'

const best = (score: (k: (typeof CAR_KEYS)[number]) => number) => CAR_KEYS.reduce((a, b) => (score(b) > score(a) ? b : a))
const grip = Object.fromEntries(SURFACES.map((s) => [s.key, s.grip]))

describe('matnlardagi daʼvolar raqamlarga mos', () => {
  it('mashinalar haqidagi “eng” soʻzlari', () => {
    expect([...CAR_KEYS].sort((a, b) => CARS[b].tank - CARS[a].tank).slice(0, 3)).toContain('escalade')
    expect(best((k) => Math.min(...ROUTES.map((r) => GUIDE.cars[k].maps[r.id].fuel)))).toBe('serenat')
    expect([...CAR_KEYS].sort((a, b) => CARS[b].tank - CARS[a].tank).slice(0, 5)).toContain('karvon')
    expect(Math.min(GUIDE.cars.karvon.climb.mud, GUIDE.cars.karvon.climb.snow)).toBe(50)
    expect(Math.abs(GUIDE.cars.sedan.climb.asphalt - GUIDE.cars.cityCoupe.climb.asphalt)).toBeLessThanOrEqual(1)
    expect(place('monolit', 'qor')).toBeLessThan(4)
    for (const id of ['qum', 'tuz'] as const) expect(GUIDE.cars.impuls.maps[id].time - Math.min(...CAR_KEYS.map((k) => GUIDE.cars[k].maps[id].time))).toBeLessThan(3)
    expect(best((k) => -CARS[k].tank)).toBe('zarba')
    expect(best((k) => -GUIDE.cars[k].stock.stop)).toBe('libellula')
    const steep = CAR_KEYS.filter((k) => GUIDE.cars[k].climb.asphalt > 100)
    expect(steep).toContain('hyper')
    expect(steep.length).toBeLessThan(CAR_KEYS.length / 2)
    expect(GUIDE.cars.zarba.maps.vodiy.time - Math.min(...CAR_KEYS.map((k) => GUIDE.cars[k].maps.vodiy.time))).toBeLessThan(1.5)
    expect(best((k) => CARS[k].price)).toBe('tovron')
    for (const r of ROUTES) expect(GUIDE.cars.serenat.maps[r.id].fuel).toBeGreaterThanOrEqual(0.63)
    // Yangi mashinalar matnidagi solishtirishlar.
    const cheap = CAR_KEYS.filter((k) => CARS[k].price < CARS.sedan.price)
    for (const k of cheap) expect(CARS.gentra.tank).toBeGreaterThanOrEqual(CARS[k].tank - 1)
    for (const k of ['malibu', 'sedan', 'offroad'] as const) expect(CARS.camaro.horsepower).toBeGreaterThan(CARS[k].horsepower * 1.3)
    expect(CAR_KEYS.filter((k) => CARS[k].mass > CARS.escalade.mass).length).toBeLessThan(4)
  })
  it('pulga eng qimmat beshta mashina sotiladi, narxi tartib bilan oshadi', () => {
    expect(Object.keys(SOUM)).toEqual(CAR_KEYS.slice(-5))
    expect(Object.values(SOUM)).toEqual([80_000, 105_000, 130_000, 155_000, 180_000])
  })
  it('mashina matnlaridagi sonlar', () => {
    for (const lang of LANGS) {
      expect(CAR_TEXT.vespero.tip[lang]).toContain(num(lang, GUIDE.cars.vespero.stock.to50, 1))
      expect(CAR_TEXT.tovron.tip[lang]).toContain(num(lang, GUIDE.cars.tovron.stock.stop, 1))
      expect(CAR_TEXT.tovron.tip[lang]).toContain(String(Math.round(CARS.tovron.top * 3.6)))
      expect(CAR_TEXT.libellula.tip[lang]).toContain(num(lang, GUIDE.cars.libellula.stock.stop, 1))
      expect(CAR_TEXT.parsek.tip[lang]).toContain(`${GUIDE.cars.parsek.climb.asphalt}%`)
      expect(CAR_TEXT.parsek.tip[lang]).toContain(`${GUIDE.cars.parsek.climb.snow}%`)
    }
  })
  it('qoʻllanmadagi mukofot va narxlar oʻyindagidek', () => {
    const mud = CAR_KEYS.filter((k) => !CARS[k].drive.rear).map((k) => GUIDE.cars[k].climb.mud)
    for (const lang of LANGS) {
      expect(GUIDE_TEXT.rewardRows[lang].map((r) => r[1].match(/\d+(, \d+)*/)![0])).toEqual([COINS.join(', '), REWARD.air, REWARD.flip, REWARD.nextFlip, REWARD.bridge, REWARD.checkpoint, REWARD.finish].map(String))
      const bonus = num(lang, ROUTES.find((r) => r.id === 'tuz')!.bonus, 2)
      expect(GUIDE_TEXT.bonusNote[lang]).toContain('×' + bonus)
      expect(GUIDE_TEXT.bonusNote[lang]).toContain(num(lang, RUN_LIMIT))
      expect(MAP_TEXT.tuz.tips[lang][1]).toContain('×' + bonus)
      expect(MAP_TEXT.botqoq.tips[lang][2]).toContain(`${Math.min(...mud)}–${Math.max(...mud)}%`)
      expect(GUIDE_TEXT.physicsText[lang][1]).toContain(`${GUIDE.cars.cityCoupe.climb.asphalt}%`)
      expect(GUIDE_TEXT.physicsText[lang][1]).toContain(`${GUIDE.cars.cityCoupe.climb.snow}%`)
      expect(GUIDE_TEXT.physicsText[lang][1]).toContain(`${GUIDE.cars.monolit.climb.snow}%`)
    }
    expect(Math.max(...ROUTES.map((r) => r.bonus))).toBe(1.45)
    expect(CARS.tovron.price / RUN_LIMIT).toBeGreaterThan(300)
  })
  it('xaritalar haqidagi sonlar', () => {
    const { vodiy, qum, qor, neft } = GUIDE.maps
    expect(vodiy.decks[0]).toMatchObject({ from: 824, speed: 51 })
    expect([vodiy.spans.length, vodiy.spans[0].from, vodiy.steepest.at]).toEqual([4, 493, 2542])
    expect([qum.steepest.down, qor.steepest.down, neft.spans.length]).toEqual([35, 35, 6])
    expect(Math.max(...Object.values(GUIDE.maps).map((m) => m.spans.length))).toBe(7)
    expect([qum.surfaces, qor.surfaces].map((s, i) => s.find((x) => x.key === ['sand', 'ice'][i])!.share)).toEqual([46, 18])
    expect(SURFACES).toHaveLength(13)
    expect(SLOTS).toHaveLength(23)
    expect(SAFE_SPEED * 3.6).toBeCloseTo(22, 0)
    expect(neft.steepest.at).toBe(3760)
    const { samarqand, shahar } = GUIDE.maps
    expect([samarqand.spans[0].from, samarqand.decks[0].from, samarqand.decks[0].speed, samarqand.steepest.at]).toEqual([404, 884, 52, 3448])
    expect(shahar.steepest.at).toBe(3352)
    expect(grip.wet).toBeCloseTo(grip.asphalt * 0.8)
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
