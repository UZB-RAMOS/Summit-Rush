/*
 * Garajdagi tasma va saytdagi mashina kartalari: har mashina o'z zalida, o'yinning o'zidan olingan kadr.
 * Oltitasi o'yin egasi bergan suratlar: ular qayta chizilmaydi (`KEPT`).
 *   npm run dev; npx tsx tools/cards.ts [kalit …]
 *   npx tsx tools/cards.ts sale   → pulga sotiladigan mashinalarning katta surati
 *   npx tsx tools/cards.ts seasons   → Premium oynasidagi 12 oy mashinasi: shu oyning qismlari bilan, o'z zalida
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { CAR_KEYS, FACES, seasonPart, SOUM } from '@sr/content'
import sharp from 'sharp'

const KEPT = ['cityCoupe', 'nexia', 'm8', 'monolit', 'solenne', 'vetta']
const SEASONS = process.argv[2] === 'seasons'
const SALE = process.argv[2] === 'sale' || SEASONS
const keys = SEASONS ? [...FACES] : SALE ? CAR_KEYS.filter((k) => SOUM[k]) : process.argv.slice(2).length ? process.argv.slice(2) : CAR_KEYS.filter((k) => !KEPT.includes(k))
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: SALE ? 1600 : 1440, height: SALE ? 900 : 1080 } })
/** Har oy mashinasi egniga shu oyning hamma qismini kiyadi. */
function worn() {
  if (!SEASONS) return {}
  const skins: string[] = []
  const styles = Object.fromEntries(FACES.map((key, i) => {
    const on = ['paint', 'stripe', 'rim', 'caliper', 'lamps', 'tint', 'plate', 'neon'].map((slot) => seasonPart(i + 1, slot, slot === 'paint').split(':'))
    skins.push(...on.map((p) => p.join(':')))
    return [key, { on: Object.fromEntries(on), got: [] }]
  }))
  return { skins, styles, cars: Object.fromEntries(FACES.map((k) => [k, [0, 0, 0, 0]])) }
}
await page.addInitScript((extra) => { localStorage.setItem('sr:guest', '1'); localStorage.setItem('sr:save', JSON.stringify({ coins: 100, best: { vodiy: 2100 }, ...extra })) }, worn())
await page.route('**/api', (r) => r.abort())
await page.goto(`${process.env.URL ?? 'http://localhost:5190'}/?intro=0&q=high`)
await page.waitForSelector('.menu .drive')
await page.addStyleTag({ content: '.menu { opacity: 0 !important; animation: none !important; }' })
// Rasmlar oxirida yoziladi: yangi fayl paydo bo'lsa, dev-server sahifani qayta yuklaydi.
const done: [string, Buffer][] = []
if (SALE) await page.evaluate(() => document.querySelector<HTMLElement>('.expand')!.click())
for (const [i, key] of keys.entries()) {
  await page.evaluate((k) => document.querySelector<HTMLElement>(`[data-car="${k}"]`)!.click(), key)
  await page.waitForTimeout(1900)
  if (SALE) { done.push([SEASONS ? `game/src/assets/passes/oy${i + 1}` : `game/src/assets/sale/${key}`, await sharp(await page.screenshot()).webp({ quality: 80 }).toBuffer()]); continue }
  const box = await page.evaluate(() => { const b = (s: string) => document.querySelector(s)!.getBoundingClientRect(); return { x: b('.spec').right, y: b('.menu header').bottom, width: innerWidth - b('.spec').right, height: b('.dock').top - b('.menu header').bottom } })
  const shot = await page.screenshot({ clip: box })
  done.push([`game/src/assets/cards/${key}`, await sharp(shot).resize(400, 280).webp({ quality: 78 }).toBuffer()], [`site/src/assets/photo/cars/${key}`, await sharp(shot).resize(800, 560).webp({ quality: 80 }).toBuffer()])
}
await browser.close()
if (SALE) mkdirSync('apps/game/src/assets/sale', { recursive: true })
for (const [path, data] of done) writeFileSync(`apps/${path}.webp`, data)
