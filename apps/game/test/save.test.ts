import { CAR_KEYS, CARS, DAILY_TRIES, FACTORY, GEM_COINS, GIFTS, KITS, LADDERS, LEVEL_MAPS, levelCoins, levelCost, levelGems, PAINTS, partGems, partPrice, partSeason, PEAKS, RETIRED, ROUTES, SLOTS, STATS, TOP_LEVEL, TUNING, upgradeCost, type Slot } from '@sr/content'
import { beforeEach, expect, test } from 'vitest'
import { accentOf, contrast, paintColor } from '../src/accent.ts'
import { spoilerOf } from '../src/car/extras.ts'
import { Fit } from '../src/car/fit.ts'
import { Save } from '../src/save.ts'
import { dump, fill, useOwner, wipe } from '../src/store.ts'
import owned from './owned.json'
import { metaOf } from '../../../tools/hulls.ts'

const disk = new Map<string, string>()
Object.assign(globalThis, { localStorage: {
  getItem: (k: string) => disk.get(k) ?? null, setItem: (k: string, v: string) => void disk.set(k, v), removeItem: (k: string) => void disk.delete(k),
  key: (i: number) => [...disk.keys()][i] ?? null, get length() { return disk.size },
} })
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
  const save = load({ coins: 10, styles: { cityCoupe: { on, got: ['paint:anor', 'rim:yoq', 'neon:__proto__', 'x:y', 5, 'paint:anor'] }, sedan: { on: { paint: 'qor' }, got: ['paint:qor'] }, zarba: null }, stats: { metres: 'x', air: 2.4, flips: -3 }, done: { flips: 99 }, gift: 4 })
  expect(save.style('cityCoupe')).toEqual({ ...FACTORY, paint: 'anor' })
  expect(save.data.styles.cityCoupe?.got).toEqual(['paint:anor'])
  expect(save.data.styles.sedan).toBeUndefined()
  expect(save.data.stats).toMatchObject({ metres: 0, air: 2.4, flips: 0 })
  expect(save.data.done.flips).toBe(LADDERS.find((l) => l.stat === 'flips')!.steps.length)
  expect(save.gift(5)).toEqual({ ready: true, step: 0 })
})

test('garajdan olib tashlangan mashina uchun hamma tanga qaytadi, faqat bir marta', () => {
  const old = { coins: 100, car: 'chaqmoq', cars: { cityCoupe: [0, 0, 0, 0, 0], chaqmoq: [2, 0, 0, 0, 0] }, styles: { chaqmoq: { on: { paint: 'anor' }, got: ['paint:anor', 'paint:anor', 'x:y'] } } }
  const save = load(old)
  // Narxi, ikki daraja (o'sha paytdagi narxda: 1 850 va 2 450) va bitta bo'yoq.
  const back = 100 + 95_000 + 1850 + 2450 + partPrice('paint', 'anor')!
  expect(save.data.coins).toBe(back)
  expect(save.data.car).toBe('cityCoupe')
  save.earn(10)
  expect(again().data.coins).toBe(back + 10)
  expect(Object.keys(again().data.cars)).toEqual(['cityCoupe'])
  expect(CAR_KEYS.some((k) => k in RETIRED)).toBe(false)
})

test('vazifa: yigʻindi qoʻshiladi, choʻqqi eng kattasi boʻladi, mukofot bir marta beriladi', () => {
  const save = load({})
  save.count({ flips: 1, air: 2.2 })
  save.count({ flips: 2, air: 1.1 })
  expect(save.data.stats).toMatchObject({ flips: 3, air: 2.2 })
  expect(save.tasks().find((t) => t.ladder.stat === 'flips')).toMatchObject({ goal: 1, now: 3, ready: true })
  const [first] = LADDERS.find((l) => l.stat === 'flips')!.steps
  expect(save.claim('flips')).toBe(first[1])
  expect(save.claim('flips')).toBe(0)
  expect(save.tasks().find((t) => t.ladder.stat === 'flips')).toMatchObject({ goal: 10, now: 3, ready: false })
  expect(again().data.coins).toBe(first[1])
})

test('oʻyin yangilansa ham olingan narsa yoʻqolmaydi: eski mashina, qism va xaritalar roʻyxatda turadi', () => {
  // owned.json — oʻyinchilarda bor boʻlishi mumkin boʻlgan hamma narsa. Undan hech narsa oʻchirilmaydi, faqat qoʻshiladi.
  for (const k of owned.cars) expect(CAR_KEYS.includes(k as never) || k in RETIRED, k).toBe(true)
  for (const p of [...owned.parts, ...owned.skins]) { const [slot, id] = p.split(':') as [Slot, string]; expect((partPrice(slot, id) ?? 0) + partGems(slot, id) + partSeason(slot, id), p).toBeGreaterThan(0) }
  expect(TUNING.flatMap((t) => t.parts.map((p) => `${t.slot}:${p.id}`)).filter((p) => !owned.parts.includes(p) && !owned.skins.includes(p)), 'yangi qismni owned.json ga qoʻshing').toEqual([])
  for (const m of owned.maps) expect(ROUTES.some((r) => r.id === m), m).toBe(true)
  for (const s of owned.stats) expect(STATS.includes(s as never), s).toBe(true)
  expect(CAR_KEYS.filter((k) => !owned.cars.includes(k)), 'yangi mashinani owned.json ga qoʻshing').toEqual([])

  const all = {
    coins: 123_456, car: 'tovron', route: 'tuz', cars: Object.fromEntries(owned.cars.map((k, i) => [k, [i % 11, 10, 0, 3, 1]])),
    best: Object.fromEntries(ROUTES.map((r) => [r.id, r.length])), styles: { tovron: { on: { paint: 'anor' }, got: owned.parts } },
    stats: Object.fromEntries(owned.stats.map((s) => [s, 5])), done: { flips: 1 }, gift: { day: 20_000, step: 9 }, skins: owned.skins,
  }
  const save = load(all)
  save.earn(1)
  for (const s of [save, again()]) {
    expect(s.data).toMatchObject({ ...all, coins: 123_457, styles: { tovron: { got: owned.parts, on: { ...FACTORY, paint: 'anor' } } } })
  }
})

test('yangiroq oʻyin yozgan maydonlar eski oʻyinda ham oʻchib ketmaydi', () => {
  const save = load({ v: 9, coins: 5, badge: { a: 1 }, cars: { cityCoupe: [1, 0, 0, 0, 0], kelajak: [3, 0, 0, 0, 0], chaqmoq: [0, 0, 0, 0, 0] }, styles: { cityCoupe: { on: {}, got: ['paint:anor', 'kabina:oltin', 'buzuq'] } } })
  save.earn(1)
  const now = JSON.parse(disk.get('sr:save')!)
  expect(now).toMatchObject({ badge: { a: 1 }, cars: { kelajak: [3, 0, 0, 0, 0], cityCoupe: [1, 0, 0, 0, 0] } })
  expect(now.cars.chaqmoq).toBeUndefined()
  expect(now.styles.cityCoupe.got).toEqual(['paint:anor', 'kabina:oltin'])
  const coins = again().data.coins
  expect(coins).toBe(save.data.coins)
})

test('buzilgan yozuv oʻrniga oldingi sogʻ nusxa olinadi', () => {
  load({ coins: 777, cars: { sedan: [1, 0, 0, 0, 0] } })
  const save = load('{"coins": 9')
  expect(save.data.coins).toBe(777)
  expect(save.owns('sedan')).toBe(true)
  expect(disk.get('sr:save:bad')).toBe('{"coins": 9')
})

test('akkauntlar bir-biriga aralashmaydi, akkauntsiz yutuq yangi akkauntga toʻliq koʻchadi', () => {
  load({ coins: 40 }).keepGhost('vodiy', 'kod')
  disk.set('sr:sound', 'off')
  expect(fill('a1', dump(''))).toBe(true)
  useOwner('a1')
  const save = new Save()
  expect(save.data.coins).toBe(40)
  expect(save.ghost('vodiy')).toBe('kod')
  save.earn(60)
  useOwner('')
  expect(new Save().data.coins).toBe(40)
  wipe('a1')
  expect([...disk.keys()].filter((k) => k.startsWith('sr:u:'))).toEqual([])
  expect(disk.get('sr:sound')).toBe('off')
})

test('vazifa: garaj, yaxshilash va xarita hisobi oldingi yutuqlarni ham koʻradi', () => {
  const save = load({ cars: { sedan: [2, 1, 0, 0, 0] }, best: { vodiy: 3000, qum: 100 } })
  const now = Object.fromEntries(save.tasks().map((t) => [t.ladder.stat, t.now]))
  expect(now).toMatchObject({ cars: 2, upgrades: 3, maps: 1 })
  expect(save.tasks()[0].ready).toBe(true)
})

test('hammasini olish: ketma-ket pogʻonalar va kunlik mukofot birdan, ikkinchi marta hech narsa yoʻq', () => {
  const save = load({ stats: { flips: 12 } })
  const steps = LADDERS.find((l) => l.stat === 'flips')!.steps
  expect(save.claimAll(100)).toBe(GIFTS[0] + steps[0][1] + steps[1][1])
  expect(save.data.coins).toBe(GIFTS[0] + steps[0][1] + steps[1][1])
  expect(save.tasks().some((t) => t.ready)).toBe(false)
  expect(save.claimAll(100)).toBe(0)
})

test('kunlik sovgʻa: kuniga bir marta, qoldirilgan kun hech narsani kuydirmaydi', () => {
  const save = load({})
  expect(save.takeGift(100)).toBe(GIFTS[0])
  expect(save.takeGift(100)).toBe(0)
  expect(save.takeGift(140)).toBe(GIFTS[1])
  for (let i = 2; i < 7; i++) expect(save.takeGift(140 + i)).toBe(GIFTS[i])
  expect(save.takeGift(200)).toBe(GIFTS[0])
})

test('kunlik trassa: kuniga besh marta, ertasi kuni yana besh marta, qayta ochilganda ham esda turadi', () => {
  expect(DAILY_TRIES).toBe(5)
  const save = load({ coins: 70 })
  expect(save.tries(100)).toBe(5)
  for (let left = 4; left >= 0; left--) {
    expect(save.enter(100)).toBe(true)
    expect(again().tries(100)).toBe(left)
  }
  expect(save.enter(100)).toBe(false)
  expect(again().enter(100)).toBe(false)
  expect(save.data.coins).toBe(70)
  expect(save.tries(101)).toBe(5)
  expect(save.enter(101)).toBe(true)
  expect(again().tries(101)).toBe(4)
})

test('kunlik trassa: buzilgan hisob ham urinish qoʻshib yubormaydi', () => {
  expect(load({ daily: { day: 100, runs: -40 } }).tries(100)).toBe(5)
  expect(load({ daily: { day: 100, runs: 900 } }).tries(100)).toBe(0)
  expect(load({ daily: 'yoʻq' }).tries(100)).toBe(5)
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
    // Har qism yo tangaga, yo olmosga sotiladi, yo mavsum mukofoti: faqat bittasi.
    for (const p of parts) expect([partPrice(slot, p.id)! > 0, partGems(slot, p.id) > 0, partSeason(slot, p.id) > 0].filter(Boolean), `${slot}/${p.id}`).toHaveLength(1)
    expect(partPrice(slot, '')).toBe(0)
  }
})

test.each(CAR_KEYS)('%s: toʻrtta spoyler toʻrt xil, zavodniki yechiladi', (key) => {
  const fit = new Fit(metaOf(key), [])
  const sets = ['lab', 'dum', 'qanot', 'baland'].map((id) => spoilerOf(fit, id))
  expect(new Set(sets.map((s) => s.join())).size).toBe(4)
  for (const s of sets) expect(s).toHaveLength(1)
  expect(spoilerOf(fit, 'yoq')).toEqual([])
})

test('menyu urgʻu rangi har qanday boʻyoqda oʻqiladi', () => {
  for (const key of CAR_KEYS) expect(contrast(accentOf(paintColor(key, FACTORY))), key).toBeGreaterThanOrEqual(6.4)
  for (const p of PAINTS) expect(contrast(accentOf(paintColor('cityCoupe', { ...FACTORY, paint: p.id }))), p.id).toBeGreaterThanOrEqual(6.4)
})

test('daraja olmosga oshadi, olmosni olmaydi: ustiga olmos va tanga beradi, xaritani masofadan oldin ochadi, eski yozuvda birinchi daraja', () => {
  const save = load({ v: 2, coins: 0, best: { vodiy: 100 } })
  expect(save.data).toMatchObject({ gems: 0, level: 1 })
  expect(save.levelUp()).toBe(false)
  save.earn(5, levelCost(1) + levelCost(2) + 3)
  const qum = ROUTES.find((r) => r.id === 'qum')!
  expect(save.next()).toMatchObject({ level: 2, map: null, ready: true, gems: levelGems(2), have: levelCost(1) })
  expect(save.levelUp()).toBe(true)
  expect(save.locked(qum)).toBeGreaterThan(0)
  expect(save.next()).toMatchObject({ level: LEVEL_MAPS.qum, map: qum, ready: true })
  expect(save.levelUp()).toBe(true)
  expect(save.locked(qum)).toBe(0)
  expect(save.levelUp()).toBe(false)
  expect(again().data).toMatchObject({ gems: levelCost(1) + levelCost(2) + 3 + levelGems(2) + levelGems(3), grown: 3, level: 3, coins: 5 + levelCoins(2) + levelCoins(3) })
  expect(load({ v: 2, gems: 9999, level: TOP_LEVEL }).next()).toBeNull()
  expect(load({ v: 2, gems: -4, level: 'x' }).data).toMatchObject({ gems: 0, level: 1 })
})

test('tanga yetmasa olmos qoʻshiladi: 1 olmos = 300 tanga, qaytimi tanga boʻlib qoladi, soʻramasdan sarflanmaydi', () => {
  expect(GEM_COINS).toBe(300)
  const { price } = CARS.nexia
  const save = load({ v: 2, coins: price - 700, gems: 5 })
  expect(save.quote({ coins: price, gems: 0 })).toEqual({ ok: true, coins: price - 700, gems: 3, swap: 3, change: 200, lack: { coins: 0, gems: 0 } })
  // Rozilik berilmagan: hech narsa oʻzgarmaydi.
  expect(save.buy('nexia')).toBe(false)
  expect(save.data).toMatchObject({ coins: price - 700, gems: 5 })
  expect(save.buy('nexia', true)).toBe(true)
  expect(again().data).toMatchObject({ coins: 200, gems: 2, car: 'nexia' })

  // Olmos bilan ham yetmaydi.
  const poor = load({ v: 2, coins: price - 700, gems: 2 })
  expect(poor.quote({ coins: price, gems: 0 })).toMatchObject({ ok: false, lack: { coins: 700, gems: 0 } })
  expect(poor.buy('nexia', true)).toBe(false)
  expect(poor.data).toMatchObject({ coins: price - 700, gems: 2 })

  // Tanga yetsa, olmosga tegilmaydi.
  const rich = load({ v: 2, coins: price, gems: 9 })
  expect(rich.quote({ coins: price, gems: 0 })).toMatchObject({ ok: true, coins: price, gems: 0, swap: 0, change: 0 })
  expect(rich.buy('nexia')).toBe(true)
  expect(rich.data).toMatchObject({ coins: 0, gems: 9 })

  // Kuchaytirish va oddiy tuning ham shu yoʻl bilan olinadi.
  const cost = upgradeCost(CARS.cityCoupe, 0)
  const tuned = load({ v: 2, coins: 0, gems: 20 })
  expect(tuned.upgrade('cityCoupe', 0)).toBe(false)
  expect(tuned.upgrade('cityCoupe', 0, true)).toBe(true)
  const swap = Math.ceil(cost / GEM_COINS)
  expect(tuned.data).toMatchObject({ coins: swap * GEM_COINS - cost, gems: 20 - swap })
})

test('tasodifiy toʻplam saqlanadi: boshqa toʻplam kiyilsa ham yoʻqolmaydi va qayta bepul kiyiladi', () => {
  const billur = KITS.find((k) => k.id === 'billur')!
  const mine = { ...FACTORY, paint: 'olov-qizil', stripe: 'poyga', ink: 'oq', neon: 'feruza' }
  const save = load({ v: 2, coins: 500_000, gems: 500 })
  expect(save.fitKit('cityCoupe', mine, true)).toBe(true)
  expect(save.data.mixes).toEqual([{ paint: 'olov-qizil', stripe: 'poyga', ink: 'oq', neon: 'feruza' }])
  expect(save.fitKit('cityCoupe', { ...FACTORY, ...billur.style }, false)).toBe(true)
  expect(save.style('cityCoupe').paint).toBe('xrom')
  // Tayyor toʻplam roʻyxatga qoʻshilmaydi, oʻziniki bitta boʻlib qoladi, qayta ochilganda ham joyida.
  const back = again()
  expect(back.data.mixes).toHaveLength(1)
  expect(back.costOf('cityCoupe', back.data.mixes[0])).toEqual({ coins: 0, gems: 0 })
  expect(back.fitKit('cityCoupe', { ...FACTORY, ...back.data.mixes[0] }, false)).toBe(true)
  expect(back.style('cityCoupe')).toMatchObject({ paint: 'olov-qizil', stripe: 'poyga', neon: 'feruza' })
  expect(back.data.mixes).toHaveLength(1)
})

test('qismma-qism yigʻilgan koʻrinish ham toʻplam ustidan yozilganda saqlanadi; buzuq yozuv oʻqilmaydi', () => {
  const save = load({ v: 2, coins: 500_000, gems: 0 })
  save.fit('cityCoupe', 'paint', 'maysa')
  save.fit('cityCoupe', 'neon', 'feruza')
  save.fitKit('cityCoupe', { ...FACTORY, ...KITS.find((k) => k.id === 'poyga')!.style }, false)
  expect(save.data.mixes).toEqual([{ paint: 'maysa', neon: 'feruza' }])
  // Pul yetmasa hech narsa oʻzgarmaydi.
  const poor = load({ v: 2, coins: 0, gems: 0 })
  expect(poor.fitKit('cityCoupe', { paint: 'maysa' }, true)).toBe(false)
  expect(poor.data.mixes).toEqual([])
  expect(load({ v: 2, mixes: [{ paint: 'yoq-rang' }, 5, null, { paint: 'maysa', bosh: 'x' }] }).data.mixes).toEqual([{ paint: 'maysa' }])
  expect(load({ v: 2, mixes: 'x' }).data.mixes).toEqual([])
})
