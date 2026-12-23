import { CAR_KEYS, CARS, ROUTES } from '@sr/content'
import { expect, test } from 'vitest'
import { drive } from './bot.ts'

const [route] = ROUTES
test.each(CAR_KEYS.slice(15, 18))('%s birinchi yoʻlni bosib oʻtadi, benzini yetadi', (key) => {
  const r = drive(CARS[key], route.seed, route.length, route.hard)
  expect(r.status).toBe('finished')
  expect(r.lowFuel).toBeGreaterThan(0.25)
  expect(r.lowFuel).toBeLessThan(0.85)
})
