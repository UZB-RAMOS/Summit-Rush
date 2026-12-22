import { expect, test } from '@playwright/test'
import { game, open, openMenu } from './helpers.ts'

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
      if (!coins) await page.getByRole('radio', { name: /Velkor Off-road/ }).click()
      const boxes = await page.evaluate(() => [...document.querySelectorAll('.menu header, .spec h2, .spec .facts, .parts button, .stats div, .routes button, .menu .drive, .short, .cars')]
        .filter((e) => e.getClientRects().length && (e.textContent || e.className === 'cars'))
        .map((e) => { const b = e.getBoundingClientRect(); return { name: e.className || e.textContent!.slice(0, 20), l: b.left, t: b.top, r: b.right, b: b.bottom } }))
      expect(await page.evaluate(() => [...document.querySelectorAll('.parts button')].every((b) => b.scrollWidth <= b.clientWidth + 1))).toBe(true)
      for (const [i, a] of boxes.entries()) {
        expect(a.l, a.name).toBeGreaterThanOrEqual(0)
        expect(a.t, a.name).toBeGreaterThanOrEqual(0)
        expect(a.r, a.name).toBeLessThanOrEqual(size.width + 0.5)
        expect(a.b, a.name).toBeLessThanOrEqual(size.height + 0.5)
        for (const c of boxes.slice(i + 1))
          expect(Math.min(a.r, c.r) - Math.max(a.l, c.l) > 1 && Math.min(a.b, c.b) - Math.max(a.t, c.t) > 1, `${a.name} / ${c.name}`).toBe(false)
      }
    }
  })
