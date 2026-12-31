/*
 * Garajdagi tasma va saytdagi mashina kartalari: har mashina o'z zalida, o'yinning o'zidan olingan kadr.
 * Oltitasi o'yin egasi bergan suratlar: ular qayta chizilmaydi (`KEPT`).
 *   npm run dev; npx tsx tools/cards.ts [kalit …]
 */
import { writeFileSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { CAR_KEYS } from '@sr/content'
import sharp from 'sharp'

const KEPT = ['cityCoupe', 'nexia', 'm8', 'monolit', 'solenne', 'vetta']
const keys = process.argv.slice(2).length ? process.argv.slice(2) : CAR_KEYS.filter((k) => !KEPT.includes(k))
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
const page = await browser.newPage({ viewport: { width: 1440, height: 1080 } })
await page.addInitScript(() => { localStorage.setItem('sr:guest', '1'); localStorage.setItem('sr:save', JSON.stringify({ coins: 100, best: { vodiy: 2100 } })) })
await page.route('**/api', (r) => r.abort())
await page.goto(`${process.env.URL ?? 'http://localhost:5190'}/?intro=0&q=high`)
await page.waitForSelector('.menu .drive')
await page.addStyleTag({ content: '.menu { opacity: 0 !important; animation: none !important; }' })
// Rasmlar oxirida yoziladi: yangi fayl paydo bo'lsa, dev-server sahifani qayta yuklaydi.
const done: [string, Buffer][] = []
for (const key of keys) {
  await page.evaluate((k) => document.querySelector<HTMLElement>(`[data-car="${k}"]`)!.click(), key)
  await page.waitForTimeout(1900)
  const box = await page.evaluate(() => { const b = (s: string) => document.querySelector(s)!.getBoundingClientRect(); return { x: b('.spec').right, y: b('.menu header').bottom, width: innerWidth - b('.spec').right, height: b('.dock').top - b('.menu header').bottom } })
  const shot = await page.screenshot({ clip: box })
  done.push([`game/src/assets/cards/${key}`, await sharp(shot).resize(400, 280).webp({ quality: 78 }).toBuffer()], [`site/src/assets/photo/cars/${key}`, await sharp(shot).resize(800, 560).webp({ quality: 80 }).toBuffer()])
}
await browser.close()
for (const [path, data] of done) writeFileSync(`apps/${path}.webp`, data)
