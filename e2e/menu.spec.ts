import { expect, test } from '@playwright/test'
import { open, openMenu, saved, tab } from './helpers.ts'

const drive = { name: 'Haydash', exact: true } as const

test('oʻyin garajdan boshlanadi, Haydash yoʻlga chiqaradi, Garaj qaytaradi', async ({ page }) => {
  const problems = await openMenu(page)
  await expect(page.getByRole('heading', { name: 'Shevar Uchqun' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /sizniki|tanga$/ })).toHaveCount(28)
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
  await page.getByRole('radio', { name: /Toychoq Toj/ }).click()
  await page.getByRole('button', { name: /Sotib olish/ }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
  expect(await saved(page)).toMatchObject({ coins: 1000, car: 'sedan', cars: { sedan: [0, 0, 0, 0, 0] } })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Toychoq Toj' })).toBeVisible()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.state.tick > 5)
  expect(await page.evaluate(() => window.__game.car)).toBe('sedan')
})

test('tanga yetmasa mashina sotilmaydi va qancha kerakligi yoziladi', async ({ page }) => {
  await openMenu(page, { coins: 100 })
  await page.getByRole('radio', { name: /Bogatir 16/ }).click()
  await expect(page.getByRole('button', { name: /Sotib olish/ })).toBeDisabled()
  await expect(page.getByText('Yana 399 900 tanga yigʻing')).toBeVisible()
  await page.keyboard.press('Enter')
  expect(await page.evaluate(() => window.__game.inMenu)).toBe(true)
})

test('yaxshilash tangani yechadi va mashinani kuchaytiradi', async ({ page }) => {
  await openMenu(page, { coins: 5000 })
  const power = () => page.evaluate(() => Math.max(...window.__game.sim.vehicle.car.engine.curve.map((p) => p[1])))
  const before = await power()
  await tab(page, 'Kuchaytirish')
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
  await tab(page, 'Xaritalar')
  await expect(page.getByRole('radio', { name: /^Qizil qum/ })).toBeDisabled()
  await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('sr:save') ?? '{}'); localStorage.setItem('sr:save', JSON.stringify({ ...s, best: { vodiy: 2000 } })) })
  await page.reload()
  await tab(page, 'Xaritalar')
  await page.getByRole('radio', { name: /^Qizil qum/ }).click()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.state.tick > 5)
  expect(await page.evaluate(() => window.__game.sim.track.map)).toBe('qum')
})

test('xaritalardan oldingi yozuv: ochilgan yoʻllar ochiqligicha qoladi', async ({ page }) => {
  await openMenu(page, { route: 'tizma', best: { qiyalik: 2600, tizma: 3900 } })
  await tab(page, 'Xaritalar')
  await expect(page.getByRole('radio', { name: /^Qizil qum/ })).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByRole('radio', { name: /^Oq dovon/ })).toBeEnabled()
  await expect(page.getByRole('radio', { name: /^Botqoq/ })).toBeDisabled()
})

test('buzilgan yozuv oʻyinni toʻxtatmaydi', async ({ page }) => {
  const problems = await openMenu(page, '{"coins":-5,"cars":{"tovron":"x"},"car":"tovron","best":null,"route":7')
  await expect(page.getByRole('button', drive)).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Shevar Uchqun' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Shevar Nekbin' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Shevar Uchqun' })).toBeVisible()
})

test('boʻlimlar: strelka bilan ham, sichqoncha bilan ham almashadi', async ({ page }) => {
  await openMenu(page)
  await page.getByRole('tab', { name: 'Mashinalar' }).focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.getByRole('tab', { name: 'Kuchaytirish' })).toBeFocused()
  await expect(page.getByRole('tabpanel', { name: 'Kuchaytirish' })).toBeVisible()
  await expect(page.getByRole('tabpanel')).toHaveCount(1)
  // Xarita kartasi ham shu boʻlimga olib boradi.
  await page.getByRole('button', { name: /Yashil vodiy/ }).click()
  await expect(page.getByRole('tab', { name: 'Xaritalar' })).toHaveAttribute('aria-selected', 'true')
})

test('tuning: avval koʻriladi, keyin olinadi va yoʻlda ham turadi', async ({ page }) => {
  const problems = await openMenu(page, { coins: 2000 })
  await tab(page, 'Tuning')
  const accent = () => page.evaluate(() => getComputedStyle(document.querySelector('.menu')!).getPropertyValue('--accent'))
  const red = await accent()
  await page.getByRole('radio', { name: /Lojuvard/ }).click()
  expect(await accent()).not.toBe(red)
  expect((await saved(page)).coins ?? 2000).toBe(2000)
  // Olinmagan qism boʻlimdan chiqqanda yechiladi.
  await tab(page, 'Mashinalar')
  expect(await accent()).toBe(red)
  await tab(page, 'Tuning')
  await page.getByRole('radio', { name: /Lojuvard/ }).click()
  await page.getByRole('button', { name: /^Oʻrnatish/ }).click()
  await expect(page.getByRole('button', { name: 'Oʻrnatilgan' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Chiroq va tutun', exact: true }).click()
  await page.getByRole('radio', { name: 'Neon', exact: true }).click()
  await page.getByRole('radio', { name: /Feruza/ }).click()
  await page.getByRole('button', { name: /^Oʻrnatish/ }).click()
  expect(await saved(page)).toMatchObject({ coins: 100, styles: { cityCoupe: { on: { paint: 'lojuvard', neon: 'feruza' } } } })
  // Pul tugadi: keyingisi koʻrinadi, lekin olinmaydi.
  await page.getByRole('radio', { name: 'Kuzov', exact: true }).click()
  await page.getByRole('radio', { name: 'Spoyler', exact: true }).click()
  await page.getByRole('radio', { name: /Baland qanot/ }).click()
  await expect(page.getByRole('button', { name: /^Yana/ })).toBeDisabled()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 10)
  await page.reload()
  await tab(page, 'Tuning')
  await expect(page.getByRole('radio', { name: /Lojuvard/ })).toHaveAttribute('aria-checked', 'true')
  expect(problems).toEqual([])
})

test('tuning fizikaga tegmaydi', async ({ page }) => {
  const run = async (save: Record<string, unknown>) => {
    await openMenu(page, save)
    return page.evaluate(() => JSON.stringify(window.__game.sim.vehicle.car))
  }
  const on = { paint: 'tovus', wheels: 'tor', spoiler: 'baland', neon: 'kamalak' }
  const tuned = await run({ styles: { cityCoupe: { on, got: Object.entries(on).map((e) => e.join(':')) } } })
  await page.evaluate(() => localStorage.setItem('sr:save', '{}'))
  await page.reload()
  await page.waitForFunction(() => window.__game?.inMenu)
  expect(await page.evaluate(() => JSON.stringify(window.__game.sim.vehicle.car))).toBe(tuned)
})

test('vazifa va kunlik sovgʻa mukofoti bir marta olinadi', async ({ page }) => {
  await openMenu(page, { coins: 0, stats: { flips: 1 } })
  await expect(page.getByRole('tab', { name: /Vazifalar 2 ta mukofot tayyor/ })).toBeVisible()
  await tab(page, 'Vazifalar')
  await page.getByRole('button', { name: /^Olish/ }).first().click()
  await page.getByRole('button', { name: /^Olish/ }).click()
  await expect(page.getByRole('button', { name: /^Olish/ })).toHaveCount(0)
  expect(await saved(page)).toMatchObject({ coins: 600, done: { flips: 1 } })
  await page.reload()
  await tab(page, 'Vazifalar')
  await expect(page.getByRole('button', { name: /^Olish/ })).toHaveCount(0)
})

test('yurish vazifalar hisobiga yoziladi', async ({ page }) => {
  await openMenu(page)
  await page.getByRole('button', drive).click()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.distance > 60)
  await page.keyboard.up('ArrowRight')
  await page.keyboard.press('Escape')
  const metres = await page.evaluate(() => Math.floor(window.__game.state.distance))
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  const { stats } = await saved(page)
  expect(stats.metres).toBe(metres)
  expect(stats.speed).toBeGreaterThan(20)
})

test('garajda mashina sudrab aylantiriladi', async ({ page }) => {
  await openMenu(page)
  const turn = () => page.evaluate(() => (window.__game as unknown as { view: { turn: number } }).view.turn)
  await page.mouse.move(700, 280)
  await page.mouse.down()
  await page.mouse.move(900, 280, { steps: 5 })
  await page.mouse.up()
  await expect.poll(turn).toBeGreaterThan(0.5)
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0)
  await expect.poll(async () => Math.abs(await turn())).toBeLessThan(0.02)
})
