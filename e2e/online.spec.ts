import { fileURLToPath } from 'node:url'
import { expect, test, type Browser, type Page } from '@playwright/test'
import { more, tip } from './helpers.ts'

interface OnlineGame {
  inMenu: boolean
  auto: boolean
  race: { time: number; final: boolean; dead: boolean; go: { course: unknown }; rows: { id: number; result: string; metres: number }[]; rivals: { at: Float64Array; metres(): number }[] } | null
  online: { link: { state: string; ws: WebSocket } }
  save: { data: { coins: number; stats: Record<string, number> } }
}

/** Alohida odam: o'z saqlangan holati va o'z ulanishi bilan. */
async function player(browser: Browser, { hash = '', store = {}, size = [1280, 720] }: { hash?: string; store?: Record<string, string>; size?: number[] } = {}): Promise<{ page: Page; problems: string[] }> {
  const context = await browser.newContext({ viewport: { width: size[0], height: size[1] } })
  const page = await context.newPage()
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem('sr:' + k, v) }, store)
  await page.goto(`/game/?intro=0${hash}`)
  await page.waitForFunction(() => (window as unknown as { __game?: OnlineGame }).__game?.inMenu)
  return { page, problems }
}
const lobby = (page: Page) => page.getByRole('dialog', { name: 'Onlayn poyga' })
const drive = (page: Page) => page.evaluate(() => { (window as unknown as { __game: OnlineGame }).__game.auto = true })
// Sahifa matndan kod yuritishga ruxsat bermaydi (CSP), shuning uchun shartlar oddiy qiymat ko'rinishida tekshiriladi.
const look = (page: Page) => page.evaluate(() => {
  const g = (window as unknown as { __game: OnlineGame }).__game
  const r = g.race
  return { menu: g.inMenu, link: g.online.link.state, coins: g.save.data.coins, races: g.save.data.stats.races ?? 0, race: r && { time: r.time, final: r.final, dead: r.dead, course: r.go.course, rows: r.rows, rivals: r.rivals.map((v) => v.at[0]) } }
})
type Seen = Awaited<ReturnType<typeof look>>
const until = (page: Page, test: (s: Seen) => boolean | null | undefined) => expect.poll(async () => !!test(await look(page)), { timeout: 60_000, intervals: [150] }).toBe(true)

test('ikki oʻyinchi: havola bilan bitta xonaga kiradi, bitta yoʻlda poyga qiladi va bir xil jadvalni koʻradi', async ({ browser }) => {
  const host = await player(browser)
  await more(host.page, 'Onlayn poyga')
  await expect(lobby(host.page).getByText(/onlayn/i).first()).toBeVisible()
  await expect(lobby(host.page).getByTitle('Sinov shahri')).toHaveText(/^\d+ ms$/)
  await host.page.getByRole('button', { name: 'Xona ochish' }).click()
  const code = (await host.page.locator('.code').textContent())!
  const guest = await player(browser, { hash: `#xona=${code.toLowerCase()}` })
  await expect(guest.page.locator('.crew li')).toHaveCount(2)
  expect(guest.page.url()).not.toContain('xona')
  await expect(guest.page.getByRole('button', { name: 'Boshlash', exact: true })).toHaveCount(0)
  await guest.page.getByRole('button', { name: 'Omad!' }).click()
  await expect(host.page.locator('.crew q')).toHaveText('Omad!')
  await host.page.getByRole('checkbox', { name: /kompyuter raqib/ }).uncheck()
  await host.page.getByRole('button', { name: 'Boshlash', exact: true }).click()

  for (const p of [host, guest]) { await until(p.page, (s) => s.race && !s.menu); await drive(p.page) }
  expect((await look(guest.page)).race!.course).toEqual((await look(host.page)).race!.course)
  // Raqib bizning ekranda haqiqatan yuryapti.
  for (const p of [host, guest]) await until(p.page, (s) => s.race?.rivals.length === 1 && s.race.rivals[0] > 40)
  await expect(host.page.getByText(/^[12]-oʻrin \/ 2$/)).toBeVisible()
  await expect(host.page.getByRole('button', { name: 'Qayta start' })).toBeHidden()
  for (const p of [host, guest]) await until(p.page, (s) => s.race?.final)
  const rows = (await look(host.page)).race!.rows
  expect(rows.map((r) => r.result)).toEqual(['finished', 'finished'])
  expect((await look(guest.page)).race!.rows).toEqual(rows)
  await expect(host.page.getByRole('heading', { name: /^[12]-oʻrin$/ })).toBeVisible()
  await until(host.page, (s) => s.races === 1)
  await until(guest.page, (s) => s.races === 1)
  const coins = [(await look(host.page)).coins, (await look(guest.page)).coins]
  expect(coins.sort((a, b) => a - b)).toEqual([400, 600])
  await guest.page.getByRole('button', { name: 'Xonaga qaytish' }).click()
  await expect(guest.page.locator('.crew li')).toHaveCount(2)
  expect([...host.problems, ...guest.problems]).toEqual([])
})

test('doʻstlar poygasida har kim oʻz mashinasida va uni xonaning oʻzida almashtiradi', async ({ browser }) => {
  const save = (car: string, more: string[] = []) => ({ save: JSON.stringify({ coins: 0, car, cars: Object.fromEntries([car, ...more].map((k) => [k, [0, 0, 0, 0, 0]])) }) })
  const host = await player(browser, { store: save('nexia', ['camaro']) })
  await more(host.page, 'Onlayn poyga')
  await host.page.getByRole('button', { name: 'Xona ochish' }).click()
  const code = (await host.page.locator('.code').textContent())!
  const guest = await player(browser, { hash: `#xona=${code.toLowerCase()}`, store: save('supra') })
  await expect(host.page.locator('.crew small')).toHaveText([/Daymark/, /Emberfox/])
  // Boshlang'ich mashina hammada bor: tanlovda faqat o'ziniki turadi va shu yerning o'zida almashtiriladi.
  await expect(guest.page.locator('select[name=ride] option')).toHaveText(['Dashling', 'Emberfox'])
  await host.page.locator('select[name=ride]').selectOption({ label: 'Stormjack' })
  await expect(guest.page.locator('.crew small')).toHaveText([/Stormjack/, /Emberfox/])
  await host.page.getByRole('checkbox', { name: /kompyuter raqib/ }).uncheck()
  await host.page.getByRole('button', { name: 'Boshlash', exact: true }).click()
  for (const p of [host, guest]) { await until(p.page, (s) => s.race && !s.menu); await drive(p.page) }
  const cars = (page: Page) => page.evaluate(() => {
    const g = (window as unknown as { __game: { race: { ride: { car: string }; rivals: { entry: { car: string } }[] } } }).__game
    return { mine: g.race.ride.car, theirs: g.race.rivals.map((r) => r.entry.car) }
  })
  expect(await cars(host.page)).toEqual({ mine: 'camaro', theirs: ['supra'] })
  expect(await cars(guest.page)).toEqual({ mine: 'supra', theirs: ['camaro'] })
  for (const p of [host, guest]) await until(p.page, (s) => s.race?.final)
  expect((await look(host.page)).race!.rows.map((r) => r.result)).toEqual(['finished', 'finished'])
  expect([...host.problems, ...guest.problems]).toEqual([])
})

test('yolgʻiz odam kompyuterlar bilan yuradi; aloqa uzilsa tiklanadi; chiqsa ulanish yopiladi', async ({ browser }) => {
  const { page, problems } = await player(browser)
  await more(page, 'Onlayn poyga')
  await page.getByRole('button', { name: 'Tez poyga' }).click()
  await page.getByRole('button', { name: 'Kompyuter bilan boshlash' }).click()
  await until(page, (s) => s.race && !s.menu && s.race.time > 1)
  await drive(page)
  await until(page, (s) => s.race!.time > 3)
  await page.evaluate(() => (window as unknown as { __game: OnlineGame }).__game.online.link.ws.close())
  await until(page, (s) => s.link === 'open' && !s.race!.dead)
  // Poyga to'xtamaydi: pauza tugmasi faqat chiqishni so'raydi.
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Poygadan chiqasizmi?' })).toBeVisible()
  const before = (await look(page)).race!.time
  await page.waitForTimeout(500)
  expect((await look(page)).race!.time).toBeGreaterThan(before + 0.4)
  await page.getByRole('button', { name: 'Davom etish' }).click()
  await until(page, (s) => s.race?.final)
  await expect(page.getByText('Kompyuter 1', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Garaj' }).click()
  await until(page, (s) => s.menu && !s.race && s.link === 'idle')
  expect(problems).toEqual([])
})

const root = '/@fs/' + fileURLToPath(new URL('../packages', import.meta.url)).replace(/\\/g, '/')
/** Bugungi trassani dasturiy haydovchi marragacha yuradi. Hisob brauzerda, tekshiruv serverda: ikkalasida bir xil chiqishi shart. */
async function today(browser: Browser): Promise<{ code: string; day: number; length: number }> {
  const page = await browser.newPage()
  await page.goto('http://localhost:5190/')
  const run = await page.evaluate(async (root) => {
    const { botInput, encodeReplay, generateTrack, Recorder, Simulation }: typeof import('../packages/sim/src/index.ts') = await import(/* @vite-ignore */ `${root}/sim/src/index.ts`)
    const { CARS, dailyCourse, upgraded }: typeof import('../packages/content/src/index.ts') = await import(/* @vite-ignore */ `${root}/content/src/index.ts`)
    const c = dailyCourse(Date.now())
    const track = generateTrack(c.seed, c.length, c.hard, c.map)
    const sim = new Simulation({ track, car: upgraded(CARS[c.car], c.levels) })
    const rec = new Recorder(track, CARS[c.car], c.levels)
    while (sim.state.status === 'running') {
      const input = botInput(sim)
      rec.push(input)
      sim.step(input)
    }
    return { code: encodeReplay(rec.finish(), c.length), day: c.day, length: c.length }
  }, root)
  await page.close()
  return run
}

test('kunlik reyting: rozilik bilan yuboriladi, boshqalar koʻradi va birinchi oʻrin bilan bellashadi', async ({ browser }) => {
  const run = await today(browser)
  const store = { 'ghost:kun': run.code, save: JSON.stringify({ best: { [`kun:${run.day}`]: run.length } }), name: '[2,3,456]' }
  const first = await player(browser, { store })
  await more(first.page, /Kunlik trassa/)
  await expect(first.page.locator('.ladder')).toContainText(/hech kim natija yubormagan|Quvnoq Lochin 456/)
  const share = first.page.getByRole('checkbox', { name: 'Natijam reytingga yuborilsin' })
  await expect(share).not.toBeChecked()
  await share.check()
  await expect(first.page.locator('.ladder li.mine')).toContainText('Quvnoq Lochin 456', { timeout: 20_000 })
  await expect(first.page.locator('.ladder li.mine')).toContainText(/\d:\d\d,\d/)

  const second = await player(browser)
  await more(second.page, /Kunlik trassa/)
  await expect(second.page.locator('.ladder li').first()).toContainText('Quvnoq Lochin 456')
  await second.page.getByRole('button', { name: 'Birinchi oʻrin arvohi bilan bellashish' }).click()
  await second.page.waitForFunction(() => ((window as unknown as { __game: { ghost: { next: { v: Float64Array } } | null } }).__game.ghost?.next.v[0] ?? 0) > 3)
  await second.page.evaluate(tip)
  // Arvoh bilan bellashish ham o'sha trassaga kirish: bitta urinish ketadi.
  await expect(second.page.getByRole('button', { name: 'Qayta start 4/5' })).toBeVisible()
  await expect(second.page.getByText(/Quvnoq Lochin 456 sizdan [\d ]+ m uzoqroq yurgan/)).toBeVisible()
  expect([...first.problems, ...second.problems]).toEqual([])
})

test('server yoʻq boʻlsa: sababi aytiladi, oʻyin esa ishlayveradi', async ({ browser }) => {
  const context = await browser.newContext()
  const page = await context.newPage()
  await page.routeWebSocket(/\/ws$/, (ws) => ws.close())
  await page.goto('/game/?intro=0')
  await page.waitForFunction(() => (window as unknown as { __game?: OnlineGame }).__game?.inMenu)
  await more(page, 'Onlayn poyga')
  await expect(page.getByText('Serverga ulanib boʻlmadi')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Qayta urinish' })).toBeVisible()
  await page.getByRole('button', { name: 'Yopish' }).click()
  await page.getByRole('button', { name: 'Haydash' }).click()
  await page.waitForFunction(() => !(window as unknown as { __game: OnlineGame }).__game.inMenu)
})

test('telefonda onlayn oynalar ekranga sigʻadi, tugmalar bosiladigan kattalikda', async ({ browser }) => {
  for (const size of [[740, 360], [844, 390], [390, 844], [360, 640]]) {
    const { page } = await player(browser, { size })
    await more(page, 'Onlayn poyga')
    const check = async (what: string) => {
      const bad = await lobby(page).evaluate((root) => {
        const box = root.firstElementChild!
        return [box.scrollWidth > box.clientWidth + 1 ? 'yon tomonga chiqib ketgan' : '', ...[...root.querySelectorAll('button')].filter((b) => b.getBoundingClientRect().height < 40 || b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent)].filter(Boolean)
      })
      expect(bad, `${what} ${size}`).toEqual([])
    }
    await page.getByRole('button', { name: 'Tez poyga' }).waitFor()
    await check('bosh oyna')
    await page.getByRole('button', { name: 'Xona ochish' }).click()
    await page.locator('.crew').waitFor()
    await check('xona')
    await page.context().close()
  }
})

test('doʻstlar: havola, qabul, sovgʻa, chaqiruv, birga poyga hisobi va oʻchirish', async ({ browser }) => {
  const pals = (page: Page) => page.getByRole('dialog', { name: 'Doʻstlar' })
  const a = await player(browser, { store: { save: JSON.stringify({ coins: 500 }) } })
  await more(a.page, 'Doʻstlar')
  // Rozilik berilmaguncha serverga ulanilmaydi va kalit yaratilmaydi.
  expect([(await look(a.page)).link, await a.page.evaluate(() => localStorage.getItem('sr:me'))]).toEqual(['idle', null])
  await pals(a.page).getByRole('button', { name: 'Yoqish' }).click()
  const code = (await a.page.locator('.plate .code').textContent())!.replace(/ /g, '')
  expect(code).toMatch(/^[2-9A-Z]{6}$/)
  await pals(a.page).getByRole('button', { name: 'Yopish' }).click()

  const b = await player(browser, { hash: `#dost=${code}`, size: [844, 390] })
  await pals(b.page).getByRole('button', { name: 'Yoqish va soʻrov yuborish' }).click()
  await expect(pals(b.page).getByText('javobi kutilmoqda')).toBeVisible()
  await more(a.page, 'Doʻstlar, yangilik: 1')
  await pals(a.page).getByRole('button', { name: 'Qabul qilish' }).click()
  for (const p of [a, b]) await expect(pals(p.page).getByText('garajda')).toBeVisible()

  await pals(b.page).getByRole('button', { name: /50 tanga sovgʻa yuborish/ }).click()
  await pals(a.page).getByRole('button', { name: /^Olish/ }).click()
  await until(a.page, (s) => s.coins === 550)
  await expect(pals(a.page).getByRole('button', { name: /^Olish/ })).toHaveCount(0)

  // Do'st yakka yurayotgan paytda chaqiriladi va bitta bosishda xonaga kiradi.
  await pals(b.page).getByRole('button', { name: 'Yopish' }).click()
  await b.page.getByRole('button', { name: 'Haydash' }).click()
  await expect(pals(a.page).getByText('yakka yuryapti')).toBeVisible({ timeout: 25_000 }) // holat yo'l yuklangach yuboriladi: ikki o'yin ochiq kompyuterda bu uzoqroq
  await pals(a.page).getByRole('button', { name: 'Chaqirish', exact: true }).click()
  await b.page.getByRole('alert').getByRole('button', { name: 'Qoʻshilish' }).click()
  await a.page.getByRole('checkbox', { name: /kompyuter raqib/ }).uncheck()
  await expect(b.page.locator('.crew li:visible')).toHaveCount(2)
  await a.page.getByRole('button', { name: 'Boshlash', exact: true }).click()
  for (const p of [a, b]) { await until(p.page, (s) => s.race && !s.menu); await drive(p.page) }
  for (const p of [a, b]) await until(p.page, (s) => s.race?.final)
  await a.page.getByRole('button', { name: 'Garaj' }).click()
  await more(a.page, /^Doʻstlar/)
  await expect(pals(a.page).getByText(/hisob (1:0|0:1)/)).toBeVisible()

  await pals(a.page).getByRole('button', { name: 'Boʻlimni oʻchirish' }).click()
  await pals(a.page).getByRole('button', { name: 'Oʻchirish', exact: true }).click()
  await expect(pals(a.page).getByRole('button', { name: 'Yoqish' })).toBeVisible()
  expect((await look(a.page)).link).toBe('idle')
  await b.page.getByRole('button', { name: 'Garaj' }).click()
  await more(b.page, 'Doʻstlar')
  await expect(pals(b.page).getByText(/Hali doʻst yoʻq/)).toBeVisible()
  expect([...a.problems, ...b.problems]).toEqual([])
})

test('toʻr raketasi: yoʻldan olinadi, Q tepadagi oynani ochadi, tanlangan raqibga uchadi', async ({ browser }) => {
  const { page, problems } = await player(browser)
  await more(page, 'Onlayn poyga')
  await page.getByRole('button', { name: 'Xona ochish' }).click()
  // Tasodifiy xaritaga ishonilmaydi: qum va neftda bot raketaning yonidan oʻtib ketadi.
  await page.locator('select[name=map]').selectOption('vodiy')
  await page.getByRole('button', { name: 'Boshlash', exact: true }).click()
  await until(page, (s) => s.race && !s.menu)
  await drive(page)
  await expect(page.locator('.shoot')).toBeHidden()
  await expect(page.locator('.shoot')).toBeVisible({ timeout: 60_000 })
  await page.keyboard.press('q')
  const aim = page.getByRole('group', { name: 'Kimga otamiz?' })
  await expect(aim).toBeVisible()
  await expect(aim.getByRole('button')).not.toHaveCount(0)
  await aim.locator('button:not(:disabled)').first().click()
  await expect(aim).toBeHidden()
  await expect(page.locator('.shoot')).toBeHidden()
  expect(problems).toEqual([])
  await page.context().close()
})
