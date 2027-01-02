import { expect, test } from '@playwright/test'
import { crash, game, more, open, openMenu, tab } from './helpers.ts'

test('ikkala pedal birga bosiladi, sirgʻalgan barmoq holatni buzmaydi', async ({ page }) => {
  await open(page)
  const cdp = await page.context().newCDPSession(page)
  const at = async (label: string) => {
    const b = (await page.getByRole('button', { name: label, exact: true }).boundingBox())!
    return { x: b.x + b.width / 2, y: b.y + b.height / 2 }
  }
  const gas = { ...(await at('Gaz')), id: 1 }
  const brake = { ...(await at('Tormoz')), id: 2 }
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', touchPoints: { x: number; y: number; id: number }[]) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const settle = () => page.waitForTimeout(120)

  await touch('touchStart', [gas]); await settle()
  expect(await game(page)).toMatchObject({ gas: true, brake: false })
  await touch('touchStart', [gas, brake]); await settle()
  expect(await game(page)).toMatchObject({ gas: true, brake: true })
  await touch('touchMove', [{ ...gas, x: gas.x - 220 }, brake]); await settle()
  expect(await game(page)).toMatchObject({ gas: true, brake: true })
  await touch('touchEnd', [gas]); await settle() // CDP: ro'yxatda ko'tarilgan barmoq beriladi
  expect(await game(page)).toMatchObject({ gas: false, brake: true })
  await touch('touchEnd', [brake]); await settle()
  // Nitro tugmasi gazni ham o'zi bosadi: bitta barmoq kifoya.
  const turbo = { ...(await at('Nitro')), id: 3 }
  await touch('touchStart', [turbo]); await settle()
  expect(await game(page)).toMatchObject({ turbo: true })
  await page.waitForFunction(() => window.__game.state.speed > 3 && window.__game.state.boost > 0.5)
  await touch('touchEnd', [turbo]); await settle()
  expect(await game(page)).toMatchObject({ turbo: false })
  expect(await game(page)).toMatchObject({ gas: false, brake: false })
  // Rul: barmoq ko'tarilmasdan chapdan o'ngga sirg'aladi.
  const left = { ...(await at('Chapga')), id: 4 }
  await touch('touchStart', [left]); await settle()
  await page.waitForFunction(() => window.__game.state.steer < 0)
  await touch('touchMove', [{ ...left, x: (await at('Oʻngga')).x }])
  await page.waitForFunction(() => window.__game.state.steer > 0)
  await touch('touchEnd', [left])
  await page.waitForFunction(() => window.__game.state.steer === 0)
})

test('telefon oʻlchamida pedallar ekranga sigʻadi va yoʻl surilmaydi', async ({ page }) => {
  await open(page)
  const { width, height } = page.viewportSize()!
  for (const name of ['Gaz', 'Tormoz', 'Nitro', 'Chapga', 'Oʻngga', 'Pauza']) {
    const b = (await page.getByRole('button', { name, exact: true }).first().boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(width)
    expect(b.y + b.height).toBeLessThanOrEqual(height)
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

test('haydash tugmalari dumaloq, kichik va hech narsaga tegmaydi', async ({ page }) => {
  await open(page)
  await page.evaluate(() => { document.querySelector<HTMLElement>('.shoot')!.hidden = false })
  await page.waitForTimeout(600) // raketa tugmasi kattalashib chiqadi
  for (const size of [{ width: 568, height: 320 }, { width: 640, height: 304 }, { width: 667, height: 375 }, { width: 844, height: 390 }, { width: 915, height: 412 }, { width: 1180, height: 820 }]) {
    await page.setViewportSize(size)
    const boxes = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.pedal, .shoot, .dash, .gauges, .gain')].map((e) => { const b = e.getBoundingClientRect(); return { name: e.className, x: b.x, y: b.y, w: b.width, h: b.height, round: getComputedStyle(e).borderRadius === '50%' } }))
    for (const [i, a] of boxes.entries()) {
      if (/pedal|shoot/.test(a.name)) {
        expect(a.round, a.name).toBe(true)
        expect(Math.abs(a.w - a.h), a.name).toBeLessThan(1)
        expect(a.w, a.name).toBeGreaterThanOrEqual(54)
        expect(a.w, a.name).toBeLessThanOrEqual(size.height > 520 ? 110 : 86)
      }
      for (const c of boxes.slice(i + 1)) expect(Math.min(a.x + a.w, c.x + c.w) - Math.max(a.x, c.x) > 0 && Math.min(a.y + a.h, c.y + c.h) - Math.max(a.y, c.y) > 0, `${size.width}: ${a.name} / ${c.name}`).toBe(false)
    }
  }
})

for (const [name, size] of [['yotiq', { width: 844, height: 390 }], ['kichik yotiq', { width: 667, height: 375 }], ['16:9', { width: 640, height: 360 }], ['uzun', { width: 915, height: 412 }], ['brauzer satri bilan', { width: 640, height: 304 }], ['oʻrta oyna', { width: 910, height: 680 }]] as const)
  test(`garaj ${name} ekranga sigʻadi, tugmalar ustma-ust tushmaydi`, async ({ page }) => {
    await page.setViewportSize(size)
    for (const coins of [1000, 0]) {
      await openMenu(page, { coins, stats: { metres: 18_400, finishes: 4, air: 2.4, speed: 163, flips: 12, cans: 31, coins: 34_000 }, done: { metres: 1, finishes: 1, coins: 1 }, gift: { day: 0, step: 2 } })
      if (!coins) { await tab(page, 'Mashinalar'); await page.getByRole('radio', { name: /Rockmule/ }).click(); await page.keyboard.press('Escape') }
      for (const name of ['kirgandagi holat', 'Mashinalar', 'Kuchaytirish', 'Tuning', 'Xaritalar', 'Vazifalar']) {
        if (name !== 'kirgandagi holat') await tab(page, name)
        const boxes = await page.evaluate(() => [...document.querySelectorAll('.menu header, .spec h2, .spec .why, .stats div, .menu .drive, .ticket, .short, .tabs button, .parts ul, .foot, .slots, .choices, .till, .cars, .tasks')]
          .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility === 'visible' && (e.textContent || e.className.includes('cars')))
          .map((e) => { const b = e.getBoundingClientRect(); return { name: e.className || e.textContent!.slice(0, 20), l: b.left, t: b.top, r: b.right, b: b.bottom } }))
        expect(await page.evaluate(() => [...document.querySelectorAll('.parts button, .choices button, .routes button, .tasks li, .tasks button > span, .tasks h3')].filter((b) => b.scrollWidth > b.clientWidth + 1 && !b.classList.contains('sr')).map((b) => b.textContent))).toEqual([])
        // Mukofot soni telefonda tab burchagidan chiqib turadi, lekin ekrandan chiqmasligi kerak.
        const badge = await page.locator('.tabs [data-tab="tasks"] em').boundingBox()
        if (badge) expect(badge.x + badge.width).toBeLessThanOrEqual(size.width)
        for (const [i, a] of boxes.entries()) {
          expect(a.l, a.name).toBeGreaterThanOrEqual(0)
          expect(a.t, a.name).toBeGreaterThanOrEqual(0)
          expect(a.r, a.name).toBeLessThanOrEqual(size.width + 0.5)
          expect(a.b, a.name).toBeLessThanOrEqual(size.height + 0.5)
          for (const c of boxes.slice(i + 1))
            expect(Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 1, `${name}: ${a.name} / ${c.name}`).toBe(false)
        }
      }
    }
  })

for (const [name, size] of [['yotiq', { width: 844, height: 390 }], ['kichik yotiq', { width: 667, height: 375 }], ['16:9', { width: 640, height: 360 }], ['uzun', { width: 915, height: 412 }], ['planshet', { width: 1180, height: 820 }]] as const)
  test(`olmosli narxlar va tasdiq oynasi ${name} ekranga sigʻadi, uch tilda`, async ({ page }) => {
    await page.setViewportSize(size)
    for (const lang of ['uz', 'ru', 'en']) {
      await page.addInitScript((l) => localStorage.setItem('sr:lang', l), lang)
      await openMenu(page, { v: 2, coins: 11_420, gems: 90, level: 3, cars: { cityCoupe: [6, 8, 9, 7, 6] } })
      const tight = () => page.evaluate(() => [...document.querySelectorAll('.parts button, .choices button, .fit, .till p, .swap button, .swap dl div, .swap .rate')]
        .filter((e) => e.getClientRects().length && (e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 2)).map((e) => e.textContent))
      await page.locator('#tab-parts').click()
      expect(await tight(), `${lang}: kuchaytirish`).toEqual([])
      await page.locator('#tab-looks').click()
      await page.locator('[data-group="kits"]').click()
      await page.locator('[data-kit="poyga"]').click()
      const fit = page.locator('.fit')
      await expect(page.locator('.till .cost .gem')).toBeVisible()
      const bar = (await fit.boundingBox())!
      expect(bar.x + bar.width, lang).toBeLessThanOrEqual(size.width + 0.5)
      expect(await tight(), `${lang}: toʻplamlar`).toEqual([])
      await fit.click()
      await expect(page.locator('.swap')).toBeVisible()
      await page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getTiming().iterations !== Infinity).map((a) => a.finished.catch(() => null)))) // panel sirgʻalib chiqadi
      expect(await tight(), `${lang}: tasdiq`).toEqual([])
      for (const b of await page.locator('.swap button').all()) {
        const r = (await b.boundingBox())!
        expect(r.height).toBeGreaterThanOrEqual(44)
        expect(r.x).toBeGreaterThanOrEqual(0)
        expect(r.x + r.width).toBeLessThanOrEqual(size.width)
        expect(r.y + r.height, lang).toBeLessThanOrEqual(size.height)
      }
      await page.locator('.swap [data-swap="no"]').click()
      await expect(page.locator('.swap')).toBeHidden()
    }
  })

for (const [name, size] of [['yotiq', { width: 844, height: 390 }], ['kichik yotiq', { width: 667, height: 375 }], ['16:9', { width: 640, height: 360 }], ['uzun', { width: 915, height: 412 }]] as const)
  test(`yangi oynalar ${name} ekranga sigʻadi`, async ({ page }) => {
    await page.setViewportSize(size)
    /** Ko'rinib turgan tugmalardan qaysi biri ekrandan yoki oynasidan chiqib ketgan yoki yozuvi o'ziga sig'magan. */
    const lost = (sel: string) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).filter((e) => {
      const b = e.getBoundingClientRect()
      const box = e.closest('.modal > div, .sheet > div')?.getBoundingClientRect() ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
      return b.left < box.left - 0.5 || b.top < box.top - 0.5 || b.right > box.right + 0.5 || b.bottom > box.bottom + 0.5 || b.height < 34 || e.scrollHeight > e.clientHeight + 2 || e.scrollWidth > e.clientWidth + 1
    }).map((e) => e.textContent || e.tagName), sel)
    await openMenu(page)
    await more(page, 'Oʻyin haqida')
    await expect(page.getByText('Mashinalar hayotdagilardan ilhomlangan')).toBeVisible()
    await page.getByRole('button', { name: 'Yopish' }).click()
    await more(page, 'Doʻstlar')
    expect(await lost('.sheet button')).toEqual([])
    await page.getByRole('button', { name: 'Yopish' }).click()
    await more(page, /Kunlik trassa/)
    expect(await lost('.sheet button, .sheet input:not([type=checkbox])')).toEqual([])
    await page.getByRole('button', { name: 'Koʻrish', exact: true }).click()
    await expect(page.getByRole('checkbox', { name: 'Natijam reytingga yuborilsin' })).toBeVisible()
    expect(await lost('.sheet button')).toEqual([])
    await page.getByRole('button', { name: 'Orqaga' }).click()
    await page.getByRole('button', { name: 'Trassaga chiqish' }).click()
    await page.waitForFunction(() => window.__game.garage === 0 && window.__game.state.tick > 200)
    // Eng ko'p tugmali holat: rekord ham, davom etish ham bor.
    await page.evaluate(() => { Object.assign(window.__game.sim, { checkpoint: 3 }); window.__game.state.distance = 1020 })
    await crash(page)
    await expect(page.getByRole('button', { name: /1 000 m dan davom etish/ })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Doʻstni chaqirish' })).toBeVisible()
    expect(await lost('.modal button')).toEqual([])
    await page.getByRole('button', { name: 'Takror koʻrish' }).click()
    await page.getByRole('button', { name: 'Soat va ob-havo' }).click()
    expect(await lost('.film button, .film input')).toEqual([])
    await page.getByRole('button', { name: 'Rasmga olish' }).click()
    await expect(page.getByRole('img', { name: 'Olingan rasm' })).toBeVisible()
    expect(await lost('.print a, .print button')).toEqual([])
  })

test('grafika darajasi yoki ekran oʻlchami oʻzgarsa, tasvir qoraymaydi: oʻlcham kadr bilan birga almashadi', async ({ page }) => {
  await open(page, '?drive&q=medium')
  const change = (how: 'grafika' | 'ekran') => page.evaluate(async (how) => {
    const canvas = document.querySelector<HTMLCanvasElement>('#view')!
    const view = (window as any).__game.view
    /** Tuval qachon tozalangani: chizish ichidami yoki undan tashqarida. */
    let drawing = false
    const outside: number[] = [], sizes: number[] = []
    const [render, size] = [view.render, view.renderer.setSize]
    view.render = function (...a: unknown[]) { drawing = true; try { return render.apply(this, a) } finally { drawing = false } }
    view.renderer.setSize = function (...a: unknown[]) { (drawing ? sizes : outside).push(1); return size.apply(this, a) }
    if (how === 'grafika') view.setQuality('low'); else canvas.style.height = '70%'
    const from = canvas.width * canvas.height
    for (let i = 0; i < 200 && canvas.width * canvas.height === from; i++) await new Promise(requestAnimationFrame)
    view.render = render; view.renderer.setSize = size
    return { outside: outside.length, inside: sizes.length > 0, changed: canvas.width * canvas.height !== from }
  }, how)
  expect(await change('grafika')).toEqual({ outside: 0, inside: true, changed: true })
  expect(await change('ekran')).toEqual({ outside: 0, inside: true, changed: true })
})

test('telefon tik ushlansa oʻyin yopiladi va pauza boʻladi, yotqizilsa davom etadi', async ({ page }) => {
  await open(page)
  const cover = page.getByRole('button', { name: /Telefonni yotqizing/ })
  await expect(cover).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(cover).toBeVisible()
  expect(await cover.evaluate((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height] })).toEqual([0, 0, 390, 844])
  await expect.poll(() => page.evaluate(() => window.__game.paused)).toBe(true)
  await page.setViewportSize({ width: 844, height: 390 })
  await expect(cover).toBeHidden()
  await page.getByRole('button', { name: 'Davom etish' }).click()
  expect(await page.evaluate(() => window.__game.paused)).toBe(false)
})

test('kamera, ob-havo va kun vaqti yoʻlning oʻzida almashadi: gaz bosib turilganda ham, tanlov saqlanadi', async ({ page }) => {
  await open(page)
  const button = (name: RegExp) => page.locator('.eyes').getByRole('button', { name })
  const saved = (key: string) => page.evaluate((k) => localStorage.getItem('sr:' + k), key)
  // Barmoq bilan bosiladigan kattalikda va pedallarga tegmaydi.
  const pedals = await page.locator('.pedal').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()))
  for (const b of await page.locator('.eyes > button').all()) {
    const r = (await b.boundingBox())!
    expect(Math.min(r.width, r.height)).toBeGreaterThanOrEqual(44)
    for (const p of pedals) expect(r.x + r.width <= p.left || r.x >= p.right || r.y + r.height <= p.top || r.y >= p.bottom).toBe(true)
  }
  const cdp = await page.context().newCDPSession(page)
  const at = async (l: ReturnType<typeof button>, id: number) => { const r = (await l.boundingBox())!; return { x: r.x + r.width / 2, y: r.y + r.height / 2, id } }
  const gas = await at(page.getByRole('button', { name: 'Gaz', exact: true }), 1)
  const camera = await at(button(/^Kamera/), 2)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [gas, camera] })
  await expect(button(/^Kamera: 3D/)).toBeVisible()
  expect(await page.evaluate(() => window.__game.input.gas)).toBe(true)
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [camera] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [gas] })
  expect(await saved('camera')).toBe('solid')

  await button(/^Ob-havo/).click()
  const list = page.getByRole('radiogroup', { name: 'Ob-havo' })
  await expect(list.getByRole('radio')).toHaveCount(13)
  await list.getByRole('radio', { name: 'Qor', exact: true }).click()
  await expect(list).toBeHidden()
  await button(/^Kun vaqti/).click()
  await expect(button(/^Kun vaqti: Tong/)).toBeVisible()
  await button(/^Kun vaqti/).click()
  await expect(button(/^Kun vaqti: Kunduz/)).toBeVisible()
  expect(await saved('weather')).toBe('snow day')
  // Sozlamalarda takrori qolmagan.
  await page.getByRole('button', { name: 'Pauza' }).click()
  await page.getByRole('button', { name: 'Sozlash' }).click()
  await expect(page.locator('.tuning select')).toHaveCount(1)
})

test('telefonda boshqaruv oynasi ekrandagi tugmalarni koʻrsatadi, menyu ochilganda orqadagi boʻlim yoʻqolmaydi', async ({ page }) => {
  await openMenu(page)
  await page.getByRole('tab', { name: 'Xaritalar' }).click()
  await page.locator('.burger').click()
  await expect(page.locator('.routes .lane')).toBeVisible()
  await page.locator('.more [data-a="info"]').click()
  const keys = page.locator('.info kbd')
  await expect(keys.first()).toBeVisible()
  expect((await keys.allTextContents()).join('')).toBe('')
})

test('kirganda ekran ochiq: garaj, pauza va natija pastdagi menyuda turadi', async ({ page }) => {
  await openMenu(page)
  const low = (sel: string) => page.locator(sel).evaluate((e) => e.getBoundingClientRect().top / innerHeight)
  // Garajda faqat nomi va pastki qator: ro'yxat «Mashinalar» bosilganda ochiladi va yana bosilsa yopiladi.
  const cars = page.getByRole('tab', { name: 'Mashinalar' })
  await expect(page.locator('.stats')).toBeHidden()
  await expect(page.getByRole('tabpanel')).toHaveCount(0)
  expect(await low('.dock')).toBeGreaterThan(0.8)
  await cars.click()
  await expect(page.locator('.stats')).toBeVisible()
  await expect(cars).toHaveAttribute('aria-expanded', 'true')
  await cars.click()
  await expect(page.locator('.stats')).toBeHidden()
  // Boshqa bo'limdan qaytganda ham mashina ochiq turadi.
  await tab(page, 'Xaritalar')
  await page.getByRole('button', { name: 'Garajga qaytish' }).click()
  await expect(page.getByRole('tabpanel')).toHaveCount(0)

  await page.getByRole('button', { name: 'Haydash' }).click()
  await page.waitForFunction(() => window.__game.garage === 0 && !window.__game.inMenu)
  await page.keyboard.press('Escape')
  await expect(page.getByRole('heading', { name: 'Pauza' })).toBeVisible()
  await page.waitForTimeout(500)
  expect(await low('.modal > div')).toBeGreaterThan(0.5)
  await page.getByRole('button', { name: 'Davom etish' }).click()
  await crash(page)
  await page.waitForTimeout(500)
  expect(await low('.modal > div')).toBeGreaterThan(0.5)
  const cut = await page.locator('.modal button').evaluateAll((all) => all.filter((b) => b.getClientRects().length && (b.scrollWidth > b.clientWidth + 1 || b.getBoundingClientRect().right > innerWidth || b.getBoundingClientRect().bottom > innerHeight)).map((b) => b.textContent))
  expect(cut).toEqual([])
})
