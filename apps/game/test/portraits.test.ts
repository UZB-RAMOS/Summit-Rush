import { existsSync } from 'node:fs'
import { CAR_KEYS, ROUTES } from '@sr/content'
import { expect, test } from 'vitest'
import { stamp } from '../../../tools/portraits.ts'
import index from '../src/assets/cars/index.json'

test.each(CAR_KEYS)('%s: garajdagi kichik rasm hozirgi kuzovga mos', (key) => {
  expect(existsSync(new URL(`../src/assets/cars/${key}.webp`, import.meta.url))).toBe(true)
  // Kuzov o'zgargan bo'lsa: npm run portraits
  expect(index[key].stamp).toBe(stamp(key))
})

test.each(ROUTES)('$name: menyuda rasmi bor', ({ id }) => {
  expect(existsSync(new URL(`../src/assets/maps/${id}.webp`, import.meta.url))).toBe(true)
})
