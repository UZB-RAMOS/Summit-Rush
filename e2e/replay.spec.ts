import { fileURLToPath } from 'node:url'
import { dailyCourse } from '@sr/content'
import { expect, test, type Page } from '@playwright/test'
import { crash, open, openMenu, saved } from './helpers.ts'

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

test('nazorat nuqtasidan bir marta davom etiladi, tanga ikki marta yozilmaydi', async ({ page }) => {
  const problems = await openMenu(page, { coins: 100 })
  await page.getByRole('button', drive).click()
  await page.waitForFunction(() => window.__game.garage === 0)
  // Mashina 500 m chizig'idan o'tkaziladi: butun yo'lni haydash uzoq davom etardi.
  await page.evaluate(() => {
    const { sim } = window.__game
    const x = sim.track.startX + 520
    for (const body of [sim.vehicle.chassis, sim.vehicle.wheels.front.body, sim.vehicle.wheels.rear.body]) {
      const p = body.translation()
      body.setTranslation({ x: p.x + x, y: p.y + sim.track.heightAt(x) - sim.track.heightAt(0) + 1.5 }, true)
    }
  })
  await page.waitForFunction(() => window.__game.state.distance > 510)
  await crash(page)
  const first = await page.evaluate(() => window.__game.state.coins)
  expect((await saved(page)).coins).toBe(100 + first)
  await page.getByRole('button', { name: '500 m dan davom etish' }).click()
  await page.waitForFunction(() => window.__game.state.status === 'running' && window.__game.state.cabin === 100)
  expect(await page.evaluate(() => window.__game.state.distance)).toBeGreaterThan(510)
  await crash(page)
  await expect(page.getByRole('button', { name: /dan davom etish/ })).toBeHidden()
  await expect(page.getByText('rekord birinchi toʻxtashgacha hisoblandi')).toBeVisible()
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
  await expect(page.getByText(/arvohdan \d+ m orqada/)).toBeVisible()
  await page.getByRole('button', { name: 'Sozlash' }).first().click()
  await page.getByRole('checkbox', { name: 'Arvoh mashina' }).uncheck()
  expect(await page.evaluate(() => window.__game.ghost)).toBeNull()
  expect(await page.evaluate(() => localStorage.getItem('sr:ghost'))).toBe('off')
  expect(problems).toEqual([])
})

test('doʻst havolasi: taklif chiqadi, uning arvohi yuradi, natija solishtiriladi', async ({ page }) => {
  const { code, metres } = await friend(page, 12)
  await page.goto('/?intro=0#arvoh=' + code)
  await expect(page.getByRole('heading', { name: 'Doʻstingiz sizni chaqirdi' })).toBeVisible()
  await expect(page.getByText(`Toychoq Burgut bilan ${metres} m yurgan`)).toBeVisible()
  expect(page.url()).not.toContain('arvoh')
  await page.getByRole('button', { name: 'Bellashish', exact: true }).click()
  await page.waitForFunction(() => (window.__game.ghost?.next.v[0] ?? 0) > 3)
  await crash(page)
  await expect(page.getByText(/Doʻstingiz sizdan \d+ m uzoqroq yurgan/)).toBeVisible()
})

test('notoʻgʻri kod sababini aytadi, toʻgʻrisi havolasiz ham ochiladi', async ({ page }) => {
  const { code } = await friend(page, 4)
  await openMenu(page)
  await page.getByRole('button', { name: /Kunlik trassa/ }).click()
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
  await page.getByRole('button', { name: /Kunlik trassa/ }).click()
  await page.getByRole('button', { name: 'Trassaga chiqish' }).click()
  await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 5)
  expect(await page.evaluate(() => { const g = window.__game; return { id: g.course.id, car: g.car, map: g.sim.track.map, seed: g.sim.track.seed } }))
    .toEqual({ id: `kun:${today.day}`, car: today.car, map: today.map, seed: today.seed })
  await page.keyboard.press('Escape')
  await page.getByRole('dialog', { name: '' }).getByRole('button', { name: 'Garaj' }).click()
  await expect(page.getByRole('heading', { name: 'Shevar Uchqun' })).toBeVisible()
  expect(await page.evaluate(() => window.__game.car)).toBe('cityCoupe')
  expect((await saved(page)).cars ?? {}).not.toHaveProperty(today.car === 'cityCoupe' ? 'yoq' : today.car)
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
  const seen = await page.evaluate(() => ({ x: window.__game.tape.state.chassis.x, tick: window.__game.tape.state.tick }))
  expect(Math.abs(seen.tick - mid.tick)).toBeLessThanOrEqual(2)
  expect(Math.abs(seen.x - mid.x)).toBeLessThan(0.4)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Kabina sindi' })).toBeVisible()
  expect(problems).toEqual([])
})

test('foto: soat va ob-havo almashadi, rasm olinadi, keyin yurish davom etadi', async ({ page }) => {
  const problems = await open(page)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Foto va takror' }).click()
  await page.getByRole('radio', { name: 'Tun' }).click()
  await page.getByRole('radio', { name: 'Qor' }).click()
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
