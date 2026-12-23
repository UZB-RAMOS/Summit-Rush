import { ROUTES } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { deckLine, generateTrack } from '../src/index.ts'

const tracks = Array.from({ length: 60 }, (_, i) => generateTrack(i + 1, 3000, (i % 3) / 2, ROUTES[i % ROUTES.length].id))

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

  test('yoʻlda faqat tanga va benzin bor: quti, tosh yoki doʻnglik yoʻq', () => {
    for (const t of tracks) expect(new Set(t.items.map((i) => i.kind))).toEqual(new Set(['coin', 'fuel']))
  })

  test('kanistr sinadigan koʻprik ustida yoki jarda turmaydi', () => {
    for (const t of tracks)
      for (const c of t.items.filter((i) => i.kind === 'fuel')) expect(t.spans.some((s) => c.x > s.x0 - 3 && c.x < s.x1 + 3)).toBe(false)
  })

  test('tangalar yer ustida va kuzov yetadigan balandlikda', () => {
    for (const r of ROUTES) {
      const t = generateTrack(r.seed, r.length, r.hard, r.id)
      for (const c of t.items.filter((i) => i.kind === 'coin')) {
        const deck = [...t.decks, ...t.spans].find((d) => c.x > d.x0 && c.x < d.x1 && c.y > deckLine(d, c.x))
        const up = c.y - (deck ? deckLine(deck, c.x) : t.heightAt(c.x))
        expect(up).toBeGreaterThan(0.5)
        expect(up).toBeLessThan(3.5)
        expect([5, 25, 100]).toContain(c.value)
      }
    }
  })
})
