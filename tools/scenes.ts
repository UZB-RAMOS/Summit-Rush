/**
 * Ufqdagi rasmlar: o'rmon, qoya, tog' va zavod sahnalari bir marta chizilib, rasm qilib saqlanadi.
 * Ishga tushirish: npm run scenes  (apps/game/src/assets/scenes ni qayta yozadi), bittasi: npm run scenes -- vodiy
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { createServer } from 'vite'
import { ROUTES } from '../packages/content/src/routes.ts'

const dir = new URL('../apps/game/src/assets/scenes/', import.meta.url)
mkdirSync(dir, { recursive: true })
const only = process.argv.slice(2)
const server = await createServer({ configFile: fileURLToPath(new URL('../apps/game/vite.config.ts', import.meta.url)), server: { port: 5192, hmr: false, watch: null }, cacheDir: fileURLToPath(new URL('../node_modules/.vite-scenes', import.meta.url)), logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })
try {
  const page = await browser.newPage()
  page.on('console', (m) => { if (m.type() === 'error') console.log(m.text()) })
  await page.goto(new URL('robots.txt', server.resolvedUrls!.local[0]).href)
  for (const { id, name } of ROUTES) {
    if (only.length && !only.includes(id)) continue
    for (const layer of ['far', 'near']) {
      const { url, triangles } = await page.evaluate(async ([map, layer]) => {
        const path = '/src/world/panorama.ts'
        return (await import(/* @vite-ignore */ path)).panorama(map, layer)
      }, [id, layer])
      const bytes = Buffer.from(url.split(',')[1], 'base64')
      writeFileSync(new URL(`${id}-${layer}.webp`, dir), bytes)
      console.log(name, layer, `${(bytes.length / 1024).toFixed(0)} KB`, `${(triangles / 1e6).toFixed(1)} mln uchburchak`)
    }
  }
} finally {
  await browser.close()
  await server.close()
}
