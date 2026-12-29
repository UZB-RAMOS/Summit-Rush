import { expect, test } from 'vitest'
import { qr, repair } from '../src/account/qr.ts'

test('QR: tuzatish baytlari standartdagi namunaga mos', () => {
  // "HELLO WORLD", 1-M: ISO 18004 misolidagi ma'lumot va tuzatish baytlari.
  expect(repair([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236, 17, 236, 17], 10)).toEqual([196, 35, 39, 119, 235, 215, 231, 226, 93, 23])
})

test('QR: kvadrat, uch burchagida belgi, oʻlchami matnga qarab oʻsadi', () => {
  const [small, big] = [qr('A'), qr('https://summit-rush.onrender.com/game/#kirish=K7MPQ4')]
  for (const m of [small, big]) {
    expect((m.length - 17) % 4).toBe(0)
    expect(m.every((row) => row.length === m.length)).toBe(true)
    const n = m.length
    for (const [y, x] of [[0, 0], [0, n - 7], [n - 7, 0]])
      expect([0, 1, 2, 3, 4, 5, 6].map((i) => [0, 1, 2, 3, 4, 5, 6].map((j) => (m[y + i][x + j] ? '#' : '.')).join(''))).toEqual(['#######', '#.....#', '#.###.#', '#.###.#', '#.###.#', '#.....#', '#######'])
    for (let i = 8; i < n - 8; i++) expect([m[6][i], m[i][6]]).toEqual([i % 2 === 0, i % 2 === 0])
  }
  expect(big.length).toBeGreaterThan(small.length)
})
