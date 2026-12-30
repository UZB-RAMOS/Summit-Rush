/**
 * Garajdagi kichik rasmlar: mashinalar va xaritalar. O'yinning o'zidan olinadi.
 * Ishga tushirish: npm run portraits [-- maps | cars | seasons]  (faqat xaritalar yoki faqat mashinalar; apps/game/src/assets/cars va maps ni qayta yozadi. `-- seasons` — Premium oynasidagi 12 mashina)
 */
import { createHash } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium, type Page } from '@playwright/test'
import { createServer } from 'vite'
import { CAR_KEYS, CARS, type CarKey } from '../packages/content/src/cars.ts'
import { FACES, seasonPart } from '../packages/content/src/premium.ts'
import { PROVING, ROUTES, type Route } from '../packages/content/src/routes.ts'

/** Model o'zgarsa, belgi ham o'zgaradi: eskirgan rasmni test shundan topadi. */
export const stamp = (key: CarKey): string =>
  createHash('sha256').update(readFileSync(new URL(`../apps/game/src/assets/models/${key}.bin`, import.meta.url))).update(JSON.stringify([CARS[key].wheel.radius, CARS[key].axle])).digest('hex').slice(0, 12)

/** Xaritaning ikkala yer turi ham ko'rinadigan joyi, mashina va yozuvlarsiz. */
async function landscape(page: Page, origin: string, r: Route): Promise<Buffer> {
  // Kirish oynasi chiqmasin.
  await page.addInitScript(() => { localStorage.setItem('sr:guest', '1'); localStorage.setItem('sr:lang', 'uz') })
  await page.goto(`${origin}?drive&q=high&map=${r.id}&seed=${r.seed}`)
  await page.waitForFunction('window.__game?.state.tick > 5')
  await page.addStyleTag({ content: '#ui { display: none }' })
  await page.evaluate(() => {
    const { view, sim } = (window as any).__game
    const { track, state } = sim
    let at = 0
    const gully = (x: number) => track.spans.some((s: { x0: number; x1: number }) => x > s.x0 - 26 && x < s.x1 + 14)
    while (!track.proving && (track.surfaceAt(at) === track.surfaceAt(0) || gully(at))) at++
    at += 6
    const y = track.heightAt(at) - state.chassis.y
    view.items.group.visible = false
    // Yer odatda mashina atrofida yuklanadi, bizga esa suratga olinadigan joy kerak.
    const { terrain } = view
    const update = terrain.update.bind(terrain)
    terrain.update = (_: number, time: number) => update(at, time)
    view.debugCamera = { from: [at - 5, y + 3.6, 13], to: [at + 1, y + 2.7, 0], fov: 38 }
  })
  await page.waitForTimeout(1500)
  const shot = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`
  const url = await page.evaluate(async (src) => {
    const image = new Image()
    image.src = src
    await image.decode()
    const c = document.createElement('canvas')
    ;[c.width, c.height] = [288, 144]
    const g = c.getContext('2d')!
    g.imageSmoothingQuality = 'high'
    g.drawImage(image, 0, 0, c.width, c.height)
    return c.toDataURL('image/webp', 0.82)
  }, shot)
  return Buffer.from(url.split(',')[1], 'base64')
}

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
    const only = ['maps', 'seasons', 'sinov'].includes(process.argv[2])
    if (!process.argv[2] || process.argv[2] === 'seasons') {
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
    // Xaritalar o'yinning o'zida suratga olinadi, menyuga esa hamma mashinaning rasmi kerak: avval ular yoziladi.
    for (const [name, bytes] of files) writeFileSync(new URL(name, dir), bytes)
    if (!only) {
      writeFileSync(new URL('index.json', dir), JSON.stringify(index, null, 2) + '\n')
      // Garajdan chiqarilgan mashinaning rasmi qolib ketmasin.
      for (const f of readdirSync(dir)) if (f.endsWith('.webp') && !(f.slice(0, -5) in index)) rmSync(new URL(f, dir))
    }
    const scenes: [string, Buffer][] = []
    const maps = new URL('../maps/', dir)
    const flat = { ...ROUTES[0], ...PROVING, seed: 0 } as unknown as Route
    mkdirSync(maps, { recursive: true })
    for (const r of ['cars', 'seasons'].includes(process.argv[2]) ? [] : process.argv[2] === 'sinov' ? [flat] : [...ROUTES, flat]) {
      const bytes = await landscape(page, origin, r)
      scenes.push([`../maps/${r.id}.webp`, bytes])
      console.log(r.name, `${(bytes.length / 1024).toFixed(1)} KB`)
    }
    for (const [name, bytes] of scenes) writeFileSync(new URL(name, dir), bytes)
  } finally {
    await browser.close()
    await server.close()
  }
}
