import { fileURLToPath } from 'node:url'
import { dailyCourse } from '@sr/content'
import { expect, test, type Page } from '@playwright/test'
import { crash, more, open, openMenu, saved } from './helpers.ts'

const drive = { name: 'Haydash', exact: true } as const

const root = '/@fs/' + fileURLToPath(new URL('../packages', import.meta.url)).replace(/\\/g, '/')

/** Do'stning yurishi: bot `seconds` soniya haydaydi. Fizika faqat brauzerda ochiladi, shuning uchun hisob sahifada. */
async function friend(page: Page, seconds: number): Promise<{ code: string; metres: number }> {
  await page.goto('/')
  return page.evaluate(async ({ root, seconds }) => {
    const { botInput, encodeReplay, generateTrack, Recorder, Simulation }: typeof import('../packages/sim/src/index.ts') = await import(/* @vite-ignore */ `${root}/sim/src/index.ts`)
    const { CARS, ROUTES }: typeof import('../packages/content/src/index.ts') = await import(/* @vite-ignore */ `${root}/content/src/index.ts`)
    const [r] = ROUTES
    const track = generateTrack(r.seed, r.length, r.hard, r.id)
    const sim = new Simulation({ track, car: CARS.offroad })
    const rec = new Recorder(track, CARS.offroad)
    while (sim.state.time < seconds) {
      const input = botInput(sim)
      rec.push(input)
      sim.step(input)
    }
    return { code: encodeReplay(rec.finish(), sim.state.distance), metres: Math.floor(sim.state.distance) }
  }, { root, seconds })
}

/** Mashinani yo'lning shu metriga ko'chiradi: butun yo'lni haydash uzoq davom etardi. */
const moveTo = (page: Page, metres: number) => page.evaluate((metres) => {
  const { sim } = window.__game
  const from = sim.state.chassis.x
  const to = sim.track.startX + metres
  // Hamma qismi birga ko'chadi: gupchagi joyida qolsa, prujina mashinani orqaga otadi.
  sim.world.bodies.forEach((body) => {
    if (!body.isDynamic()) return
    const p = body.translation()
    body.setTranslation({ x: p.x + to - from, y: p.y + sim.track.heightAt(to) - sim.track.heightAt(from) + 0.5 }, true)
  })
}, metres)

for (const again of [false, true]) test(`marraga yetgan yurish rekord boʻladi: ${again ? 'nazorat nuqtasidan davom etib' : 'boshidan'}`, async ({ page }) => {
  const problems = await openMenu(page, { best: { vodiy: 1700 } })
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0)
  const metres = page.locator('[data-t="distance"]')
  const best = page.locator('[data-t="best"]')
  await expect(best).toHaveText(/^1\s700$/)
  if (again) {
    await moveTo(page, 1900)
    await page.waitForFunction(() => window.__game.sim.checkpointAt === 1500)
    // Eski rekorddan o'tib ketgan yurishda yonidagi son ham birga o'sadi.
    await expect(best).toHaveText(/^1\s9\d\d$/)
    await crash(page)
    expect((await saved(page)).best.vodiy).toBeGreaterThanOrEqual(1900)
    await page.getByRole('button', { name: /^1\s500 m dan davom etish$/ }).click()
    await page.waitForFunction(() => window.__game.state.status === 'running')
    // Hisob mashina turgan joydan ketadi, yiqilgan joyidan emas.
    await expect(metres).toHaveText(/^1\s?5\d\d$/)
    await expect(best).toHaveText(/^1\s9\d\d$/)
  }
  await moveTo(page, 3001)
  await page.getByRole('heading', { name: 'Marraga yetdingiz' }).waitFor()
  await expect(page.getByText('Yangi rekord.')).toBeVisible()
  await expect(best).toHaveText(/^3\s000$/)
  expect((await saved(page)).best.vodiy).toBe(3000)
  // Marra yulduzi: natijada yonadi, mukofoti hamyonga tushadi, xarita kartasida ham turadi.
  await expect(page.locator('.result .goals .on').first()).toContainText('Marra')
  await expect(page.getByText(/Yulduz mukofoti: \+[\d\s]+ tanga/)).toBeVisible()
  expect((await saved(page)).stars.vodiy & 1).toBe(1)
  await page.getByRole('button', { name: 'Garaj' }).click()
  await page.waitForFunction(() => window.__game.inMenu)
  await expect(page.locator('.ticket small')).toHaveText(/^Rekord 3\s000 \/ 3\s000 m$/)
  expect(problems).toEqual([])
})

test('agʻdarilsa bir marta tekin davom etiladi, keyin reklama joyi chiqadi, tanga ikki marta yozilmaydi', async ({ page }) => {
  const problems = await openMenu(page, { coins: 100 })
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0)
  await moveTo(page, 520)
  await page.waitForFunction(() => window.__game.state.distance > 510)
  await crash(page)
  const first = await page.evaluate(() => window.__game.state.coins)
  expect((await saved(page)).coins).toBe(100 + first)
  await page.getByRole('button', { name: '500 m dan davom etish' }).click()
  await page.waitForFunction(() => window.__game.state.status === 'running' && window.__game.state.cabin === 100)
  await crash(page)
  await expect(page.getByRole('button', { name: /avom etish/ })).toBeHidden()
  // Reklama beruvchi yo'q: joy bo'sh, tugma sababini aytadi, yurish davom etmaydi. «Yo'q, rahmat» tugmasi yo'q.
  const slot = page.getByRole('region', { name: 'Reklama' })
  await expect(slot).toBeVisible()
  await expect(slot).toHaveText('')
  await page.getByRole('button', { name: 'Reklama' }).click()
  await expect(slot).toHaveText('Hozircha reklama yoʻq')
  await expect(page.getByRole('button', { name: 'Garaj' })).toBeVisible()
  await expect(page.getByText(/rahmat/)).toHaveCount(0)
  expect(await page.evaluate(() => window.__game.state.status)).toBe('crashed')
  const second = await page.evaluate(() => window.__game.state.coins)
  expect((await saved(page)).coins).toBe(100 + second)
  expect(problems).toEqual([])
})

test('rekorddan keyin arvoh yuradi, sozlashda oʻchiriladi', async ({ page }) => {
  const problems = await open(page)
  expect(await page.evaluate(() => window.__game.ghost)).toBeNull()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.distance > 25)
  await page.keyboard.up('ArrowRight')
  await crash(page)
  await expect(page.getByText('Yangi rekord')).toBeVisible()
  await page.getByRole('dialog').getByRole('button', { name: 'Qayta start' }).click()
  await page.waitForFunction(() => (window.__game.ghost?.next.v[0] ?? 0) > 8)
  await expect(page.locator('.gap')).toHaveText(/\d/)
  await page.keyboard.press('Escape')
  await page.getByRole('dialog').getByRole('button', { name: 'Sozlash' }).click()
  await page.getByRole('checkbox', { name: 'Arvoh mashina' }).uncheck()
  expect(await page.evaluate(() => window.__game.ghost)).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('sr:ghost'))).toBe('off')
  expect(problems).toEqual([])
})

test('doʻst havolasi: taklif chiqadi, uning arvohi yuradi, natija solishtiriladi', async ({ page }) => {
  const { code, metres } = await friend(page, 12)
  await page.goto('/?intro=0#arvoh=' + code)
  await expect(page.getByRole('heading', { name: 'Doʻstingiz sizni chaqirdi' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByText(`Rockmule bilan ${metres} m yurgan`)).toBeVisible()
  expect(page.url()).not.toContain('arvoh')
  await page.getByRole('button', { name: 'Bellashish', exact: true }).click()
  await page.waitForFunction(() => (window.__game.ghost?.next.v[0] ?? 0) > 3)
  await crash(page)
  await expect(page.getByText(/Doʻstingiz sizdan \d+ m uzoqroq yurgan/)).toBeVisible()
})

test('notoʻgʻri kod sababini aytadi, toʻgʻrisi havolasiz ham ochiladi', async ({ page }) => {
  const { code } = await friend(page, 4)
  await openMenu(page)
  await more(page, /Kunlik trassa/)
  const field = page.getByLabel('Doʻstingiz yuborgan havola yoki kod')
  await field.fill(code.slice(0, -4))
  await page.getByRole('button', { name: 'Ochish' }).click()
  await expect(page.getByRole('alert')).toContainText('Kod ochilmadi')
  await field.fill(`Mendan oʻtib koʻr: ${code}`)
  await field.press('Enter')
  await expect(page.getByRole('heading', { name: 'Doʻstingiz sizni chaqirdi' })).toBeVisible()
})

test('kunlik trassa: hammaga bir xil mashina, garajga qaytganda oʻz mashinasi', async ({ page }) => {
  const today = dailyCourse(Date.now())
  await openMenu(page)
  await more(page, /Kunlik trassa/)
  await page.getByRole('button', { name: 'Trassaga chiqish' }).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 5)
  expect(await page.evaluate(() => { const g = window.__game; return { id: g.course.id, car: g.car, map: g.sim.track.map, seed: g.sim.track.seed } }))
    .toEqual({ id: `kun:${today.day}`, car: today.car, map: today.map, seed: today.seed })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: '' }).getByRole('button', { name: 'Garaj' }).click()
  await expect(page.getByRole('heading', { name: 'Dashling' })).toBeVisible()
  expect(await page.evaluate(() => window.__game.car)).toBe('cityCoupe')
  expect((await saved(page)).cars ?? {}).not.toHaveProperty(today.car === 'cityCoupe' ? 'yoq' : today.car)
})

test('kunlik trassa kuniga besh marta: qayta start ham sanaladi, tugagach ertagacha yopiladi', async ({ page }) => {
  const { day } = dailyCourse(Date.now())
  const { code } = await friend(page, 4)
  const problems = await openMenu(page, { daily: { day, runs: 3 } })
  const runs = async () => (await saved(page)).daily.runs
  const tick = () => page.evaluate(() => window.__game.state.tick)
  await page.locator('.burger').click()
  await expect(page.locator('.today .on')).toHaveCount(2)
  await more(page, /Kunlik trassa.*2\/5/)
  await expect(page.getByRole('dialog').getByText('2/5')).toBeVisible()
  await page.getByRole('button', { name: 'Trassaga chiqish' }).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 60)
  expect(await runs()).toBe(4)
  // Tasodifan bosilgan R urinishni yemaydi: avval pauza, qolgani o'sha yerda yozilgan.
  await page.keyboard.press('KeyR')
  await expect(page.getByRole('button', { name: 'Qayta start 1/5' })).toBeVisible()
  expect(await runs()).toBe(4)
  const before = await tick()
  await page.keyboard.press('KeyR')
  await expect.poll(tick).toBeLessThan(before)
  expect(await runs()).toBe(5)
  await crash(page)
  await expect(page.getByText('Bugungi urinishlar tugadi, yangi trassa ertaga.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Qayta start' })).toHaveCount(0)
  // Ag'darilgandan keyin davom etish — o'sha urinishning o'zi.
  await page.getByRole('button', { name: /avom etish/ }).click()
  await page.waitForFunction(() => window.__game.state.status === 'running')
  expect(await runs()).toBe(5)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Qayta start' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Garaj' }).click()
  await page.waitForFunction(() => window.__game.inMenu)
  await more(page, /Kunlik trassa.*0\/5/)
  await expect(page.getByRole('button', { name: 'Ertaga ochiladi' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Trassaga chiqish' })).toHaveCount(0)
  // Boshqa yo'ldagi do'st bilan bellashish va oddiy yurish yopilmaydi.
  await page.getByLabel('Doʻstingiz yuborgan havola yoki kod').fill(code)
  await page.getByRole('button', { name: 'Ochish' }).click()
  await expect(page.getByRole('button', { name: 'Bellashish', exact: true })).toBeEnabled()
  await page.getByRole('button', { name: 'Bellashish', exact: true }).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 60)
  const free = await tick()
  await page.keyboard.press('KeyR')
  await expect.poll(tick).toBeLessThan(free)
  expect(await runs()).toBe(5)
  expect(problems).toEqual([])
})

test('takror: lenta haqiqiy yurish bilan bir xil, surilganda toʻxtaydi, orqaga qaytsa natija turadi', async ({ page }) => {
  const problems = await open(page)
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => window.__game.state.distance > 40)
  const mid = await page.evaluate(() => ({ at: window.__game.tape.length - 1, x: window.__game.state.chassis.x, tick: window.__game.state.tick }))
  await page.keyboard.up('ArrowRight')
  await crash(page)
  await page.getByRole('button', { name: 'Takror koʻrish' }).click()
  await page.waitForFunction(() => window.__game.film.playing && window.__game.film.at > 20)
  const slider = page.getByRole('slider', { name: 'Lentadagi vaqt' })
  await slider.fill(String(mid.at))
  await expect(page.getByRole('button', { name: 'Yurgizish' })).toBeVisible()
  // Lenta keyingi chizilgan kadrda suriladi.
  await page.waitForFunction((at) => Math.abs(window.__game.tape.state.tick - at) <= 2, mid.tick, { timeout: 5000 }).catch(() => {})
  const seen = await page.evaluate(() => ({ x: window.__game.tape.state.chassis.x, tick: window.__game.tape.state.tick }))
  expect(Math.abs(seen.tick - mid.tick)).toBeLessThanOrEqual(2)
  expect(Math.abs(seen.x - mid.x)).toBeLessThan(0.4)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Agʻdarildingiz' })).toBeVisible()
  expect(problems).toEqual([])
})

test('foto: soat va ob-havo almashadi, rasm olinadi, keyin yurish davom etadi', async ({ page }) => {
  const problems = await open(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Foto va takror' }).click()
  await page.getByRole('radio', { name: 'Tun' }).click()
  await page.getByRole('radio', { name: 'Qor', exact: true }).click()
  await page.getByRole('button', { name: 'Rasmga olish' }).click()
  const picture = page.getByRole('img', { name: 'Olingan rasm' })
  await expect(picture).toBeVisible()
  // Rasm bo'sh emas: turli ranglar bor va eni 1920.
  const look = await picture.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const c = new OffscreenCanvas(32, 18)
    const g = c.getContext('2d')!
    g.drawImage(img, 0, 0, 32, 18)
    return { width: img.naturalWidth, colors: new Set(new Uint32Array(g.getImageData(0, 0, 32, 18).data.buffer)).size }
  })
  expect(look.width).toBe(1920)
  expect(look.colors).toBeGreaterThan(60)
  await page.getByRole('button', { name: 'Yopish' }).last().click()
  await page.getByRole('button', { name: 'Orqaga', exact: true }).click()
  const tick = await page.evaluate(() => window.__game.state.tick)
  await page.getByRole('button', { name: 'Davom etish' }).click()
  await page.waitForFunction((t) => window.__game.state.tick > t + 20, tick)
  expect(problems).toEqual([])
})
