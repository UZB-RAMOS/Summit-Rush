import { expect, test } from '@playwright/test'
import { game, open } from './helpers.ts'

test('klaviatura: gaz yurgizadi, R boshidan boshlaydi, Esc pauza qiladi', async ({ page }) => {
  const problems = await open(page)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.speed > 8)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Pauza' })).toBeVisible()
  const a = await game(page)
  await page.waitForTimeout(400)
  expect((await game(page)).tick).toBe(a.tick)
  await page.getByRole('button', { name: 'Davom etish' }).click()
  await page.waitForFunction((t) => window.__game.state.tick > t, a.tick)
  await page.keyboard.press('KeyR')
  await page.waitForTimeout(200)
  expect((await game(page)).distance).toBeLessThan(1)
  expect(problems).toEqual([])
})

test('oyna fokusi yoʻqolsa gaz bosilib qolmaydi, oʻyin pauzaga oʻtadi', async ({ page }) => {
  await open(page)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.input.gas)
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await page.waitForTimeout(150)
  const s = await game(page)
  expect(s.gas).toBe(false)
  expect(s.paused).toBe(true)
})

test('uzoq qotishdan keyin mashina sakrab ketmaydi', async ({ page }) => {
  await open(page)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.speed > 5)
  const jump = await page.evaluate(() => {
    const before = window.__game.state.tick
    const end = performance.now() + 1500
    while (performance.now() < end); // asosiy oqim band
    return new Promise<number>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(window.__game.state.tick - before))))
  })
  expect(jump).toBeLessThan(30)
})

test('tomda qolsa natija oynasi chiqadi, qayta start ishlaydi', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: 'Sozlash' }).click()
  await page.locator('[data-k="power"]').evaluate((el) => {
    ;(el as HTMLInputElement).value = '1.5'
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  // Mashina tomiga ag'dariladi: haydab ag'darish kompyuter tezligiga bog'liq bo'lib qolardi.
  await page.evaluate(() => {
    const { sim } = window.__game
    const o = { ...sim.vehicle.chassis.translation() }
    sim.world.bodies.forEach((b) => {
      const p = b.translation()
      b.setTranslation({ x: 2 * o.x - p.x, y: 2 * o.y - p.y + 1.6 }, true)
      b.setRotation(Math.PI, true)
    })
  })
  await expect(page.getByRole('heading', { name: 'Agʻdarildingiz' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText('rekordga yozilmadi')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Qayta start' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
  expect((await game(page)).status).toBe('running')
})

test('kirish sahnasi: yurish vaqti boshlanmaydi, gaz bosilsa oʻtib ketadi', async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => window.__game?.intro > 0.05)
  expect((await game(page)).tick).toBe(0)
  await expect(page.getByText('Oʻtkazish uchun gazni bosing')).toBeVisible()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.intro === 1, null, { timeout: 3000 })
  await page.waitForFunction(() => window.__game.state.speed > 2)
  await expect(page.getByText('Oʻtkazish uchun gazni bosing')).toBeHidden()
})

test('harakatni kamaytirish yoqilgan boʻlsa kirish sahnasi yoʻq', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  await page.waitForFunction(() => window.__game?.state.tick > 5)
  expect(await page.evaluate(() => window.__game.intro)).toBe(1)
})

test('boshqa trassaga oʻtish va notoʻgʻri manzil', async ({ page }) => {
  const problems = await open(page, '?seed=abc&q=xyz')
  await page.keyboard.press('Escape')
  expect(problems).toEqual([])
})

test('WebGL2 boʻlmasa tushunarli xabar chiqadi', async ({ page }) => {
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
      return type.startsWith('webgl') ? null : (original as Function).call(this, type, ...rest)
    } as typeof original
  })
  await page.goto('/')
  await expect(page.getByText('WebGL2')).toBeVisible()
})
