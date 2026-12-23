import { ROUTES } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { deckLine, FIXED, generateTrack, LOOSE } from '../src/index.ts'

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

  test('toʻsiq sakrash joyidan keyin va benzin yonida turmaydi', () => {
    for (const t of tracks) {
      const cans = t.items.filter((i) => i.kind === 'fuel')
      const blocks = t.items.filter((i) => FIXED.has(i.kind) || LOOSE.has(i.kind))
      expect(blocks.length).toBeGreaterThan(12)
      for (const b of blocks) {
        expect(b.x).toBeGreaterThan(140)
        for (const c of cans) expect(Math.abs(c.x - b.x)).toBeGreaterThan(12)
        // Oldingi 40 metrda yo'l birdan pastga bukilmaydi.
        for (let d = 5; d < 40; d += 1.5) expect(t.slopeAt(b.x - d) - t.slopeAt(b.x - d + 4.5)).toBeLessThan(0.16)
      }
    }
  })

  test('tangalar yer ustida va kuzov yetadigan balandlikda', () => {
    for (const r of ROUTES) {
      const t = generateTrack(r.seed, r.length, r.hard, r.id)
      for (const c of t.items.filter((i) => i.kind === 'coin')) {
        const deck = t.decks.find((d) => c.x > d.x0 && c.x < d.x1 && c.y > deckLine(d, c.x))
        const up = c.y - (deck ? deckLine(deck, c.x) : t.heightAt(c.x))
        expect(up).toBeGreaterThan(0.5)
        expect(up).toBeLessThan(3.5)
        expect([5, 25, 100]).toContain(c.value)
      }
    }
  })
})
