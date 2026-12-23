import { ROUTES, SURFACES } from '@sr/content'
import { expect, test } from 'vitest'
import { generateTrack } from '../src/index.ts'

test.each(ROUTES)('$name: oʻz yer turlari bor, koʻtarilish ruxsat etilgan tiklikdan oshmaydi', (r) => {
  for (let seed = 1; seed <= 12; seed++) {
    const t = generateTrack(seed, r.length, r.hard, r.id)
    const seen = new Set([...t.surface].map((i) => SURFACES[i].key as string))
    expect(seen).toEqual(new Set([...r.relief.ground, 'boards', 'bank'])) // taxta — ayri yo'l tramplini, qirg'oq — ko'prik tagidagi jar
    for (let x = 0; x < r.length; x += 0.5) {
      const s = SURFACES[t.surfaceAt(x)]
      expect(t.slopeAt(x)).toBeLessThan(s.maxSlope + 0.03)
    }
  }
})
