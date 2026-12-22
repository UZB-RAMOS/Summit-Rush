import { expect, test } from '@playwright/test'
import { game, open } from './helpers.ts'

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
