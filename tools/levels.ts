/**
 * Uch grafika darajasini yonma-yon oladi va farqini o'lchaydi.
 * Ishga tushirish: npm run levels
 * Yozadi: apps/game/src/assets/levels/{low,medium,high}.webp (tanlash oynasidagi suratlar) va docs/grafika.webp (uch xarita × uch daraja).
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import sharp from 'sharp'
import { createServer } from 'vite'
import { routeById } from '../packages/content/src/routes.ts'
import type { MapId } from '../packages/content/src/index.ts'

const LEVELS = ['low', 'medium', 'high'] as const
const MAPS: MapId[] = ['vodiy', 'samarqand', 'shahar']
const [W, H] = [960, 432]
/** Ikki daraja o'rtasidagi eng kam farq, foizda: har pikseldagi o'rtacha rang farqi suratning o'rtacha yorug'ligiga nisbatan (tungi xaritada hamma son kichik). Shundan kam bo'lsa, darajalar yana bir-biriga o'xshab qolgan. */
const APART = 9

const dir = new URL('../apps/game/src/assets/levels/', import.meta.url)
mkdirSync(dir, { recursive: true })
// Birinchi yurgizishda o'yin yuklanishi uchun vaqtinchalik bo'sh surat turadi.
for (const q of LEVELS) if (!existsSync(new URL(`${q}.webp`, dir))) writeFileSync(new URL(`${q}.webp`, dir), await sharp({ create: { width: 8, height: 4, channels: 3, background: '#181b1f' } }).webp().toBuffer())
const server = await createServer({ configFile: fileURLToPath(new URL('../apps/game/vite.config.ts', import.meta.url)), server: { port: 5192, hmr: false, watch: null }, cacheDir: fileURLToPath(new URL('../node_modules/.vite-levels', import.meta.url)), logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--force_high_performance_gpu'] })
try {
  const shoot = async (map: MapId, q: string) => {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2 })
    await page.addInitScript(() => { localStorage.setItem('sr:guest', '1'); localStorage.setItem('sr:lang', 'uz'); localStorage.setItem('sr:camera', 'side') })
    await page.goto(`${server.resolvedUrls!.local[0]}?drive&intro=0&q=${q}&map=${map}&seed=${routeById(map).seed}&car=supra`)
    await page.waitForFunction('window.__game?.state.tick > 5', null, { timeout: 60_000 })
    await page.addStyleTag({ content: '#ui { display: none }' })
    await page.waitForTimeout(1500)
    await page.keyboard.down('KeyW')
    await page.waitForFunction('window.__game.state.chassis.x > 58')
    const shot = await page.screenshot()
    await page.keyboard.up('KeyW')
    const work = await page.evaluate(() => new Promise<{ calls: number; triangles: number }>((done) => {
      const { info } = (window as any).__game.view.renderer
      info.autoReset = false
      requestAnimationFrame(() => { info.reset(); requestAnimationFrame(() => requestAnimationFrame(() => done({ calls: Math.round(info.render.calls / 2), triangles: Math.round(info.render.triangles / 2) }))) })
    }))
    await page.close()
    return { shot, work }
  }
  const rows: Buffer[][] = []
  let close = ''
  for (const map of MAPS) {
    const got = await Promise.all(LEVELS.map((q) => shoot(map, q)))
    rows.push(got.map((g) => g.shot))
    const small = await Promise.all(got.map((g) => sharp(g.shot).resize(160, 72).removeAlpha().raw().toBuffer()))
    const apart = (a: number, b: number) => (small[a].reduce((sum, v, i) => sum + Math.abs(v - small[b][i]), 0) / small[a].reduce((sum, v, i) => sum + (v + small[b][i]) / 2, 0)) * 100
    const [x, y, z] = [apart(0, 1), apart(1, 2), apart(0, 2)]
    console.log(`${map}: Yengil/Oʻrtacha ${x.toFixed(0)}%, Oʻrtacha/Qiyin ${y.toFixed(0)}%, Yengil/Qiyin ${z.toFixed(0)}%; ${got.map((g, i) => `${LEVELS[i]} ${g.work.calls} chaqiruv ${(g.work.triangles / 1000).toFixed(0)}k uchburchak`).join(', ')}`)
    if (Math.min(x, y, z) < APART) close += ` ${map}`
  }
  for (const [i, q] of LEVELS.entries()) writeFileSync(new URL(`${q}.webp`, dir), await sharp(rows[0][i]).extract({ left: 60, top: 60, width: 1600, height: 720 }).resize(560, 252).webp({ quality: 80 }).toBuffer())
  const [w, h] = [640, 288]
  const tiles = await Promise.all(rows.flatMap((r, y) => r.map(async (b, x) => ({ input: await sharp(b).resize(w, h).toBuffer(), left: x * (w + 6), top: y * (h + 6) }))))
  await sharp({ create: { width: w * 3 + 12, height: (h + 6) * MAPS.length - 6, channels: 3, background: '#101214' } }).composite(tiles).webp({ quality: 84 }).toFile(fileURLToPath(new URL('../docs/grafika.webp', import.meta.url)))
  if (close) { console.error(`Darajalar oʻxshash:${close}`); process.exitCode = 1 }
} finally {
  await browser.close()
  await server.close()
}
