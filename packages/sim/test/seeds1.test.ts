import { CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { drive } from './bot.ts'

test.each([1, 2, 3, 4, 5])('boshlangʻich mashina %s-trassadan oʻtadi', (seed) => {
  expect(drive(CARS.cityCoupe, seed, 3000)).toMatchObject({ status: 'finished' })
})
