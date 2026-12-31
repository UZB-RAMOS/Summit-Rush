import { boughtAt, FACTORY, missionsOf, partSeason, PASS_LEVELS, passReward, ROAD_DAY, seasonAt, seasonById, THEMES, TUNING, weekStart, type Slot } from '@sr/content'
import { beforeEach, expect, test, vi } from 'vitest'

const disk = new Map<string, string>()
vi.stubGlobal('localStorage', { getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k), key: (i: number) => [...disk.keys()][i] ?? null, get length() { return disk.size } })
const { newPass, passLevel, passXp, read, Save } = await import('../src/save.ts')
const { merge } = await import('../src/merge.ts')
beforeEach(() => disk.clear())

const NOW = Date.UTC(2027, 0, 10, 12)
const SEASON = seasonAt(NOW)
const at = (d: number) => NOW + d * 86_400_000

test('mavsum oyning 1-kuni Toshkentda yarim tunda almashadi, 12 mavzu yil boʻyi aylanadi', () => {
  expect(new Date(SEASON.start).toISOString()).toBe('2026-12-31T19:00:00.000Z')
  expect(new Date(SEASON.end).toISOString()).toBe('2027-01-31T19:00:00.000Z')
  expect([seasonAt(SEASON.end - 1).id, seasonAt(SEASON.end).id]).toEqual([SEASON.id, SEASON.id + 1])
  for (let i = 0; i < 24; i++) expect(seasonById(SEASON.id + i).end).toBe(seasonById(SEASON.id + i + 1).start)
  expect(new Set(THEMES.map((t) => t.name)).size).toBe(12)
  expect(seasonById(SEASON.id + 11).theme).toBe(THEMES[11])
})

test('oxirgi haftada olingan Premium keyingi mavsumni ham ochadi', () => {
  expect(boughtAt(NOW)).toEqual([SEASON.id])
  expect(boughtAt(SEASON.end - 3 * 86_400_000)).toEqual([SEASON.id, SEASON.id + 1])
})

test('har oyda oʻsha oyning hamma qismi 50 daraja ichida beriladi, Premium qatorida boʻsh joy yoʻq', () => {
  for (let month = 1; month <= 12; month++) {
    const given: string[] = []
    for (let l = 1; l <= PASS_LEVELS; l++) for (const paid of [false, true]) {
      const r = passReward(month, l, paid)
      if (paid) expect(r).not.toBeNull()
      if (r && 'part' in r) { given.push(r.part); const [slot, id] = r.part.split(':'); expect(partSeason(slot as Slot, id), r.part).toBe(month) }
    }
    const all = TUNING.flatMap((t) => t.parts.filter((p) => p.season === month).map((p) => `${t.slot}:${p.id}`))
    expect(given.sort()).toEqual(all.sort())
  }
})

test('missiyalar: haftada 4 oddiy va 4 Premium, Premiumsiz ham 50-darajaga yetsa boʻladi', () => {
  for (let id = SEASON.id; id < SEASON.id + 12; id++) {
    const all = missionsOf(id)
    expect(all).toHaveLength(32)
    for (let w = 0; w < 4; w++) for (const paid of [false, true]) expect(new Set(all.filter((m) => m.week === w && m.paid === paid).map((m) => m.stat)).size).toBe(4)
    expect(all.filter((m) => !m.paid).reduce((n, m) => n + m.xp, 0) + 28 * ROAD_DAY).toBeGreaterThanOrEqual(PASS_LEVELS * 100 * 0.98)
  }
})

test('yurish ball beradi, kunlik chegarasi bor; Premium missiyalar faqat Premium bilan sanaladi', () => {
  const save = new Save()
  expect(save.missions(NOW).filter((m) => !m.open).length).toBeGreaterThan(0)
  save.progress({ metres: 100_000, flips: 99, clean: 99, air: 9, speed: 400, coins: 99_999, finishes: 99, cans: 999, bridges: 99, daily: 9 }, NOW)
  expect(save.data.pass.road).toBe(ROAD_DAY)
  expect(save.missions(NOW).every((m) => m.done === !m.paid)).toBe(true)
  save.progress({ metres: 100_000 }, NOW)
  expect(save.data.pass.road).toBe(ROAD_DAY)
  save.premium = () => true
  const { done } = save.progress({ metres: 100_000, flips: 99, clean: 99, air: 9, speed: 400, coins: 99_999, finishes: 99 }, at(1))
  expect(done.length).toBeGreaterThan(0)
  expect(done.every((m) => m.paid)).toBe(true)
  expect(save.data.pass.road).toBe(ROAD_DAY * 2)
  // Keyingi haftaniki hali yopiq.
  expect(save.missions(NOW).some((m) => weekStart(SEASON, m.week) > NOW)).toBe(false)
})

const full = () => { const p = newPass(SEASON.id); for (const m of missionsOf(SEASON.id)) p.tasks[m.id] = m.goal; p.road = 3000; return p }

test('mukofot bir marta olinadi; Premium keyin olinsa ham oʻtilgan darajalari beriladi', () => {
  const save = new Save()
  save.data.pass = full()
  expect(passLevel(save.data.pass)).toBe(PASS_LEVELS)
  expect(save.takePass(1, true)).toBeNull()
  save.takePassAll()
  const coins = save.data.coins
  expect(coins).toBeGreaterThan(0)
  expect(save.takePassAll()).toEqual([])
  save.premium = () => true
  expect(save.takePass(1, true)).toEqual({ part: 'paint:oy1' })
  save.takePassAll()
  expect(save.data.skins).toHaveLength(12)
  expect(save.data.coins).toBeGreaterThan(coins)
  // Hamma mashinaga yaraydi va pul soʻralmaydi.
  expect(save.fit('cityCoupe', 'paint', 'oy1-b')).toBe(true)
  expect(save.fit('cityCoupe', 'paint', 'oy2')).toBe(false)
  expect(new Save().data).toEqual(save.data)
  expect(new Save().style('cityCoupe')).toEqual({ ...FACTORY, paint: 'oy1-b' })
})

test('yangi oyda hisob boshidan, olinmagan mukofotlar oʻzi hamyonga tushadi, soat orqaga surilsa eskisiga qaytmaydi', () => {
  const save = new Save()
  save.data.pass = full()
  expect(save.pass(SEASON.end + 1).season).toBe(SEASON.id + 1)
  expect(passXp(save.data.pass)).toBe(0)
  expect(save.data.coins).toBeGreaterThan(0)
  expect(save.data.skins).toHaveLength(2)
  expect(save.pass(NOW).season).toBe(SEASON.id + 1)
})

test('ikki qurilma: ball qoʻshiladi, bir daraja ikki marta tanga bermaydi', () => {
  const base = read({ coins: 100, pass: { season: SEASON.id, road: 500, free: [], paid: [] } })
  const play = (road: number, free: number[], coins: number) => read({ ...structuredClone(base), coins, pass: { ...base.pass, road, free } })
  const r = passReward(1, 2, false) as { coins: number }
  const both = merge(base, play(600, [2], 100 + r.coins), play(550, [2], 100 + r.coins))
  expect(both.pass).toMatchObject({ road: 650, free: [2] })
  expect(both.coins).toBe(100 + r.coins)
  const one = play(600, [2], 100 + r.coins)
  expect(merge(base, base, one)).toEqual(one)
})

test('buzilgan mavsum yozuvi oʻyinni toʻxtatmaydi', () => {
  expect(read({ pass: { season: SEASON.id, road: 'x', tasks: [1], free: [0, 1, 1, 99, 'a'] }, skins: ['paint:oy1', 'paint:anor', 5] })).toMatchObject({ pass: { road: 0, free: [1], tasks: {} }, skins: ['paint:oy1'] })
})

test('pulga sotiladigan mashina tangaga olinmaydi, server bergani garajda qoladi va ikki qurilmada tanga qaytarmaydi', () => {
  const save = new Save()
  save.data.coins = 9e8
  expect(save.buy('tovron', true)).toBe(false)
  expect(save.data.coins).toBe(9e8)
  expect(save.buy('trassa')).toBe(true)
  expect(save.collect()).toBe(false)
  save.given = () => ['tovron', 'begona']
  expect([save.collect(), save.collect(), save.owns('tovron')]).toEqual([true, false, true])
  expect(new Save().owns('tovron')).toBe(true)
  const base = read({ coins: 500 })
  const got = read({ coins: 500, cars: { tovron: [0, 0, 0, 0, 0] } })
  expect(merge(base, got, structuredClone(got)).coins).toBe(500)
})
