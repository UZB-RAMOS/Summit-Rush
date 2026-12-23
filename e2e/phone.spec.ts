import { expect, test } from '@playwright/test'
import { crash, game, open, openMenu, tab } from './helpers.ts'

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
  expect(await game(page)).toMatchObject({ gas: false, brake: false })
})

test('telefon oʻlchamida pedallar ekranga sigʻadi va yoʻl surilmaydi', async ({ page }) => {
  await open(page)
  const { width, height } = page.viewportSize()!
  for (const name of ['Gaz', 'Tormoz', 'Pauza', 'Qayta start']) {
    const b = (await page.getByRole('button', { name, exact: true }).first().boundingBox())!
    expect(b.x).toBeGreaterThanOrEqual(0)
    expect(b.y).toBeGreaterThanOrEqual(0)
    expect(b.x + b.width).toBeLessThanOrEqual(width)
    expect(b.y + b.height).toBeLessThanOrEqual(height)
    expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
})

for (const [name, size] of [['yotiq', { width: 844, height: 390 }], ['kichik yotiq', { width: 667, height: 375 }], ['tik', { width: 390, height: 844 }], ['kichik tik', { width: 360, height: 640 }], ['oʻrta oyna', { width: 910, height: 680 }]] as const)
  test(`garaj ${name} ekranga sigʻadi, tugmalar ustma-ust tushmaydi`, async ({ page }) => {
    await page.setViewportSize(size)
    for (const coins of [1000, 0]) {
      await openMenu(page, { coins })
      if (!coins) await page.getByRole('radio', { name: /Toychoq Burgut/ }).click()
      for (const name of ['Mashinalar', 'Kuchaytirish', 'Tuning', 'Xaritalar', 'Vazifalar']) {
        await tab(page, name)
        const boxes = await page.evaluate(() => [...document.querySelectorAll('.menu header, .spec h2, .spec .facts, .stats div, .menu .drive, .ticket, .short, .tabs button, .parts button, .slots, .choices, .fit, .cars, .tasks')]
          .filter((e) => e.getClientRects().length && (e.textContent || e.className.includes('cars')))
          .map((e) => { const b = e.getBoundingClientRect(); return { name: e.className || e.textContent!.slice(0, 20), l: b.left, t: b.top, r: b.right, b: b.bottom } }))
        expect(await page.evaluate(() => [...document.querySelectorAll('.parts button, .choices button, .routes button, .tasks > div')].filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent))).toEqual([])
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

for (const [name, size] of [['yotiq', { width: 844, height: 390 }], ['kichik yotiq', { width: 667, height: 375 }], ['tik', { width: 390, height: 844 }], ['kichik tik', { width: 360, height: 640 }]] as const)
  test(`yangi oynalar ${name} ekranga sigʻadi`, async ({ page }) => {
    await page.setViewportSize(size)
    /** Ko'rinib turgan tugmalardan qaysi biri ekrandan yoki oynasidan chiqib ketgan. */
    const lost = (sel: string) => page.evaluate((s) => [...document.querySelectorAll(s)].filter((e) => e.getClientRects().length).filter((e) => {
      const b = e.getBoundingClientRect()
      const box = e.closest('.modal > div, .sheet > div')?.getBoundingClientRect() ?? { left: 0, top: 0, right: innerWidth, bottom: innerHeight }
      return b.left < box.left - 0.5 || b.top < box.top - 0.5 || b.right > box.right + 0.5 || b.bottom > box.bottom + 0.5 || b.height < 34
    }).map((e) => e.textContent || e.tagName), sel)
    await openMenu(page)
    await page.getByRole('button', { name: 'Oʻyin haqida' }).click()
    await expect(page.getByText('Mashinalar hayotdagilardan ilhomlangan')).toBeVisible()
    await page.getByRole('button', { name: 'Yopish' }).click()
    await page.getByRole('button', { name: 'Doʻstlar' }).click()
    expect(await lost('.sheet button')).toEqual([])
    await page.getByRole('button', { name: 'Yopish' }).click()
    await page.getByRole('button', { name: /Kunlik trassa/ }).click()
    expect(await lost('.sheet button, .sheet input:not([type=checkbox])')).toEqual([])
    await page.getByRole('button', { name: 'Koʻrish' }).click()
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
