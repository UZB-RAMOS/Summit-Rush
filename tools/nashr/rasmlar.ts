/**
 * Do'kon sahifalari uchun rasmlar: o'yinning o'zidan olingan kadrlar va kirish suratidan yig'ilgan muqovalar.
 *   npm run dev; node tools/nashr/rasmlar.ts   → nashr/Store/
 */
import { copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { chromium, type BrowserContextOptions } from '@playwright/test'
import { routeById, type MapId } from '../../packages/content/src/routes.ts'

const root = new URL('../../', import.meta.url)
const path = (p: string) => fileURLToPath(new URL(p, root))
const out = (p: string) => path(`nashr/Store/${p}`)
for (const d of ['Android', 'Windows', 'Steam']) mkdirSync(out(d), { recursive: true })
const data = (p: string, type: string) => `data:${type};base64,${readFileSync(path(p)).toString('base64')}`
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] })

// ——— Muqovalar: kirish oynasidagi surat va nom.
const photo = data('apps/game/src/assets/start/tog.webp', 'image/webp')
const font = data('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2', 'font/woff2')
/** `x`, `y` — suratning ko'rinadigan joyi (%), `size` — nomning kattaligi (px), `tall` — tik muqova: nom tepada. */
const COVERS: [name: string, w: number, h: number, size: number, x: number, y: number, kind?: 'tall' | 'bare' | 'logo'][] = [
  ['Steam/Header', 920, 430, 128, 60, 62], ['Steam/Small', 462, 174, 60, 60, 66], ['Steam/Main', 1232, 706, 180, 60, 60],
  ['Steam/Vertical', 748, 896, 230, 74, 50, 'tall'], ['Steam/Library-Capsule', 600, 900, 185, 74, 50, 'tall'],
  ['Steam/Library-Hero', 3840, 1240, 0, 60, 66, 'bare'], ['Steam/Library-Logo', 1260, 832, 400, 0, 0, 'logo'], ['Android/Play-Feature', 1024, 500, 145, 60, 62],
]
const page = await browser.newPage()
for (const [name, width, height, size, x, y, kind] of COVERS) {
  await page.setViewportSize({ width, height })
  const shade = kind === 'tall' ? 'linear-gradient(#030e1ad0, transparent 48%)' : kind ? 'none' : 'linear-gradient(90deg, #030e1ae0, #03122080 30%, transparent 55%)'
  await page.setContent(`<style>@font-face{font-family:B;src:url(${font})}body{margin:0;overflow:hidden;${kind === 'logo' ? '' : `background:${shade}, url(${photo}) ${x}% ${y}%/cover`}}
    div{position:absolute;${kind === 'tall' ? 'left:50%;top:5%;translate:-56% 0' : kind === 'logo' ? 'left:44%;top:50%;translate:-50% -50%' : 'left:5%;top:50%;translate:0 -54%'};font:italic 800 ${size}px/.8 B;letter-spacing:-.03em;color:#fff;transform:skew(-4deg) rotate(-3deg);filter:drop-shadow(0 .03em 0 #051220) drop-shadow(0 4px 18px #030e1ab0)}
    i{display:block;position:relative;width:max-content;color:#ffd923}i::after{content:'';position:absolute;left:109%;top:.06em;width:.5em;height:.68em;transform:skew(-12deg);background:repeating-linear-gradient(90deg,#ffd923 0 .1em,transparent .1em .2em)}</style>${kind === 'bare' ? '' : '<div>SUMMIT<i>RUSH</i></div>'}`)
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: out(`${name}.png`), omitBackground: kind === 'logo' })
}
await page.close()
copyFileSync(path('apps/game/public/icon-512.png'), out('Android/SummitRush-512.png'))

// ——— O'yin kadrlari: kompyuter va telefon ko'rinishi, 1920 × 1080.
const PC: BrowserContextOptions = { viewport: { width: 1920, height: 1080 } }
const PHONE: BrowserContextOptions = { viewport: { width: 960, height: 540 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }
async function open(o: BrowserContextOptions, car: string, route: string, query = '?intro=0&q=high') {
  const context = await browser.newContext(o)
  await context.route('**/api/**', (r) => r.abort())
  await context.addInitScript(([car, route]) => {
    const all = Object.fromEntries(['vodiy', 'qum', 'qor', 'botqoq', 'neft', 'tuz', 'samarqand', 'shahar'].map((m) => [m, 2100]))
    for (const [k, v] of Object.entries({ guest: '1', lang: 'uz', quality: 'high', save: JSON.stringify({ coins: 24600, gems: 42, best: all, cars: { cityCoupe: [3, 2, 1, 2, 0], [car]: [3, 3, 2, 3, 2] }, car, route }) })) localStorage.setItem(`sr:${k}`, v)
  }, [car, route])
  const p = await context.newPage()
  await p.goto(`http://localhost:5190/${query}`)
  await p.waitForFunction('window.__game?.view', null, { timeout: 60_000 })
  return p
}
const SIM = `/@fs/${path('packages/sim/src/index.ts').replaceAll('\\', '/')}`
async function race(o: BrowserContextOptions, name: string, car: string, route: string, x: number) {
  const p = await open(o, car, route, `?drive&intro=0&q=high&map=${route}&seed=${routeById(route as MapId).seed}&car=${car}`)
  await p.evaluate(() => { (window as any).__game.auto = true })
  await p.evaluate(async ([sim, x]) => {
    const { botInput } = await import(/* @vite-ignore */ sim as string)
    const g = (window as any).__game
    while (g.sim.state.chassis.x < (x as number) - 25 && g.sim.state.status === 'running') g.sim.step(botInput(g.sim))
  }, [SIM, x] as const)
  await p.waitForFunction((x) => (window as any).__game.state.chassis.x > x, x, { polling: 'raf', timeout: 30_000 })
  await p.screenshot({ path: out(`${name}.png`) })
  await p.context().close()
}
async function hall(o: BrowserContextOptions, name: string, car: string, wide = false) {
  const p = await open(o, car, 'vodiy')
  if (wide) await p.click('.expand')
  await p.waitForTimeout(4500)
  await p.screenshot({ path: out(`${name}.png`) })
  await p.context().close()
}
// Har kadrning o'z oynasi bor; videokarta bittaligi uchun uchtadan olinadi.
const shots = [
  () => hall(PC, 'Windows/garaj', 'supra'), () => hall(PC, 'Windows/katta-korinish', 'vespero', true), () => hall(PHONE, 'Android/garaj', 'camaro'),
  () => race(PC, 'Windows/vodiy', 'supra', 'vodiy', 474), () => race(PC, 'Windows/shahar', 'hyper', 'shahar', 620), () => race(PC, 'Windows/samarqand', 'malibu', 'samarqand', 620),
  () => race(PHONE, 'Android/qor', 'camaro', 'qor', 922), () => race(PHONE, 'Android/qum', 'offroad', 'qum', 1270), () => race(PHONE, 'Android/vodiy', 'supra', 'vodiy', 474),
]
await Promise.all([0, 1, 2].map(async (n) => { for (let i = n; i < shots.length; i += 3) await shots[i]() }))
await browser.close()
console.log('nashr/Store tayyor')
