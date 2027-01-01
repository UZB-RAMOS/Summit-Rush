import { ROUTES } from '@sr/content'
import { expect, test } from 'vitest'
import { starter } from './bot.ts'

test.each(ROUTES.slice(3, 5))('$name: boshlangʻich mashina oxirigacha boradi', (route) => {
  const r = starter(route)
  expect(r.status).toBe('finished')
})
