import { expect, test } from '@playwright/test'
import { open, openMenu, saved, tab } from './helpers.ts'

const drive = { name: 'Haydash', exact: true } as const

test('oʻyin garajdan boshlanadi, Haydash yoʻlga chiqaradi, Garaj qaytaradi', async ({ page }) => {
  const problems = await openMenu(page)
  await expect(page.getByRole('heading', { name: 'Dashling' })).toBeVisible()
  await expect(page.getByRole('radio', { name: /sizniki|tanga$/ })).toHaveCount(30)
  expect(await page.evaluate(() => window.__game.state.tick)).toBe(0)
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 10)
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
  expect(problems).toEqual([])
})

test('mashina sotib olinadi va qayta yuklangandan keyin ham qoladi', async ({ page }) => {
  await openMenu(page, { coins: 20_000 })
  await page.getByRole('radio', { name: /Waybright/ }).click()
  await page.getByRole('button', { name: /Sotib olish/ }).click()
  await expect(page.getByRole('button', drive)).toBeVisible()
  expect(await saved(page)).toMatchObject({ coins: 600, car: 'sedan', cars: { sedan: [0, 0, 0, 0, 0] } })
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Waybright' })).toBeVisible()
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.state.tick > 5)
  expect(await page.evaluate(() => window.__game.car)).toBe('sedan')
})

test('tanga yetmasa mashina sotilmaydi va qancha kerakligi yoziladi', async ({ page }) => {
  await openMenu(page, { coins: 100 })
  await page.getByRole('radio', { name: /Crownstorm/ }).click()
  await expect(page.getByRole('button', { name: /Sotib olish/ })).toBeDisabled()
  await expect(page.locator('.short')).toHaveText('Yana 1 239 900 kerak')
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
  await expect(page.getByRole('heading', { name: 'Dashling' })).toBeVisible()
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
  await expect(page.getByRole('heading', { name: 'Daymark' })).toBeVisible()
  await page.keyboard.press('ArrowLeft')
  await expect(page.getByRole('heading', { name: 'Dashling' })).toBeVisible()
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
  await expect(page.getByRole('tab', { name: /^Vazifalar 2 ?, tayyor mukofotlar/ })).toBeVisible()
  await tab(page, 'Vazifalar')
  await page.getByRole('button', { name: /^Olish/ }).first().click()
  await page.getByRole('button', { name: /^Olish/ }).click()
  await expect(page.getByRole('button', { name: /^Olish/ })).toHaveCount(0)
  expect(await saved(page)).toMatchObject({ coins: 250, done: { flips: 1 } })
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

test('olmos yigʻiladi, daraja oshadi: olmos va tanga beradi, yangi xaritani ochadi', async ({ page }) => {
  await openMenu(page, { coins: 0, gems: 9, level: 2 })
  await tab(page, 'Xaritalar')
  await expect(page.getByRole('radio', { name: /^Qizil qum/ })).toBeDisabled()
  await tab(page, 'Vazifalar')
  await expect(page.locator('.tasks .raise')).toHaveCount(0)
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0)
  // Yurishda 6 olmos: 9 + 6 = 15, uchinchi darajaga yetadi.
  await page.evaluate(() => { window.__game.sim.state.gems += 6 })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Garaj' }).click()
  await page.waitForFunction(() => window.__game.inMenu)
  expect(await saved(page)).toMatchObject({ gems: 15, level: 2 })
  await tab(page, 'Vazifalar')
  await page.locator('.tasks .raise').click()
  expect(await saved(page)).toMatchObject({ coins: 800, gems: 20, level: 3 })
  await expect(page.locator('.rank b')).toHaveText('3')
  await tab(page, 'Xaritalar')
  await expect(page.getByRole('radio', { name: /^Qizil qum/ })).toBeEnabled()
})

test('tanga yetmasa olmos qoʻshib olinadi: avval soʻraladi, yopilsa hech narsa ketmaydi', async ({ page }) => {
  // Daymark 3 700: 700 tanga yetmaydi, bu 3 olmos, 200 tanga qaytadi.
  await openMenu(page, { v: 2, coins: 3000, gems: 5, best: { vodiy: 100 } })
  await page.locator('[data-car="nexia"]').click()
  await expect(page.locator('.short .sum')).toHaveText(/3.000\+3/)
  const buy = page.locator('.drive')
  const ask = page.getByRole('dialog', { name: 'Olmos qoʻshamizmi?' })
  await buy.click()
  await expect(ask.locator('.pay dd')).toHaveText(/3.000\+3/)
  await page.keyboard.press('Escape')
  await expect(ask).toBeHidden()
  expect(await saved(page)).toMatchObject({ coins: 3000, gems: 5 })

  // Ketma-ket ikki marta tez bosish xaridni tasdiqlab yubormaydi.
  await buy.click()
  await ask.locator('.main').dispatchEvent('click')
  await expect(ask).toBeVisible()
  await page.waitForTimeout(400)
  await ask.getByRole('button', { name: 'Sotib olish' }).click()
  await expect(ask).toBeHidden()
  expect(await saved(page)).toMatchObject({ coins: 200, gems: 2, car: 'nexia' })
  await expect(page.locator('.purse')).toHaveText(/200.*2/)

  // Olmos ham yetmasa, tugma yopiq va nima kerakligi yozilgan.
  await page.locator('[data-car="gentra"]').click()
  await expect(buy).toBeDisabled()
  await expect(page.locator('.short')).toHaveText(/Yana .*kerak/)
  // Kuchaytirish: 200 tanga va 2 olmos bilan bitta daraja.
  await page.locator('[data-car="nexia"]').click()
  await tab(page, 'Kuchaytirish')
  await page.locator('[data-part="0"]').click()
  await page.waitForTimeout(400)
  await ask.getByRole('button', { name: 'Sotib olish' }).click()
  const after = await saved(page) as { coins: number; gems: number; cars: Record<string, number[]> }
  expect(after.cars.nexia[0]).toBe(1)
  expect(after.gems).toBeLessThan(2)
})

test('noyob toʻplam faqat olmosga: tanga oʻrnini bosmaydi, olinganda bir yoʻla oʻrnatiladi', async ({ page }) => {
  await openMenu(page, { v: 2, coins: 500_000, gems: 80, best: { vodiy: 100 } })
  await tab(page, 'Tuning')
  await page.locator('[data-group="kits"]').click()
  await expect(page.locator('.choices .rare')).toHaveCount(3)
  const fit = page.locator('.fit')
  await page.locator('[data-kit="billur"]').click()
  await expect(fit).toBeDisabled()
  await expect(fit).toHaveText(/Yana 25/)
  await page.locator('[data-kit="shoh"]').click()
  await expect(fit).toHaveText(/Oʻrnatish80/)
  await fit.click()
  const after = await saved(page) as { coins: number; gems: number; styles: Record<string, { on: Record<string, string> }> }
  expect(after).toMatchObject({ coins: 500_000, gems: 0 })
  expect(after.styles.cityCoupe.on).toMatchObject({ paint: 'tilla', stripe: 'suzani', neon: 'tilla', plate: 'shoh', hood: 'karbon' })
  await expect(fit).toHaveText(/Oʻrnatilgan/)
  // Tasodifiy to'plam olingach ro'yxatda qoladi, boshqasi kiyilsa ham unga qaytsa bo'ladi.
  await page.locator('[data-kit="dice"]').click()
  await fit.click()
  await expect(page.locator('[data-kit="mix:0"]')).toHaveAttribute('aria-checked', 'true')
  const mine = (await saved(page) as { styles: Record<string, { on: Record<string, string> }> }).styles.cityCoupe.on
  await page.locator('[data-kit="shoh"]').click()
  await fit.click()
  await page.locator('[data-kit="mix:0"]').click()
  await fit.click()
  expect((await saved(page) as typeof after).styles.cityCoupe.on).toEqual(mine)
  await expect(page.locator('[data-kit^="mix:"]')).toHaveCount(1)
  // Tasodifiy tanlovda olmosli qism chiqmaydi.
  for (let i = 0; i < 12; i++) { await page.locator('[data-kit="dice"]').click(); await expect(fit.locator('.gem')).toHaveCount(0) }
})

test('boshqa sahifa ichida ochilsa, login soʻralmaydi: server yoʻq, garaj darrov chiqadi', async ({ browser }) => {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  const page = await context.newPage()
  const sent: string[] = []
  page.on('request', (r) => { if (new URL(r.url()).pathname === '/api') sent.push(r.url()) })
  await page.route('**/tashqi', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><iframe src="/?intro=0" style="width:1200px;height:680px;border:0"></iframe>' }))
  await page.goto('/tashqi')
  const inside = page.frameLocator('iframe')
  await expect(inside.locator('.menu .drive')).toBeVisible({ timeout: 20_000 })
  await expect(inside.locator('#gate')).toHaveCount(0)
  await inside.locator('.burger').click()
  await inside.getByRole('button', { name: 'Akkaunt' }).click()
  await expect(inside.locator('.sheet.account p').first()).toContainText('bu yerda ishlamaydi')
  await expect(inside.locator('[data-acc=new], [data-acc=in]')).toHaveCount(0)
  expect(sent).toEqual([])
  await context.close()
})

test('sinov yoʻli: yangi oʻyinchiga ham ochiq, tezlikni oʻlchaydi, tanga va rekord bermaydi', async ({ page }) => {
  await page.goto('/?intro=0')
  await page.locator('#tab-routes').click()
  const road = page.locator('.routes .proving')
  await expect(road).toBeVisible()
  await road.click()
  await page.getByRole('button', { name: 'Haydash' }).click()
  await expect(page.locator('.trial')).toBeVisible({ timeout: 20_000 })
  await page.keyboard.down('w')
  await expect(page.locator('.trial')).toContainText(/[1-9]\d* km\/soat/, { timeout: 20_000 })
  await page.keyboard.up('w')
  const data = await page.evaluate(() => (window as unknown as { __game: { save: { data: { best: Record<string, number>; coins: number } } } }).__game.save.data)
  expect(data.best).toEqual({})
  // Sahifa yangilansa ham tanlov saqlanadi.
  await page.goto('/?intro=0')
  await expect(page.locator('.ticket')).toContainText('Sinov yoʻli')
})
