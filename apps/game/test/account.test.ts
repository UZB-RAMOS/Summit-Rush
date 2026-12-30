import { createHash, pbkdf2Sync } from 'node:crypto'
import { CARS, GIFTS, isRare, KITS, levelCoins, levelCost, levelGems, partGems, partPrice, upgradeCost, type Slot } from '@sr/content'
import { expect, test } from 'vitest'
import { proofOf, sha256, slowJs } from '../src/hash.ts'
import { merge } from '../src/merge.ts'
import { read, worth, type Data } from '../src/save.ts'

test('SHA-256 va PBKDF2 Node hisoblagani bilan bir xil', async () => {
  for (const s of ['', 'abc', 'a'.repeat(55), 'a'.repeat(56), 'a'.repeat(64), 'Oʻzbekiston '.repeat(40)]) expect(sha256(s)).toBe(createHash('sha256').update(s).digest('hex'))
  for (const [p, s] of [['parol', 'tuz'], ['x'.repeat(100), 'uzun'], ['тест', 'я']]) expect(slowJs(p, s, 50)).toBe(pbkdf2Sync(p, s, 50, 32, 'sha256').toString('hex'))
  expect(await proofOf('Ali', 'abc123', 300)).toBe(slowJs('abc123', 'tepalik:ali', 300))
})

const data = (d: Partial<Data>): Data => read(d as Record<string, unknown>)
test('ikki qurilmadagi yutuq birlashadi: tanga ham, mashina ham yoʻqolmaydi', () => {
  const base = data({ coins: 50_000, best: { vodiy: 500 }, stats: { metres: 1000, air: 1 } })
  const mine = data({ coins: 50_000 - CARS.nexia.price + 700, cars: { nexia: [0, 0, 0, 0, 0] }, best: { vodiy: 900 }, stats: { metres: 3000, air: 2 } })
  const theirs = data({ coins: 50_000 - CARS.gentra.price + 300, cars: { gentra: [0, 0, 0, 0, 0] }, best: { vodiy: 700, qum: 100 }, stats: { metres: 1500, air: 1.5 } })
  const both = merge(base, mine, theirs)
  expect(both.coins).toBe(50_000 - CARS.nexia.price - CARS.gentra.price + 1000)
  expect(Object.keys(both.cars).sort()).toEqual(['cityCoupe', 'gentra', 'nexia'])
  expect(both.best).toEqual({ vodiy: 900, qum: 100 })
  expect(both.stats).toMatchObject({ metres: 3500, air: 2 })
})

test('ikkala qurilmada olingan bir xil narsa bir marta toʻlanadi, mukofot bir marta beriladi', () => {
  const base = data({ coins: 50_000, stats: { flips: 1 }, gift: { day: 4, step: 1 } })
  const cost = upgradeCost(CARS.nexia, 0)
  const one = data({ coins: 50_000 - CARS.nexia.price - cost + 100 + GIFTS[1], cars: { nexia: [1, 0, 0, 0, 0] }, stats: { flips: 1 }, done: { flips: 1 }, gift: { day: 5, step: 2 } })
  expect(merge(base, one, one).coins).toBe(one.coins)
  expect(merge(base, one, one).gift).toEqual({ day: 5, step: 2 })
  // Umumiy oʻtmishi nomaʼlum: qoʻshib yuborilmaydi, kattasi olinadi.
  expect(merge(null, data({ coins: 10 }), data({ coins: 900 })).coins).toBe(900)
  expect(merge(base, base, one)).toEqual(one)
})

test('kunlik trassa urinishlari ikki qurilmada qoʻshiladi: telefon va kompyuterda birga ham beshtadan oshmaydi', () => {
  const at = (day: number, runs: number) => data({ daily: { day, runs } })
  expect(merge(at(7, 1), at(7, 3), at(7, 2)).daily).toEqual({ day: 7, runs: 4 })
  expect(merge(at(7, 0), at(7, 4), at(7, 4)).daily).toEqual({ day: 7, runs: 5 })
  // Kechagi hisob bugungisiga qoʻshilmaydi.
  expect(merge(at(6, 5), at(6, 5), at(7, 1)).daily).toEqual({ day: 7, runs: 1 })
  expect(merge(at(6, 5), at(7, 2), at(7, 1)).daily).toEqual({ day: 7, runs: 3 })
  expect(merge(null, at(7, 2), at(7, 3)).daily).toEqual({ day: 7, runs: 3 })
})

test('eng zoʻr akkaunt: mashina olgani tangasi koʻpidan pastga tushmaydi', () => {
  const rich = data({ coins: 5000 })
  const garage = data({ coins: 0, cars: { gentra: [2, 0, 0, 0, 0] } })
  expect(worth(garage)).toBeGreaterThan(worth(rich))
})

test('akkaunt boyligi olmosni daraja yoki noyob qismga sarflaganda kamaymaydi', () => {
  const saved = data({ v: 2, gems: 100 } as Partial<Data>)
  const raised = data({ v: 2, gems: 100 + levelGems(2), grown: 100 - levelCost(1), level: 2, coins: levelCoins(2) } as Partial<Data>)
  const dressed = data({ v: 2, gems: 100 - partGems('paint', 'xrom'), styles: { cityCoupe: { on: {}, got: ['paint:xrom'] } } } as unknown as Partial<Data>)
  expect(worth(raised)).toBeGreaterThanOrEqual(worth(saved))
  expect(worth(dressed)).toBe(worth(saved))
})

test('ikki qurilmada bir xil noyob narsa olingan: olmosi qaytadi, sovgʻa qismlar uchun tanga chiqmaydi', () => {
  const base = data({ v: 2, coins: 500, gems: 300 } as Partial<Data>)
  const own = (got: string[], gems: number, coins = 500) => data({ v: 2, coins, gems, styles: { cityCoupe: { on: {}, got } } } as unknown as Partial<Data>)
  const kit = Object.entries(KITS.find(isRare)!.style) as [Slot, string][]
  const cost = kit.reduce((n, [s, p]) => n + partGems(s, p), 0)
  const got = kit.map((p) => p.join(':'))
  expect(merge(base, own(got, 300 - cost), own(got, 300 - cost))).toMatchObject({ coins: 500, gems: 300 - cost })
  // Oddiy qism tangaga olingan boʻlsa, tangasi avvalgidek qaytadi.
  const price = partPrice('paint', 'anor')!
  const one = data({ v: 2, coins: 5000 } as Partial<Data>)
  expect(merge(one, own(['paint:anor'], 0, 5000 - price), own(['paint:anor'], 0, 5000 - price)).coins).toBe(5000 - price)
})

test('ikki qurilmada olmos va daraja: daraja mukofoti (tanga ham, olmos ham) bir marta beriladi', () => {
  const base = data({ v: 2, coins: 100, gems: 12, grown: 12, level: 1 } as Partial<Data>)
  const up = (gems: number, coins = 0) => data({ v: 2, coins: 100 + levelCoins(2) + coins, gems: 12 + levelGems(2) + gems, grown: 12 - levelCost(1) + gems, level: 2 } as Partial<Data>)
  expect(merge(base, up(4, 30), up(7, 50))).toMatchObject({ level: 2, gems: 12 + levelGems(2) + 11, grown: 12 - levelCost(1) + 11, coins: 100 + levelCoins(2) + 80 })
  // Biri darajani oshirgan, ikkinchisi faqat olmos yigʻgan.
  expect(merge(base, up(0), data({ v: 2, coins: 100, gems: 20, grown: 20, level: 1 } as Partial<Data>))).toMatchObject({ level: 2, gems: 20 + levelGems(2), grown: 20 - levelCost(1), coins: 100 + levelCoins(2) })
})
