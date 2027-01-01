import { ALL_STARS, CARS, ROUTES, STAR, STAR_COINS, STAR_TIME, starCoins, starsFor, upgraded, type Levels } from '@sr/content'
import { botInput, generateTrack, Simulation, type Input } from '@sr/sim'
import { beforeEach, expect, test } from 'vitest'
import { merge } from '../src/merge.ts'
import { read, Save } from '../src/save.ts'

const disk = new Map<string, string>()
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k),
  key: (i: number) => [...disk.keys()][i] ?? null, get length() { return disk.size },
} })
const load = (data: unknown) => { disk.set('sr:save', JSON.stringify(data)); return new Save() }
beforeEach(() => disk.clear())
const [vodiy] = ROUTES

test.each(ROUTES.map((r) => [r.id, r] as const))('%s: yulduzlar tekin emas, lekin olsa boʻladi', (_, r) => {
  const ride = (level: number, drive: (s: Simulation) => Input) => {
    const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car: upgraded(CARS.cityCoupe, Array(5).fill(level) as Levels) })
    while (sim.state.status === 'running' && sim.state.time < 400) { sim.step(drive(sim)); sim.events.length = 0 }
    const out = { done: sim.state.status === 'finished', time: sim.state.time, haul: sim.haul() }
    sim.free()
    return out
  }
  const flat = () => ({ gas: true, brake: false, turbo: true })
  const stock = ride(0, flat)
  // Zavod holatidagi eng arzon mashinada pedalni bosib turish faqat marra yulduzini beradi.
  expect(stock.done).toBe(true)
  expect(starsFor(r, stock.time, stock.haul)).toBe(STAR.finish)
  // O'sha mashina kuchaytirilsa, vaqtga ulguradi.
  expect(ride(6, flat).time).toBeLessThanOrEqual(STAR_TIME[r.id])
  // Qatorma-qator ehtiyot haydagan odam tanga yulduzini oladi.
  const careful = ride(0, botInput)
  expect(careful.done).toBe(true)
  expect(careful.haul).toBeGreaterThan(STAR_COINS + 0.05)
}, 30_000)

test('har yulduz mukofotini bir marta beradi va qayta ochilganda ham turadi', () => {
  const save = load({ coins: 0 })
  expect(save.award(vodiy, STAR.finish | STAR.time)).toBe(STAR.finish | STAR.time)
  expect(save.data.coins).toBe(1000)
  expect(save.award(vodiy, STAR.finish | STAR.time)).toBe(0)
  expect(save.award(vodiy, ALL_STARS)).toBe(STAR.coins)
  expect(save.data.coins).toBe(1500)
  expect(new Save().stars('vodiy')).toBe(ALL_STARS)
})

test('yulduzlardan oldingi yozuv: marraga yetgan xaritada birinchi yulduz turadi, buzuq qiymat oʻyinni toʻxtatmaydi', () => {
  expect(load({ best: { vodiy: 3000, qum: 900 } }).data.stars).toEqual({ vodiy: STAR.finish })
  expect(load({ stars: { vodiy: 'x', qum: -4, yoq: 7 } }).data.stars).toEqual({})
  expect(load({ stars: 'x' }).data.stars).toEqual({})
})

test('ikki qurilmada olingan bir xil yulduz mukofoti ikki marta hisoblanmaydi', () => {
  const base = read({ coins: 100 })
  const a = read({ coins: 100 + starCoins(vodiy, STAR.finish | STAR.time), stars: { vodiy: STAR.finish | STAR.time } })
  const b = read({ coins: 100 + starCoins(vodiy, STAR.finish | STAR.coins), stars: { vodiy: STAR.finish | STAR.coins } })
  const both = merge(base, a, b)
  expect(both.stars).toEqual({ vodiy: ALL_STARS })
  expect(both.coins).toBe(100 + starCoins(vodiy, ALL_STARS))
})
