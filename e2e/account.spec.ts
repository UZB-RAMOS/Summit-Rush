import { spawn, type ChildProcess } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test'
import { skipGraphics } from './helpers.ts'

const EMPTY = { cookies: [], origins: [] }
const word = (n = 5) => randomBytes(n).toString('hex')
type Win = { __game?: { inMenu: boolean; save: { data: { coins: number; car: string }; earn?(n: number): void } } }

/** Yangi qurilma: hech narsa saqlanmagan. `save` — akkauntsiz yig'ilgan yutuq. */
async function device(browser: Browser, save?: Record<string, unknown>, lang = 'uz'): Promise<BrowserContext> {
  const context = await browser.newContext({ storageState: EMPTY })
  await context.addInitScript(([s, l]) => {
    if (localStorage.getItem('sinov')) return
    localStorage.setItem('sinov', '1')
    if (l) localStorage.setItem('sr:lang', l)
    if (s) localStorage.setItem('sr:save', s)
  }, [save ? JSON.stringify(save) : '', lang])
  await skipGraphics(context)
  return context
}
async function open(context: BrowserContext): Promise<Page> {
  const page = await context.newPage()
  await page.goto('/game/?intro=0')
  return page
}
const gate = (page: Page) => page.locator('#gate')
const garage = (page: Page) => page.waitForFunction(() => (window as unknown as Win).__game?.inMenu)
const coins = (page: Page) => page.evaluate(() => (window as unknown as Win).__game!.save.data.coins)
/** Boshlanish menyusidan akkaunt oynasiga o'tadi. */
async function form(page: Page): Promise<void> {
  await gate(page).locator('section').waitFor()
  if (await gate(page).locator('.home').count()) await gate(page).locator('.face, .mine[data-mode]').first().click()
}
async function fill(page: Page, login: string, password: string): Promise<void> {
  if (!(await page.locator('.sheet .entry').isVisible())) await form(page)
  await page.locator('input[name=login]').fill(login)
  await page.locator('input[name=password]').fill(password)
  await page.locator('.entry .enter').click()
}
async function create(page: Page, login: string, password: string): Promise<void> {
  await form(page)
  await gate(page).getByRole('tab', { name: 'Yangi akkaunt' }).click()
  await fill(page, login, password)
  await garage(page)
}
async function sheet(page: Page): Promise<void> {
  await page.locator('.burger').click()
  await page.locator('.menu [data-a=account]').click()
  await expect(page.locator('.account h1')).toBeVisible()
}

test('akkaunt ochiladi: akkauntsiz yigʻilgan tanga va mashina unga oʻtadi, boshqa qurilmada ham chiqadi', async ({ browser }) => {
  const [login, password] = ['a' + word(), word(6)]
  const phone = await device(browser, { coins: 4321, car: 'nexia', cars: { nexia: [1, 0, 0, 0, 0] }, best: { vodiy: 700 } })
  const one = await open(phone)
  await form(one)
  await expect(gate(one)).toContainText('Yigʻgan tanga va mashinalaringiz akkauntga oʻtadi')
  await create(one, login, password)
  expect(await coins(one)).toBe(4321)
  await expect(one.locator('.menu .who span')).toHaveText(login)
  // Eski joyida qolmaydi, zaxira nusxasi bor, parol hech qayerda yozilmagan.
  const kept = await one.evaluate(() => ({ ...localStorage }))
  expect(kept['sr:save']).toBeUndefined()
  expect(kept['sr:mehmon']).toContain('4321')
  expect(JSON.stringify(kept)).not.toContain(password)
  await sheet(one)
  await expect(one.locator('.kept')).toHaveText('Serverda saqlangan')

  const laptop = await device(browser)
  const two = await open(laptop)
  await form(two)
  await gate(two).getByRole('tab', { name: 'Kirish' }).click()
  await fill(two, login, 'xato-' + password)
  await expect(gate(two).locator('.wrong')).toContainText('Parol notoʻgʻri.')
  await fill(two, login + 'x', password)
  await expect(gate(two).locator('.wrong')).toContainText('Bunday login yoʻq.')
  await fill(two, login.toUpperCase(), password)
  await garage(two)
  expect(await coins(two)).toBe(4321)
  await expect(two.locator('.spec h2')).toHaveText('Daymark 1.3')
  await Promise.all([phone.close(), laptop.close()])
})

test('kompyuterdagi QR kod va kod bilan telefonda parolsiz ochiladi, oʻsha login bilan akkaunt ochish ham oʻshani ochadi', async ({ browser }) => {
  const [login, password] = ['q' + word(), word(6)]
  const laptop = await device(browser, { coins: 3210 })
  const one = await open(laptop)
  await create(one, login, password)
  await sheet(one)
  await one.locator('[data-acc=link]').click()
  await expect(one.locator('.link .qr')).toBeVisible()
  const code = (await one.locator('.link .big').textContent())!
  const phone = await device(browser)
  const two = await phone.newPage()
  await two.goto(`/game/?intro=0#kirish=${code.replace(' ', '')}`)
  await garage(two)
  expect(await coins(two)).toBe(3210)
  await expect(two.locator('.menu .who span')).toHaveText(login)
  expect(two.url()).not.toContain('kirish')
  await phone.close()

  // Kod kuygan: tushunarli aytiladi. Yangisi qoʻlda yoziladi.
  const tablet = await device(browser)
  const three = await tablet.newPage()
  await three.goto(`/game/?intro=0#kirish=${code.replace(' ', '')}`)
  await expect(gate(three).locator('.wrong')).toContainText('Kod notoʻgʻri yoki eskirgan.')
  await one.locator('[data-acc=home]').click()
  await one.locator('[data-acc=link]').click()
  await expect(one.locator('.link .big')).not.toHaveText(code)
  await gate(three).locator('[data-mode=code]').click()
  await three.locator('input[name=code]').fill((await one.locator('.link .big').textContent())!.toLowerCase())
  await three.locator('.entry .enter').click()
  await garage(three)
  expect(await coins(three)).toBe(3210)
  await tablet.close()

  // Telefonda birinchi boʻlib «Yangi akkaunt» turadi: bor login va parol yozilsa ham oʻsha akkaunt ochiladi.
  const other = await device(browser)
  const four = await open(other)
  await create(four, login, password)
  expect(await coins(four)).toBe(3210)
  await Promise.all([other.close(), laptop.close()])
})

test('qurilma eng zoʻr akkauntni oʻzi ochadi, xotira tozalansa ham qurilmani server taniydi', async ({ browser }) => {
  const [poor, rich, password] = ['p' + word(), 'r' + word(), word(6)]
  const phone = await device(browser, { coins: 90_000 })
  const page = await open(phone)
  await create(page, rich, password)
  await sheet(page)
  await page.locator('[data-acc=new]').click()
  await fill(page, poor, password)
  await expect(page.locator('.menu .who span')).toHaveText(poor)
  await garage(page) // sekin kompyuterda nom o'yindan oldinroq chiqadi
  expect(await coins(page)).toBe(0)
  await page.close()

  const again = await open(phone)
  await garage(again)
  await expect(again.locator('.hello')).toHaveText(`Xush kelibsiz, ${rich}!`)
  expect(await coins(again)).toBe(90_000)
  // Kambagʻali ham joyida: bitta bosishda oʻtiladi.
  await sheet(again)
  await again.locator(`[data-login=${poor}]`).click()
  await expect(again.locator('.menu .who span')).toHaveText(poor)
  await garage(again)

  await again.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('sinov', '1'); localStorage.setItem('sr:lang', 'uz') })
  await again.reload()
  await garage(again)
  await expect(again.locator('.menu .who span')).toHaveText(rich)
  expect(await coins(again)).toBe(90_000)
  await phone.close()
})

test('ikki qurilmada bir vaqtda oʻynalsa, ikkalasining tangasi ham qoladi', async ({ browser }) => {
  const [login, password] = ['k' + word(), word(6)]
  const [phone, laptop] = await Promise.all([device(browser, { coins: 1000, v: 2 }), device(browser)])
  const one = await open(phone)
  await create(one, login, password)
  const two = await open(laptop)
  await form(two)
  await gate(two).getByRole('tab', { name: 'Kirish' }).click()
  await fill(two, login, password)
  await garage(two)
  expect(await coins(two)).toBe(1000)
  // Birinchisi kunlik mukofotni, ikkinchisi yaxshilashni oladi: ikkalasi ham bitta hisobga tushadi.
  await one.getByRole('tab', { name: /^Vazifalar/ }).click()
  await one.locator('[data-claim=gift]').click()
  await two.getByRole('tab', { name: /^Kuchaytirish/ }).click()
  await two.locator('[data-part="0"]').click()
  await two.locator('.boost').click()
  const both = 1000 + 150 - 400
  await expect.poll(async () => { await one.evaluate(() => window.dispatchEvent(new Event('online'))); return coins(one) }, { timeout: 25_000 }).toBe(both)
  await expect.poll(async () => { await two.evaluate(() => window.dispatchEvent(new Event('online'))); return coins(two) }, { timeout: 25_000 }).toBe(both)
  await Promise.all([phone.close(), laptop.close()])
})

test('chiqish: keyingi safar parol soʻraladi, server oʻchiq boʻlsa ham shu qurilmada kiriladi', async ({ browser }) => {
  const [login, password] = ['c' + word(), word(6)]
  const phone = await device(browser, { coins: 777 })
  const page = await open(phone)
  await create(page, login, password)
  await sheet(page)
  await page.locator('[data-acc=out]').click()
  await expect(gate(page).locator('.face')).toContainText(login)
  await phone.route('**/api', (r) => r.abort())
  await fill(page, login, 'boshqa-parol')
  await expect(gate(page).locator('.wrong')).toContainText('Parol notoʻgʻri.')
  await fill(page, login, password)
  await garage(page)
  expect(await coins(page)).toBe(777)
  await phone.close()
})

test('internetsiz ochilgan akkaunt keyin serverga yetib boradi', async ({ browser }) => {
  const [login, password] = ['i' + word(), word(6)]
  const phone = await device(browser, { coins: 555 })
  await phone.route('**/api', (r) => r.abort())
  const page = await open(phone)
  await create(page, login, password)
  await sheet(page)
  await expect(page.locator('.kept')).toContainText('Shu qurilmada saqlangan')
  await phone.unroute('**/api')
  await page.evaluate(() => window.dispatchEvent(new Event('online')))
  await expect(page.locator('.kept')).toHaveText('Serverda saqlangan')
  expect(await page.evaluate(() => localStorage.getItem('sr:accounts'))).not.toContain('proof')
  const laptop = await device(browser)
  const two = await open(laptop)
  await form(two)
  await gate(two).getByRole('tab', { name: 'Kirish' }).click()
  await fill(two, login, password)
  await garage(two)
  expect(await coins(two)).toBe(555)
  await Promise.all([phone.close(), laptop.close()])
})

test('parol almashtiriladi, akkaunt oʻchiriladi', async ({ browser }) => {
  const [login, password, fresh] = ['d' + word(), word(6), word(7)]
  const phone = await device(browser)
  const page = await open(phone)
  await create(page, login, password)
  await sheet(page)
  await page.locator('[data-acc=pass]').click()
  await page.locator('input[name=old]').fill(password)
  await page.locator('input[name=password]').fill(fresh)
  await page.locator('.entry .enter').click()
  await expect(page.locator('.kept')).toBeVisible()
  await page.locator('[data-acc=erase]').click()
  await page.locator('input[name=password]').fill(password)
  await page.locator('.entry .enter').click()
  await expect(page.locator('.account .wrong')).toContainText('Parol notoʻgʻri.')
  await page.locator('input[name=password]').fill(fresh)
  await page.locator('.entry .enter').click()
  await expect(gate(page)).toBeVisible()
  await expect(gate(page).locator('.face')).toHaveCount(0)
  await form(page)
  await gate(page).getByRole('tab', { name: 'Kirish' }).click()
  await fill(page, login, fresh)
  await expect(gate(page).locator('.wrong')).toContainText('Bunday login yoʻq.')
  await phone.close()
})

test('server hamma akkauntni unutsa, qurilma uni parolsiz tiklaydi va boshqa qurilmadan yana kiriladi', async ({ browser }) => {
  const [login, password, place] = ['f' + word(), word(6), 'http://localhost:4341']
  const dirs: string[] = []
  /** Bo'sh papkali yangi server: Render bepul tarifida uxlab turgandan keyingidek. */
  const start = async (): Promise<ChildProcess> => {
    dirs.push(mkdtempSync(join(tmpdir(), 'sr-unutgan-')))
    const server = spawn(process.execPath, ['apps/server/dist/main.js'], { env: { ...process.env, PORT: '4341', DATA_DIR: dirs.at(-1) }, stdio: 'ignore' })
    await expect.poll(() => fetch(`${place}/health`).then((r) => r.ok, () => false), { timeout: 15_000 }).toBe(true)
    return server
  }
  const stop = (server: ChildProcess) => new Promise((done) => { server.once('exit', done); server.kill() })
  let server = await start()
  try {
    const [phone, laptop] = [await device(browser, { coins: 640 }), await device(browser)]
    const one = await phone.newPage()
    await one.goto(`${place}/game/?intro=0`)
    await create(one, login, password)
    await sheet(one)
    await expect(one.locator('.kept')).toHaveText('Serverda saqlangan')
    await stop(server)
    server = await start()
    await one.reload()
    await garage(one)
    await sheet(one)
    await expect(one.locator('.kept')).toHaveText('Serverda saqlangan')
    expect(await coins(one)).toBe(640)
    const two = await laptop.newPage()
    await two.goto(`${place}/game/?intro=0`)
    await form(two)
  await gate(two).getByRole('tab', { name: 'Kirish' }).click()
    await fill(two, login, password)
    await garage(two)
    expect(await coins(two)).toBe(640)
    await Promise.all([phone.close(), laptop.close()])
  } finally {
    await stop(server)
    for (const dir of dirs) rmSync(dir, { recursive: true, force: true })
  }
})

test('til almashadi va eslab qolinadi, notoʻgʻri login tushuntiriladi, akkauntsiz ham oʻynaladi', async ({ browser }) => {
  const phone = await device(browser, undefined, '')
  const page = await open(phone)
  for (const [lang, go, play] of [['ru', 'Создать и играть', 'Играть без аккаунта'], ['en', 'Create and play', 'Play without an account'], ['uz', 'Ochish va oʻynash', 'Akkauntsiz oʻynash']]) {
    if ((await page.locator('html').getAttribute('lang')) !== lang) await gate(page).locator(`[data-lang=${lang}]`).click()
    await expect(page.locator('html')).toHaveAttribute('lang', lang)
    await expect(gate(page).locator('.start')).toHaveAccessibleName(play)
    await form(page)
    await expect(gate(page).locator('.enter')).toHaveText(go)
  }
  await fill(page, 'ab', 'yetarli')
  await expect(gate(page).locator('.wrong')).toContainText('Login 3–16 belgi')
  await fill(page, 'yaxshi_login', '123')
  await expect(gate(page).locator('.wrong')).toContainText('kamida 6 belgi')
  await gate(page).locator('.back').click()
  await gate(page).locator('.start').click()
  await garage(page)
  await page.reload()
  await garage(page)
  await expect(gate(page)).toHaveCount(0)
  await phone.close()
})
