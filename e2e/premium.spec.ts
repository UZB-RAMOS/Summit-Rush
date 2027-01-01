import { randomUUID } from 'node:crypto'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { more, tab } from './helpers.ts'

test.use({ storageState: { cookies: [], origins: [] } })
const tag = () => 'p' + randomUUID().replaceAll('-', '').slice(0, 9)
const shown = (page: Page) => expect(page.locator('.menu .drive')).toBeVisible({ timeout: 40_000 })

async function fresh(browser: Browser): Promise<Page> {
  const context = await browser.newContext({ baseURL: 'http://localhost:4330', viewport: { width: 1280, height: 720 } })
  await context.addInitScript(() => localStorage.setItem('sr:lang', 'uz'))
  const page = await context.newPage()
  await page.goto('/game/?intro=0')
  await page.locator('#gate [data-mode=new]').click()
  return page
}

test('akkaunt: login va parol tavsiyasi, keyin qurilmaga mos grafika tanlanadi', async ({ browser }) => {
  const page = await fresh(browser)
  // Oson parol o'tmaydi.
  await page.locator('.entry [name=login]').fill(tag())
  await page.locator('.entry [name=password]').fill('123456')
  await page.locator('.entry .enter').click()
  await expect(page.locator('.entry .wrong')).toContainText('topish oson')
  await page.locator('.entry [name=login]').fill('')
  await page.locator('[data-idea]').click()
  await expect(page.locator('.entry [name=login]')).toHaveValue(/^[A-Za-z]{4,13}\d{3}$/)
  const password = page.locator('.entry [name=password]')
  await expect(password).toHaveValue(/^[A-Za-z]+-[A-Za-z]+-\d{3}$/)
  await expect(password).toHaveAttribute('type', 'text')
  const first = await password.inputValue()
  await page.locator('[data-idea]').click()
  await expect(password).not.toHaveValue(first)
  await page.locator('.entry .enter').click()
  await expect(page.locator('#graphics [data-level]')).toHaveCount(3)
  await expect(page.locator('#graphics .best')).toHaveCount(1)
  await page.locator('#graphics [data-level=medium]').click()
  await shown(page)
  expect(await page.evaluate(() => localStorage.getItem('sr:quality'))).toBe('medium')
  await page.context().close()
})

test('Premium: egasi kod chiqaradi, oʻyinchi ochadi, kod ikkinchi marta ishlamaydi', async ({ browser }) => {
  const [boss, player] = await Promise.all([fresh(browser), fresh(browser)])
  const enter = async (page: Page, login: string) => {
    await page.locator('.entry [name=login]').fill(login)
    await page.locator('.entry [name=password]').fill('Uchgan-Tuya-47')
    await page.locator('.entry .enter').click()
  }
  await enter(boss, 'SinovEgasi')
  // Sinov bazasi saqlanib qoladi: akkaunt avvalgi yurishda ochilgan bo'lishi mumkin.
  await expect(boss.locator('#graphics').or(boss.locator('.entry .wrong:not(:empty):not(.wait)'))).toBeVisible({ timeout: 20_000 })
  if (!(await boss.locator('#graphics').isVisible())) { await boss.getByRole('tab', { name: 'Kirish' }).click(); await enter(boss, 'SinovEgasi') }
  await boss.locator('#graphics [data-level=low]').click()
  await enter(player, tag())
  await player.locator('#graphics [data-level=low]').click()
  await Promise.all([shown(boss), shown(player)])

  await boss.locator('.menu .crown').click()
  await boss.locator('[data-page=codes]').click()
  await boss.locator('[data-mint="1"]').click()
  const code = (await boss.locator('.codes li').textContent())!
  expect(code).toMatch(/^\w{4}-\w{4}-\w{4}$/)

  await player.locator('.menu .crown').click()
  await expect(player.locator('.track .lane > li')).toHaveCount(50)
  await expect(player.locator('[data-page=codes]')).toHaveCount(0)
  await player.locator('[data-page=buy]').first().click()
  await player.locator('.offer [name=code]').fill('AAAA-BBBB-CCCC')
  await player.locator('.offer form button').click()
  await expect(player.getByText('Kod notoʻgʻri yoki ishlatilgan.')).toBeVisible()
  await player.locator('.offer [name=code]').fill(code.toLowerCase())
  await player.locator('.offer form button').click()
  await expect(player.locator('[data-page=buy]')).toHaveCount(0)
  await player.reload()
  await shown(player)
  await player.locator('.menu .crown').click()
  await player.locator('[data-page=missions]').click()
  await expect(player.locator('.weeks .shut-in')).toHaveCount(0)

  await boss.locator('[data-page=buy]').first().click()
  await boss.locator('.offer [name=code]').fill(code).catch(() => {})
  if (await boss.locator('.offer form').count()) {
    await boss.locator('.offer form button').click()
    await expect(boss.getByText('Kod notoʻgʻri yoki ishlatilgan.')).toBeVisible()
  }

  // Pulga sotiladigan mashina: ega uning kodini chiqaradi, o'yinchi garajdan ochadi.
  await boss.locator('[data-page=codes]').click()
  await boss.locator('.codes select').selectOption('tovron')
  await boss.locator('[data-mint="1"]').click()
  await expect(boss.locator('.codes h2')).toHaveText('Crownstorm')
  const key = (await boss.locator('.codes li').textContent())!
  await player.locator('.pass .back').click()
  await tab(player, 'Mashinalar')
  await player.locator('[data-car=tovron]').click()
  await expect(player.locator('.cash b')).toHaveText(/180\s000 soʻm/)
  await player.locator('.menu .drive').click()
  await expect(player.locator('.sale .price')).toHaveText(/180\s000 soʻm/)
  await player.locator('.sale [name=code]').fill(code)
  await player.locator('.sale form button').click()
  await expect(player.getByText('Kod notoʻgʻri yoki ishlatilgan.')).toBeVisible()
  await player.locator('.sale [name=code]').fill(key)
  await player.locator('.sale form button').click()
  await expect(player.locator('.pass')).toBeHidden()
  await expect(player.locator('.menu .drive')).toHaveText('Haydash')
  await player.reload()
  await shown(player)
  await expect(player.locator('.menu .spec h2')).toContainText('Crownstorm')
  await expect(player.locator('.menu .drive')).toHaveText('Haydash')
  await Promise.all([boss.context().close(), player.context().close()])
})

test('oʻyin yuklab olinadi va internetsiz ochiladi', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: 'http://localhost:4330', viewport: { width: 1280, height: 720 } })
  await context.addInitScript(() => { localStorage.setItem('sr:lang', 'uz'); localStorage.setItem('sr:guest', '1') })
  const page = await context.newPage()
  await page.goto('/game/?intro=0')
  await shown(page)
  await more(page, /yuklab olish/)
  await expect(page.locator('.hello')).toHaveText(/internetsiz ham ochiladi/, { timeout: 40_000 })
  await context.setOffline(true)
  await page.reload()
  await shown(page)
  await page.locator('.menu .drive').click()
  await expect(page.locator('.menu')).toBeHidden({ timeout: 20_000 })
  await context.close()
})
