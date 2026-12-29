/**
 * Sayt rasmlari va videosi: hammasi o'yinning o'zidan olinadi.
 * Ishga tushirish: npm run shots [cars|maps|hero|ui|race|video …]  (apps/site/src/assets ga yozadi)
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, statSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium, devices, type Browser, type BrowserContextOptions, type Page } from '@playwright/test'
import sharp from 'sharp'
import { createServer } from 'vite'
import { CAR_KEYS, type CarKey } from '../packages/content/src/cars.ts'
import { routeById, type MapId } from '../packages/content/src/routes.ts'

const root = new URL('../', import.meta.url)
const assets = new URL('apps/site/src/assets/', root)
const SIM = `/@fs/${fileURLToPath(new URL('packages/sim/src/index.ts', root)).replaceAll('\\', '/')}`
const save = (name: string, bytes: Buffer) => {
  const file = new URL(name, assets)
  mkdirSync(new URL('.', file), { recursive: true })
  // Windows faylni bir lahza band qilib turishi mumkin (antivirus, ko'rib turgan dastur): qayta uriniladi.
  for (let i = 1; ; i++) try { writeFileSync(file, bytes); break } catch (e) { if (i === 5) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300) }
  console.log(name, `${Math.round(bytes.length / 1024)} KB`)
}

const FPS = 30
/** Video uchun: FFMPEG o'zgaruvchisi yoki Python'ning imageio-ffmpeg to'plamidagi dastur. */
const ffmpeg = () => process.env.FFMPEG ?? execFileSync('python', ['-c', 'import imageio_ffmpeg as f; print(f.get_ffmpeg_exe())'], { encoding: 'utf8' }).trim()

const picture = async (name: string, page: Page) => save(name, await sharp(await page.screenshot()).webp({ quality: 92 }).toBuffer())

/** Xaritadagi eng yaxshi kadr: mashina va joy. */
const SCENES: Record<MapId, [car: CarKey, x: number]> = {
  vodiy: ['cityCoupe', 474], qum: ['impuls', 1270], qor: ['piuma', 922], botqoq: ['offroad', 1062], neft: ['hyper', 1012], tuz: ['vespero', 1300], samarqand: ['malibu', 620], shahar: ['hyper', 620],
}

const server = await createServer({
  configFile: fileURLToPath(new URL('apps/game/vite.config.ts', root)), server: { port: 5192, hmr: false, watch: null },
  cacheDir: fileURLToPath(new URL('node_modules/.vite-shots', root)), logLevel: 'error',
})
await server.listen()
const origin = server.resolvedUrls!.local[0]
const browser: Browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })

async function open(query: string, options: BrowserContextOptions, stored: Record<string, unknown> = {}): Promise<Page> {
  const context = await browser.newContext(options)
  await context.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem(`sr:${k}`, typeof v === 'string' ? v : JSON.stringify(v)) }, { guest: '1', lang: 'uz', ...stored })
  const page = await context.newPage()
  await page.goto(origin + query)
  await page.waitForFunction('window.__game?.view', null, { timeout: 60_000 })
  return page
}
/** Fizikani x ga yaqin joygacha tez o'tkazadi, oxirgi metrlar odatdagidek yuriladi. */
async function ride(page: Page, x: number): Promise<void> {
  await page.evaluate(async ([sim, x]) => {
    const { botInput } = await import(/* @vite-ignore */ sim as string)
    const g = (window as any).__game
    while (g.sim.state.chassis.x < (x as number) - 22 && g.sim.state.status === 'running') g.sim.step(botInput(g.sim))
  }, [SIM, x])
  await page.waitForFunction((x) => (window as any).__game.state.chassis.x > x, x, { polling: 'raf', timeout: 30_000 })
}
const scene = (map: MapId, car: CarKey) => `?bot&q=high&intro=0&map=${map}&seed=${routeById(map).seed}&car=${car}`
const bare = (page: Page) => page.addStyleTag({ content: '#ui { display: none !important }' })

const jobs: Record<string, () => Promise<void>> = {
  async cars() {
    const page = await browser.newPage()
    await page.goto(new URL('robots.txt', origin).href)
    const shoot = async (key: CarKey, options: object) => {
      const r = await page.evaluate(async ([k, o]) => {
        const path = '/src/car/portrait.ts'
        return (await import(/* @vite-ignore */ path)).portrait(k, o)
      }, [key, options] as const)
      return Buffer.from(r.url.split(',')[1], 'base64')
    }
    for (const key of CAR_KEYS) save(`cars/${key}.webp`, await shoot(key, { px: 200 }))
    save('road-car.webp', await shoot('cityCoupe', { px: 110, yaw: 0.16, pitch: 0.03 }))
  },
  async maps() {
    await Promise.all((Object.keys(SCENES) as MapId[]).map(async (map, i) => {
      await new Promise((done) => setTimeout(done, (i % 3) * 400))
      const [car, x] = SCENES[map]
      const page = await open(scene(map, car), { viewport: { width: 1600, height: 900 } })
      await bare(page)
      await ride(page, x)
      await picture(`maps/${map}.webp`, page)
      await page.context().close()
    }))
  },
  /** Bosh sahifa: kamera past turib osmonga qaraydi, sarlavha o'sha yerga yoziladi. */
  async hero() {
    /** x — yozuv ortida baland daraxt bo'lmagan joy. */
    const shoot = async (name: string, width: number, height: number, x: number, camera: object) => {
      const page = await open(scene('vodiy', 'cityCoupe'), { viewport: { width, height } })
      await bare(page)
      await ride(page, x)
      await page.keyboard.press('Escape') // sahna shu holatda qotadi
      await page.evaluate((c) => {
        const { view } = (window as any).__game
        view.debugCamera = c
        // Havodagi gul changi katta rasmda dog'ga o'xshaydi, tanga halqasi ham ortiqcha.
        view.scene.traverse((o: any) => { if (o.isPoints || /Ring|Torus/.test(o.geometry?.type)) o.visible = false })
      }, camera)
      await page.waitForTimeout(600)
      await picture(name, page)
      await page.context().close()
    }
    await shoot('hero.webp', 2400, 1350, 712, { from: [7, 1, 12.2], to: [4.5, 3.1, 0], fov: 36 })
    await shoot('hero-tall.webp', 1080, 1620, 663, { from: [1.6, 1.3, 14], to: [0.4, 4.1, 0], fov: 41 })
  },
  async ui() {
    const owned = { coins: 26_450, car: 'cityCoupe', route: 'vodiy', best: { vodiy: 2210 }, cars: { cityCoupe: [3, 2, 1, 2, 0], sedan: [1, 0, 0, 0, 0] } }
    const wide = { viewport: { width: 1280, height: 720 } }
    const garage = await open('?intro=0&q=high', wide, { save: owned })
    await garage.waitForTimeout(1500)
    await picture('ui/garage.webp', garage)
    await garage.click('.burger')
    await garage.click('[data-a="duel"]')
    await garage.waitForTimeout(400)
    await picture('ui/daily.webp', garage)
    await garage.context().close()

    const on = { paint: 'qor', stripe: 'poyga', ink: 'qizil', front: 'poyga', skirts: 'poyga', rear: 'poyga', arches: 'keng', spoiler: 'baland', hood: 'panjara', size: 'katta', rim: 'qizil', caliper: 'sariq', neon: 'qizil', lamps: 'muz' }
    const tuned = { ...owned, car: 'vetta', cars: { ...owned.cars, vetta: [2, 2, 2, 2, 2] }, styles: { vetta: { on, got: Object.entries(on).map(([slot, id]) => `${slot}:${id}`) } } }
    const looks = await open('?intro=0&q=high', { ...wide, deviceScaleFactor: 1.5 }, { save: tuned })
    await looks.click('[data-tab="looks"]')
    await looks.waitForTimeout(400)
    await looks.getByRole('radio', { name: 'Kuzov', exact: true }).click()
    await looks.waitForTimeout(1500)
    await picture('ui/tuning.webp', looks)
    await looks.context().close()

    const play = await open(`?drive&intro=0&q=high`, wide, { save: owned })
    await ride(play, 640)
    await picture('ui/drive.webp', play)
    await play.keyboard.press('Escape')
    await play.click('[data-a="film"]')
    await play.click('[data-hour="gold"]')
    await play.waitForTimeout(900)
    await picture('ui/photo.webp', play)
    await play.context().close()

    const phone = await open('?drive&intro=0&q=high', { ...devices['Pixel 7 landscape'], deviceScaleFactor: 2 }, { save: owned })
    await ride(phone, 380)
    await picture('ui/phone.webp', phone)
    await phone.context().close()
  },
  /** Onlayn poyga: server ishlab turishi kerak (npm run site). */
  async race() {
    const page = await open('?intro=0&q=high', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }, { save: { coins: 26_450, car: 'cityCoupe', cars: { cityCoupe: [3, 2, 1, 2, 0] } } })
    await page.click('.burger')
    await page.click('[data-a="online"]')
    await page.getByRole('button', { name: 'Xona ochish' }).click()
    await page.locator('[name=map]').selectOption('vodiy')
    await page.waitForTimeout(300)
    await page.getByRole('button', { name: 'Boshlash', exact: true }).click()
    await page.waitForFunction(() => (window as any).__game.race?.time > -2 && !(window as any).__game.inMenu)
    await page.evaluate(() => { (window as any).__game.auto = true })
    await page.waitForFunction(() => (window as any).__game.race.time > 1)
    await picture('ui/race.webp', page)
    await page.context().close()
  },
  /** Do'stlar oynasi: ikki o'yinchi tanishadi, biri yakka yurishga chiqadi. Oxirida ikkalasi ham serverdan o'chiriladi. */
  async friends() {
    const save = (car: CarKey, best: object) => ({ save: { coins: 26_450, car, best, cars: { [car]: [3, 2, 1, 2, 0] } } })
    const me = await open('?intro=0&q=high', { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 }, save('cityCoupe', { vodiy: 2210, qum: 940 }))
    await me.click('.burger')
    await me.click('[data-a="friends"]')
    await me.click('[data-pal="on"]')
    await me.waitForSelector('.plate .code')
    const code = await me.evaluate(() => (window as any).__game.online.pals.code)
    const pals: Page[] = []
    for (const [car, best] of [['offroad', { vodiy: 2980, qum: 1480 }], ['impuls', { vodiy: 1730, qor: 610 }]] as const) {
      const pal = await open(`?intro=0&q=low#dost=${code}`, { viewport: { width: 640, height: 400 } }, save(car, best))
      pals.push(pal)
      await pal.click('[data-pal="on"]')
      await me.click('[data-pal="yes"]')
      await me.waitForFunction((n) => (window as any).__game.online.pals.list.length === n, pals.length)
    }
    await pals[0].click('[data-pal="gift"]')
    await pals[1].click('[data-pal="close"]')
    await pals[1].click('.drive')
    await me.waitForSelector('[data-pal="gifts"]')
    await me.waitForTimeout(3500)
    await picture('ui/friends.webp', me)
    for (const page of [me, ...pals]) await page.evaluate(() => (window as any).__game.online.forget())
    await me.waitForTimeout(500)
    for (const page of [me, ...pals]) await page.context().close()
  },
  async video() {
    const page = await open(scene('vodiy', 'cityCoupe'), { viewport: { width: 1280, height: 720 } })
    await bare(page)
    await ride(page, 480)
    // Jonli yozilsa, kadrlar soni kompyuter bandligiga bog'liq bo'lib qoladi. Shuning uchun vaqtni o'zimiz yuritamiz.
    await page.evaluate(() => { window.requestAnimationFrame = (step) => { (window as any).__step = step; return 0 } })
    await page.waitForFunction('window.__step')
    const frames: Buffer[] = []
    for (let i = 0; i < 9 * FPS; i++) {
      const jpeg = await page.evaluate(async ([i, fps]) => {
        const w = window as any
        w.__t0 ??= performance.now()
        w.__step(w.__t0 + (i * 1000) / fps)
        const blob: Blob = await new Promise((done) => document.querySelector('canvas')!.toBlob((b) => done(b!), 'image/jpeg', 0.95))
        const url: string = await new Promise((done) => { const r = new FileReader(); r.onload = () => done(r.result as string); r.readAsDataURL(blob) })
        return url.split(',')[1]
      }, [i, FPS])
      frames.push(Buffer.from(jpeg, 'base64'))
    }
    const out = fileURLToPath(new URL('ride.mp4', assets))
    execFileSync(ffmpeg(), ['-v', 'error', '-y', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', `${FPS}`, '-i', '-', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], { input: Buffer.concat(frames) })
    console.log('ride.mp4', `${Math.round(statSync(out).size / 1024)} KB, ${frames.length} kadr`)
    await page.context().close()
  },
}

try {
  const wanted = process.argv.slice(2)
  for (const [name, job] of Object.entries(jobs)) if (!wanted.length || wanted.includes(name)) await job()
} finally {
  await browser.close()
  await server.close()
}
