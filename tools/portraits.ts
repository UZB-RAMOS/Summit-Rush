/**
 * Mashinalarning kichik rasmlari. O'yinning o'zidan olinadi. (Xarita suratlarini o'yin egasi bergan, garaj kartalari: tools/cards.ts.)
 * Ishga tushirish: npm run portraits [-- seasons]  (apps/game/src/assets/cars ni qayta yozadi. `-- seasons`: Premium oynasidagi 12 mashina)
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { CAR_KEYS, CARS, type CarKey } from '../packages/content/src/cars.ts'
import { FACES, seasonPart } from '../packages/content/src/premium.ts'

/** Model o'zgarsa, belgi ham o'zgaradi: eskirgan rasmni test shundan topadi. */
export const stamp = (key: CarKey): string =>
  createHash('sha256').update(readFileSync(new URL(`../apps/game/src/assets/models/${key}.bin`, import.meta.url))).update(JSON.stringify([CARS[key].wheel.radius, CARS[key].axle])).digest('hex').slice(0, 12)

if (process.argv[1]?.endsWith('portraits.ts')) {
  const dir = new URL('../apps/game/src/assets/cars/', import.meta.url)
  mkdirSync(dir, { recursive: true })
  const server = await createServer({ configFile: fileURLToPath(new URL('../apps/game/vite.config.ts', import.meta.url)), server: { port: 5191, hmr: false, watch: null }, cacheDir: fileURLToPath(new URL('../node_modules/.vite-portraits', import.meta.url)), logLevel: 'error' })
  await server.listen()
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
  try {
    const origin = server.resolvedUrls!.local[0]
    const page = await browser.newPage({ viewport: { width: 1152, height: 576 } })
    await page.goto(new URL('robots.txt', origin).href)
    const index: Record<string, { stamp: string; width: number; height: number }> = {}
    const files: [string, Buffer][] = [] // hammasi tayyor bo'lgach yoziladi: xato chiqsa, eski rasmlar butun qoladi
    const only = process.argv[2] === 'seasons'
    if (!process.argv[2] || only) {
      const to = new URL('../passes/', dir)
      mkdirSync(to, { recursive: true })
      for (const [i, key] of FACES.entries()) {
        const style: Record<string, string> = { paint: seasonPart(i + 1, 'paint', true).split(':')[1] }
        for (const slot of ['stripe', 'rim', 'caliper', 'lamps', 'tint', 'plate']) style[slot] = seasonPart(i + 1, slot).split(':')[1]
        const r = await page.evaluate(async ([k, look]) => {
          const path = '/src/car/portrait.ts'
          return (await import(/* @vite-ignore */ path)).portrait(k, { px: 170, yaw: 0.62, pitch: 0.16, style: look })
        }, [key, style] as const)
        const bytes = Buffer.from(r.url.split(',')[1], 'base64')
        writeFileSync(new URL(`oy${i + 1}.webp`, to), bytes)
        console.log(`oy${i + 1}`, key, `${r.width}×${r.height}`, `${(bytes.length / 1024).toFixed(1)} KB`)
      }
    }
    for (const key of only ? [] : CAR_KEYS) {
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
    if (!only) {
      writeFileSync(new URL('index.json', dir), JSON.stringify(index, null, 2) + '\n')
      // Garajdan chiqarilgan mashinaning rasmi qolib ketmasin.
      for (const f of readdirSync(dir)) if (f.endsWith('.webp') && !(f.slice(0, -5) in index)) rmSync(new URL(f, dir))
    }
  } finally {
    await browser.close()
    await server.close()
  }
}
