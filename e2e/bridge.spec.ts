import { expect, test } from '@playwright/test'
import { surfaceId } from '../packages/content/src/surfaces.ts'
import { openMenu } from './helpers.ts'

test('koʻprik ustida toʻxtasa sinadi, mashina jardan oʻzi chiqadi: ovoz, chang va takror ham ishlayveradi', async ({ page }) => {
  test.setTimeout(90_000)
  const problems = await openMenu(page)
  await page.getByRole('button', { name: 'Haydash', exact: true }).click()
  await page.waitForFunction(() => window.__game.sound.debug.engines === 8 && window.__game.state.tick > 5)
  // Birinchi koʻprikkacha dastur haydaydi, ustida tormoz bosiladi.
  await page.evaluate(() => { window.__game.auto = true })
  await page.waitForFunction(() => { const { sim, state } = window.__game; return state.chassis.x > sim.bridges.find((b) => !b.high)!.line.x0 + 6 }, null, { timeout: 40_000 })
  await page.evaluate(() => { window.__game.auto = false })
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(() => window.__game.state.speed < 1.5) // bosib turilsa, orqaga yurib chiqib ketadi
  await page.keyboard.up('ArrowLeft')
  await page.waitForFunction(() => window.__game.sim.bridges.find((b) => !b.high)!.broke > 0, null, { timeout: 10_000 })
  await page.waitForFunction((bank) => { const { front, rear } = window.__game.state; return [front, rear].some((w) => w.contact && w.surface === bank) }, surfaceId('bank'))
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => { const { sim, state } = window.__game; return state.chassis.x > sim.bridges.find((b) => !b.high)!.line.x1 + 3 && state.status === 'running' }, null, { timeout: 15_000 })
  await page.keyboard.up('ArrowRight')
  expect(problems).toEqual([])
})
