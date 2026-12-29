import { createServer, type Server } from 'node:http'
import { createSign, generateKeyPairSync, randomBytes } from 'node:crypto'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { skipGraphics } from './helpers.ts'

/**
 * Google bilan kirish, haqiqiy Google'siz: uning o'rnida shu yerda yasalgan kalit turadi.
 * Sinov serveri kalitni 4331-portdan oladi (playwright.config.ts), Google sahifasini esa brauzerda to'xtatib, darrov qaytaramiz.
 */
test.describe.configure({ mode: 'serial' })
const ID = 'sinov-ilova'
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 })
let certs: Server
test.beforeAll(async () => {
  certs = createServer((_, res) => res.setHeader('content-type', 'application/json').end(JSON.stringify({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'sinov', alg: 'RS256', use: 'sig' }] })))
  await new Promise<void>((ok) => certs.listen(4331, ok))
})
test.afterAll(() => new Promise<void>((ok) => { certs.closeAllConnections(); certs.close(() => ok()) }))

const b64 = (v: unknown) => Buffer.from(JSON.stringify(v)).toString('base64url')
function token(sub: string, nonce: string): string {
  const now = Math.floor(Date.now() / 1000)
  const body = `${b64({ alg: 'RS256', kid: 'sinov' })}.${b64({ iss: 'https://accounts.google.com', aud: ID, sub, nonce, iat: now, exp: now + 3600 })}`
  return `${body}.${createSign('RSA-SHA256').update(body).sign(privateKey).toString('base64url')}`
}

const word = (n = 5) => randomBytes(n).toString('hex')
type Win = { __game?: { inMenu: boolean; save: { data: { coins: number } } } }
/** Yangi qurilma. `sub` — undagi Google hisobi; bo'sh bo'lsa, odam Google oynasida bekor qiladi. */
async function device(browser: Browser, sub: string, coins = 0): Promise<BrowserContext> {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } })
  await context.addInitScript(([s]) => {
    if (localStorage.getItem('belgi')) return
    localStorage.setItem('belgi', '1')
    localStorage.setItem('sr:lang', 'uz')
    if (s) localStorage.setItem('sr:save', s)
  }, [coins ? JSON.stringify({ coins }) : ''])
  await context.route('https://accounts.google.com/**', (route) => {
    const q = new URL(route.request().url()).searchParams
    expect(q.get('client_id')).toBe(ID)
    expect(q.get('scope')).toBe('openid') // ism ham, email ham so'ralmaydi
    const back = new URLSearchParams(sub ? { state: q.get('state')!, id_token: token(sub, q.get('nonce')!) } : { state: q.get('state')!, error: 'access_denied' })
    return route.fulfill({ contentType: 'text/html', body: `<script>location.replace(${JSON.stringify(`${q.get('redirect_uri')}#${back}`)})</script>` })
  })
  await skipGraphics(context)
  return context
}
async function open(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.goto('/game/')
  return page
}
const garage = (page: Page) => page.waitForFunction(() => (window as unknown as Win).__game?.inMenu)
const coins = (page: Page) => page.evaluate(() => (window as unknown as Win).__game!.save.data.coins)
const form = (page: Page) => page.locator('#gate .mine[data-mode]').click()
const press = async (page: Page) => { await form(page); await page.locator('#gate .google').click() }
async function sheet(page: Page): Promise<void> {
  await page.locator('.burger').click()
  await page.locator('.menu [data-a=account]').click()
  await expect(page.locator('.account h1')).toBeVisible()
}

test('kompyuterda Google bilan ochilgan akkaunt telefonda parolsiz, oʻsha tangalari bilan ochiladi', async ({ browser }) => {
  const [sub, login, password] = [word(8), 'g' + word(), word(6)]
  const laptop = await device(browser, sub, 4321)
  const one = await open(laptop)
  await press(one)
  await expect(one.locator('#gate h2')).toHaveText('Oʻyindagi nomingiz')
  await expect(one.locator('#gate input[name=password]')).toHaveCount(0)
  expect(new URL(one.url()).hash).toBe('') // belgi manzilda qolmaydi
  await one.locator('#gate input[name=login]').fill(login)
  await one.locator('#gate .enter').click()
  await garage(one)
  expect(await coins(one)).toBe(4321)
  await expect(one.locator('.menu .who span')).toHaveText(login)

  const phone = await device(browser, sub)
  const two = await open(phone)
  await press(two)
  await garage(two)
  await expect(two.locator('.hello')).toHaveText(`Xush kelibsiz, ${login}!`)
  expect(await coins(two)).toBe(4321)

  // Xohlasa parol ham qo'yadi: endi login va parol bilan ham kiriladi.
  await sheet(two)
  await expect(two.locator('.account')).toContainText('Google ulangan')
  await expect(two.locator('.account .google')).toHaveCount(0)
  await two.locator('[data-acc=pass]').click()
  await expect(two.locator('.account [name=old]')).toHaveCount(0)
  await two.locator('.account [name=password]').fill(password)
  await two.locator('.account .enter').click()
  await expect(two.locator('[data-acc=pass]')).toHaveText('Parolni almashtirish')
  await Promise.all([laptop.close(), phone.close()]) // uchta garaj birga chizilsa, bitta videokarta yetmay qoladi
  const third = await device(browser, '')
  const three = await open(third)
  await form(three)
  await three.locator('#gate').getByRole('tab', { name: 'Kirish' }).click()
  await three.locator('input[name=login]').fill(login)
  await three.locator('input[name=password]').fill(password)
  await three.locator('#gate .enter').click()
  await garage(three)
  expect(await coins(three)).toBe(4321)
  await third.close()
})

test('parolli akkauntga Google ulanadi va boshqa qurilmada shu akkaunt ochiladi', async ({ browser }) => {
  const [sub, login, password] = [word(8), 'u' + word(), word(6)]
  const laptop = await device(browser, sub, 900)
  const one = await open(laptop)
  await form(one)
  await one.locator('input[name=login]').fill(login)
  await one.locator('input[name=password]').fill(password)
  await one.locator('#gate .enter').click()
  await garage(one)
  await sheet(one)
  await one.locator('.account .google').click()
  await expect(one.locator('.hello')).toHaveText(`Xush kelibsiz, ${login}!`)
  await sheet(one)
  await expect(one.locator('.account')).toContainText('Google ulangan')
  const phone = await device(browser, sub)
  const two = await open(phone)
  await press(two)
  await garage(two)
  await expect(two.locator('.menu .who span')).toHaveText(login)
  expect(await coins(two)).toBe(900)
  await Promise.all([laptop.close(), phone.close()])
})

test('Google oynasida bekor qilinsa, sababi aytiladi va akkauntsiz oʻynash mumkin', async ({ browser }) => {
  const context = await device(browser, '', 55)
  const page = await open(context)
  await press(page)
  await expect(page.locator('#gate .wrong')).toHaveText('Google bilan kirib boʻlmadi. Qayta urinib koʻring.')
  expect(new URL(page.url()).hash).toBe('')
  await page.locator('#gate .back').click()
  await page.locator('#gate .start').click()
  await garage(page)
  expect(await coins(page)).toBe(55)
  await context.close()
})
