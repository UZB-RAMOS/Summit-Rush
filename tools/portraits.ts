/**
 * Garajdagi kichik mashina rasmlari: o'yinning o'z 3D modelidan olinadi.
 * Ishga tushirish: npm run portraits  (apps/game/src/assets/cars ni qayta yozadi)
 */
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { CAR_KEYS, CARS, type CarKey } from '../packages/content/src/cars.ts'
import { SHAPES } from '../apps/game/src/car/shapes.ts'

/** Shakl o'zgarsa, belgi ham o'zgaradi: eskirgan rasmni test shundan topadi. */
export const stamp = (key: CarKey): string =>
  createHash('sha256').update(JSON.stringify([SHAPES[key], CARS[key].wheel.radius, CARS[key].axle])).digest('hex').slice(0, 12)

if (process.argv[1]?.endsWith('portraits.ts')) {
  const dir = new URL('../apps/game/src/assets/cars/', import.meta.url)
  mkdirSync(dir, { recursive: true })
  const server = await createServer({ configFile: fileURLToPath(new URL('../apps/game/vite.config.ts', import.meta.url)), server: { port: 5191, hmr: false, watch: null }, cacheDir: fileURLToPath(new URL('../node_modules/.vite-portraits', import.meta.url)), logLevel: 'error' })
  await server.listen()
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    const page = await browser.newPage()
    await page.goto(new URL('robots.txt', server.resolvedUrls!.local[0]).href)
    const index: Record<string, { stamp: string; width: number; height: number }> = {}
    const files: [string, Buffer][] = [] // oxirida yoziladi: xato chiqsa, eski rasmlar butun qoladi
    for (const key of CAR_KEYS) {
      const r = await page.evaluate(async (k) => {
        const path = '/src/car/portrait.ts'
        return (await import(/* @vite-ignore */ path)).portrait(k)
      }, key)
      const bytes = Buffer.from(r.url.split(',')[1], 'base64')
      files.push([`${key}.webp`, bytes])
      index[key] = { stamp: stamp(key), width: r.width, height: r.height }
      console.log(key, `${r.width}×${r.height}`, `${(bytes.length / 1024).toFixed(1)} KB`)
    }
    for (const [name, bytes] of files) writeFileSync(new URL(name, dir), bytes)
    writeFileSync(new URL('index.json', dir), JSON.stringify(index, null, 2) + '\n')
  } finally {
    await browser.close()
    await server.close()
  }
}
