/**
 * Ilova belgisi: art/start dagi sahna va logotipdan yig'iladi (egasi bergan rasm).
 *   npm run icon [-- ko'rish.png]
 * Chiqadi: brauzer (bosh ekran) va sayt belgilari, Android'ning ikki qatlamli belgisi.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { BRAND } from '../packages/content/src/brand.ts'

const at = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const data = (p: string) => `data:image/png;base64,${readFileSync(at(p)).toString('base64')}`
const SCENE = data('art/start/scene.png')
const LOGO = data('art/start/logo.png')
/** Sahnaning o'lchami va mashina o'rtasi, piksel. */
const W = 1084, H = 822, CAR = 584

/** Kvadrat: sahnaning `side` pikselli bo'lagi (pastki chetidan) va ustida logotip (kengligi — kvadratning ulushi). */
const square = (side: number, logo: { w: number; top: number } | null, scene = true) => {
  const k = 100 / side
  return `<div style="position:absolute;inset:0;overflow:hidden">${scene ? `<img src="${SCENE}" style="position:absolute;width:${W * k}%;left:${-(CAR - side / 2) * k}%;bottom:0">` : ''}
    ${logo ? `<img src="${LOGO}" style="position:absolute;width:${logo.w * 100}%;left:${(1 - logo.w) * 50}%;top:${logo.top * 100}%">` : ''}</div>`
}
/** Kompyuter va brauzer uchun: burchagi yumaloq, sariq hoshiyali. */
const framed = `<div style="position:absolute;inset:2.5%;border-radius:22%;overflow:hidden">${square(650, { w: 0.93, top: 0.035 })}<div style="position:absolute;inset:0;border-radius:inherit;box-shadow:inset 0 0 0 1.8vw #ffc414,inset 0 0 5vw 1.5vw rgb(255 170 0/.55)"></div></div>`
/** Telefon chetini o'zi qirqadi: hoshiyasiz, muhim narsa markazda. */
const whole = square(690, { w: 0.86, top: 0.07 })
const masked = square(H, { w: 0.7, top: 0.17 })
/** Brauzer varag'i: juda kichik, shuning uchun faqat cho'qqi. */
const tab = `<div style="position:absolute;inset:0;border-radius:22%;overflow:hidden;background:#0b0c0f"><div style="position:absolute;left:0;right:0;top:19%;height:45%;overflow:hidden"><img src="${LOGO}" style="position:absolute;width:325%;left:-108%;top:0"></div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:28%;background:repeating-conic-gradient(#ffc414 0 25%,#0b0c0f 0 50%) 0 0/25% 100%"></div></div>`

const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage()
async function shot(size: number, body: string): Promise<Buffer> {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:none">${body}</body>`)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
  return page.screenshot({ omitBackground: true })
}
const save = (path: string, png: Buffer) => { mkdirSync(dirname(at(path)), { recursive: true }); writeFileSync(at(path), png) }

for (const size of [192, 512]) {
  save(`apps/game/public/icon-${size}.png`, await shot(size, framed))
  save(`apps/game/public/mask-${size}.png`, await shot(size, masked))
}
save('apps/game/public/icon-180.png', await shot(180, whole))
for (const place of ['apps/game', 'apps/site']) save(`${place}/public/favicon.png`, await shot(96, tab))
// Matbuot uchun belgi: o'yin va saytdagi logotipning o'zi (apps/game/src/logo.ts).
const font = readFileSync(at('node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-italic.woff2')).toString('base64')
const [first, ...rest] = BRAND.name.split(' ')
await page.setViewportSize({ width: 1200, height: 320 })
await page.setContent(`<style>@font-face{font-family:H;src:url(data:font/woff2;base64,${font})}body{margin:0;height:100vh;display:flex;align-items:center;justify-content:center;gap:34px;background:#0b141d;font:180px/1 H;text-transform:uppercase;color:#fff}i{font-style:normal;color:#ffd923}svg{width:270px}</style><svg viewBox="0 0 148 88"><path d="M0 88L75 0h31l42 88h-41L83 36 40 88z" fill="#ffd923"/><path d="M59 88l24-29 14 29z" fill="#ffd923"/><path d="M34 9h20L20 50H1z" fill="#fff"/></svg><span>${first} <i>${rest.join(' ')}</i></span>`)
await page.evaluate(() => document.fonts.ready)
save('apps/site/public/logo.png', await page.screenshot())

// Android: 108 birlik, telefon 72 tasini ko'rsatadi. Orqada sahna, oldinda logotip: belgi qimirlaganda ular bir-biridan siljiydi.
const res = 'apps/mobile/android/app/src/main/res'
save(`${res}/drawable-xxxhdpi/ic_launcher_background.png`, await shot(432, square(H, null)))
save(`${res}/drawable-xxxhdpi/ic_launcher_foreground.png`, await shot(432, square(H, { w: 0.58, top: 0.215 }, false)))

const look = process.argv[2]
if (look) {
  const png = (b: Buffer) => `data:image/png;base64,${b.toString('base64')}`
  const cell = (size: number, src: string, round = '0') => `<img src="${src}" width="${size}" height="${size}" style="border-radius:${round}">`
  const phone = (size: number, round: string) => `<div style="position:relative;width:${size}px;height:${size}px;overflow:hidden;border-radius:${round}"><div style="position:absolute;inset:-25%">${square(H, { w: 0.58, top: 0.215 })}</div></div>`
  const [a, b, c, d] = [await shot(512, framed), await shot(180, whole), await shot(512, masked), await shot(96, tab)].map(png)
  await page.setViewportSize({ width: 1500, height: 560 })
  await page.setContent(`<body style="margin:0;background:#7d8794;display:flex;gap:22px;align-items:center;padding:20px">${cell(430, a)}${cell(180, b, '23%')}${cell(200, c, '50%')}${phone(200, '50%')}${phone(200, '28%')}<div style="display:grid;gap:14px">${cell(72, a)}${cell(48, a)}${cell(48, d)}${cell(32, d)}${cell(16, d)}</div></body>`)
  await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode())))
  await page.screenshot({ path: look })
}
await browser.close()
