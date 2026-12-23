import { expect, test } from '@playwright/test'
import { open, openMenu, saved } from './helpers.ts'

const drive = { name: 'Haydash', exact: true } as const

test('oʻyin garajdan boshlanadi, Haydash yoʻlga chiqaradi, Garaj qaytaradi', async ({ page }) => {
  const problems = await openMenu(page)
  await expect(page.getByRole('heading', { name: 'Velkor City Coupe' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /Velkor|Aurex|Tovron|Aerenza|Rosso Vento|Nurion/ })).toHaveCount(21)
  expect(await page.evaluate(() => window.__game.state.tick)).toBe(0)
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 10)
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
  expect(problems).toEqual([])
})

test('mashina sotib olinadi va qayta yuklangandan keyin ham qoladi', async ({ page }) => {
  await openMenu(page, { coins: 9000 })
  await page.getByRole('radio', { name: /Velkor Sedan/ }).click()
  await page.getByRole('button', { name: /Sotib olish/ }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
  expect(await saved(page)).toMatchObject({ coins: 1000, car: 'sedan', cars: { sedan: [0, 0, 0, 0, 0] } })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Velkor Sedan' })).toBeVisible()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.state.tick > 5)
  expect(await page.evaluate(() => window.__game.car)).toBe('sedan')
})

test('tanga yetmasa mashina sotilmaydi va qancha kerakligi yoziladi', async ({ page }) => {
  await openMenu(page, { coins: 100 })
  await page.getByRole('radio', { name: /Tovron X16/ }).click()
  await expect(page.getByRole('button', { name: /Sotib olish/ })).toBeDisabled()
  await expect(page.getByText('Yana 399 900 tanga yigʻing')).toBeVisible()
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => window.__game.inMenu)).toBe(true)
})

test('yaxshilash tangani yechadi va mashinani kuchaytiradi', async ({ page }) => {
  await openMenu(page, { coins: 5000 })
  const power = () => page.evaluate(() => Math.max(...window.__game.sim.vehicle.car.engine.curve.map((p) => p[1])))
  const before = await power()
  await page.getByRole('button', { name: /Dvigatel/ }).click()
  await expect(page.getByRole('button', { name: /Dvigatel.*1 \/ 10/ })).toBeVisible()
  expect(await power()).toBeGreaterThan(before)
  const data = await saved(page)
  expect(data.cars.cityCoupe).toEqual([1, 0, 0, 0, 0])
  expect(data.coins).toBeLessThan(5000)
})

test('yigʻilgan tanga pauza orqali garajga qaytganda ham hamyonga oʻtadi', async ({ page }) => {
  await openMenu(page, { coins: 10 })
  await page.getByRole('button', drive).click()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.coins >= 20)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Escape')
  const coins = await page.evaluate(() => window.__game.state.coins)
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  expect((await saved(page)).coins).toBe(10 + coins)
})

test('yopiq yoʻl bosilmaydi, masofa yetgach ochiladi', async ({ page }) => {
  await openMenu(page, { best: { vodiy: 1999 } })
  await expect(page.getByRole('radio', { name: /Qizil qum/ })).toBeDisabled()
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sr:save') ?? '{}'); localStorage.setItem('sr:save', JSON.stringify({ ...s, best: { vodiy: 2000 } })) })
  await page.reload()
  await page.getByRole('radio', { name: /Qizil qum/ }).click()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.state.tick > 5)
  expect(await page.evaluate(() => window.__game.sim.track.map)).toBe('qum')
})

test('xaritalardan oldingi yozuv: ochilgan yoʻllar ochiqligicha qoladi', async ({ page }) => {
  await openMenu(page, { route: 'tizma', best: { qiyalik: 2600, tizma: 3900 } })
  await expect(page.getByRole('radio', { name: /Qizil qum/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: /Oq dovon/ })).toBeEnabled()
  await expect(page.getByRole('radio', { name: /Botqoq/ })).toBeDisabled()
})

test('buzilgan yozuv oʻyinni toʻxtatmaydi', async ({ page }) => {
  const problems = await openMenu(page, '{"coins":-5,"cars":{"tovron":"x"},"car":"tovron","best":null,"route":7')
  await expect(page.getByRole('button', drive)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Velkor City Coupe' })).toBeVisible()
  expect(problems).toEqual([])
})

test('benzin tugasa natija oynasi sababini aytadi', async ({ page }) => {
  await open(page)
  await page.evaluate(() => { window.__game.sim.vehicle.fuel = 0 })
  await expect(page.getByRole('heading', { name: 'Benzin tugadi' })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByText('Yangi rekord')).toBeHidden()
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
})

test('chap va oʻng strelka garajda mashinani almashtiradi', async ({ page }) => {
  await openMenu(page)
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('heading', { name: 'Velkor Sedan' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Velkor City Coupe' })).toBeVisible()
})
