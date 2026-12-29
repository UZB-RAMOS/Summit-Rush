import { expect, test } from '@playwright/test'
import { more, open, openMenu } from './helpers.ts'

const debug = (page: import('@playwright/test').Page) => page.evaluate(() => { const { state, engines, engine, loops, master } = window.__game.sound.debug; return { state, engines, engine, loops, master: master?.gain.value } })

test('ovoz birinchi bosishdan keyin ochiladi, dvigatel gazga qarab balandlaydi, pauzada jim', async ({ page }) => {
  const problems = await openMenu(page)
  expect((await debug(page)).state).toBe('yopiq')
  await page.getByRole('button', { name: 'Haydash', exact: true }).click()
  await page.waitForFunction(() => window.__game.state.tick > 5 && window.__game.sound.debug.engines === 8)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.sound.debug.engine > 0.25)
  await page.waitForFunction(() => (window.__game.sound.debug.loops.smooth ?? 0) > 0.05) // asfaltda shina ovozi
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Escape')
  await page.waitForFunction(() => { const d = window.__game.sound.debug; return d.engine < 0.01 && Object.values(d.loops).every((v) => v < 0.01) })
  expect(problems).toEqual([])
})

test('ovoz oʻchirilsa eslab qolinadi, M tugmasi qayta yoqadi', async ({ page }) => {
  await openMenu(page)
  const button = page.locator('.more .sound')
  await more(page, 'Ovoz')
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await page.waitForFunction(() => window.__game.sound.debug.master!.gain.value < 0.01)
  await page.reload()
  await expect(button).toHaveAttribute('aria-pressed', 'false')
  await page.waitForFunction(() => window.__game) // sekin kompyuterda tugma o'yindan oldin chiqadi
  await page.keyboard.press('m')
  await expect(button).toHaveAttribute('aria-pressed', 'true')
  await page.waitForFunction(() => window.__game.sound.debug.master!.gain.value > 0.9)
})

test('ovozlar alohida oqimda yasaladi, oqim yoʻq brauzerda ham ovoz bor', async ({ page }) => {
  await openMenu(page)
  await page.waitForFunction(() => window.__game.sound.debug.threaded)
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'Worker') })
  await page.reload()
  await page.getByRole('button', { name: 'Haydash', exact: true }).click()
  await page.waitForFunction(() => window.__game.sound.debug.engines === 8 && Object.keys(window.__game.sound.debug.loops).length === 17)
  expect(await page.evaluate(() => window.__game.sound.debug.threaded)).toBe(false)
})

test('AudioContext yoʻq brauzerda oʻyin ovozsiz ishlayveradi', async ({ page }) => {
  await page.addInitScript(() => { Reflect.deleteProperty(window, 'AudioContext') })
  const problems = await open(page)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.distance > 3)
  expect(problems).toEqual([])
})
