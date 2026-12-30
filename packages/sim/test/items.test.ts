import { DAILY, DAILY_LENGTH, routeById, ROUTES, RUN_LIMIT, runCoins } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { CHECKPOINT_M, COINS, deckLine, generateTrack, REWARD, UP } from '../src/index.ts'

const tracks = Array.from({ length: 60 }, (_, i) => generateTrack(i + 1, 3000, (i % 3) / 2, ROUTES[i % ROUTES.length].id))

/** Yo'ldagi hamma narsa olinsa, xaritaning ko'paytirgichi bilan. */
const most = (t: ReturnType<typeof generateTrack>, bonus: number) =>
  (t.items.reduce((s, i) => s + (i.kind === 'coin' ? i.value : 0), 0) + t.spans.length * REWARD.bridge + Math.floor((t.length - 1) / CHECKPOINT_M) * REWARD.checkpoint + REWARD.finish) * bonus

test('bitta yurishda 4000 tangadan oshmaydi, qiyinroq xarita esa koʻproq beradi', () => {
  const all = [...ROUTES].sort((a, b) => a.hard - b.hard).map((r) => most(generateTrack(r.seed, r.length, r.hard, r.id), r.bonus))
  for (let i = 1; i < all.length; i++) expect(all[i]).toBeGreaterThan(all[i - 1])
  expect(all[0]).toBeGreaterThan(1500)
  expect(all.at(-1)).toBeLessThan(RUN_LIMIT)
  for (const [map, seed] of DAILY) expect(most(generateTrack(seed, DAILY_LENGTH, routeById(map).hard, map), 2)).toBeLessThan(RUN_LIMIT)
  expect(RUN_LIMIT).toBe(4000)
  expect(runCoins(9000, 1.45)).toBe(RUN_LIMIT)
  expect(runCoins(101, 1.1)).toBe(111)
})

describe('yoʻldagi buyumlar', () => {
  test('bir urugʻ — bir xil buyumlar, x boʻyicha tartibli', () => {
    expect(generateTrack(9, 3000).items).toEqual(generateTrack(9, 3000).items)
    for (const t of tracks) for (let i = 1; i < t.items.length; i++) expect(t.items[i].x).toBeGreaterThanOrEqual(t.items[i - 1].x)
  })

  test('benzin oraligʻi 620 metrdan oshmaydi', () => {
    for (const t of tracks) {
      const cans = [0, ...t.items.filter((i) => i.kind === 'fuel').map((i) => i.x), t.length]
      for (let i = 1; i < cans.length; i++) expect(cans[i] - cans[i - 1]).toBeLessThan(620)
    }
  })

  test('yoʻlda faqat tanga, benzin va olmos bor: quti, tosh yoki doʻnglik yoʻq', () => {
    for (const t of tracks) expect(new Set(t.items.map((i) => i.kind))).toEqual(new Set(['coin', 'fuel', 'gem']))
  })

  test('olmoslar har xaritada bor, oraligʻi 360 metrdan oshmaydi, jarga tushmaydi', () => {
    for (const t of tracks) {
      const gems = t.items.filter((i) => i.kind === 'gem')
      expect(gems.length).toBeGreaterThanOrEqual(11)
      gems.forEach((g, i) => {
        expect(g.x - (gems[i - 1]?.x ?? 0)).toBeLessThan(360)
        expect(t.spans.some((s) => g.x > s.x0 - 3 && g.x < s.x1 + 3)).toBe(false)
      })
    }
  })

  test('kanistr sinadigan koʻprik ustida yoki jarda turmaydi', () => {
    for (const t of tracks)
      for (const c of t.items.filter((i) => i.kind === 'fuel')) expect(t.spans.some((s) => c.x > s.x0 - 3 && c.x < s.x1 + 3)).toBe(false)
  })

  test('tanga, olmos va kanistrlarning hammasi yerda yoki koʻprik ustida turadi: havoda hech narsa yoʻq', () => {
    for (const r of ROUTES) {
      const t = generateTrack(r.seed, r.length, r.hard, r.id)
      for (const c of t.items) {
        const deck = [...t.decks, ...t.spans].find((d) => c.x > d.x0 && c.x < d.x1 && c.y > deckLine(d, c.x))
        const up = c.y - (deck ? deckLine(deck, c.x) : t.heightAt(c.x))
        expect(up).toBeCloseTo(UP[c.kind], 6)
        if (c.kind === 'coin') expect(COINS).toContain(c.value)
      }
    }
  })
})
