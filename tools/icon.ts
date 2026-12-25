/**
 * Ilova belgisi: bitta chizma, undan Android'ning vektor fayllari va ko'rib chiqish uchun rasm chiqadi.
 *   node tools/icon.ts [ko'rish.png]   — rasm so'ralsa, brauzer uchun PNG belgilar ham yangilanadi
 * Maydon 108×108, telefon chetini qirqadi: muhim narsa markazdan 33 birlik ichida turadi.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

type Shape = [fill: string, path: string]
const circle = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const YELLOW = '#F6C40A', INK = '#12201D'

/** Orqa fon: yo'l belgisining sarig'i, uzoqdagi tog' va oldingi qiyalik. */
const back: Shape[] = [
  [YELLOW, 'M0 0h108v108H0z'],
  ['#E3A400', 'M0 78 26 42l12 15 20-31 22 33 9-11 19 25v35H0z'],
  ['#FFF6D6', 'M58 26 48.600 40.600l5.400 3.400 4.600-4.500 5 5.500 4.300-3.900z'],
  [INK, 'M0 108V88C30 90 52 78 72 66 86 57.500 96 54 108 53v55z'],
]
/** Mashina qiyalikka parallel turadi. */
const CAR = { x: 54, y: 65.500, turn: -29 }
const car: Shape[] = [
  ['#D3121B', 'M-22-3.500c0-3 1.500-4.500 4.500-5l6-1.200 6-6.300c1.200-1.200 2.500-1.800 4.300-1.800H6c1.800 0 3.200.700 4.400 2l5.400 6 4 .900c2.300.600 3.200 1.900 3.200 4.200V.500c0 1.300-.700 2-2 2h-41c-1.300 0-2-.700-2-2z'],
  [INK, 'M-8.500-9.800-3.800-14.700c.500-.500 1-.700 1.800-.700h1.500v5.600zM2-15.400h3.600c1 0 1.700.300 2.400 1l4 4.600H2z'],
  ['#FFF6D6', 'M19.500-7.400l1.500.400c1.300.400 1.900 1.300 1.900 2.700h-3.400z'],
  [INK, circle(-12.5, 2.5, 6.6)], [INK, circle(12.5, 2.5, 6.6)],
  ['#FFF6D6', circle(-12.5, 2.5, 3)], ['#FFF6D6', circle(12.5, 2.5, 3)],
]

const res = fileURLToPath(new URL('../apps/mobile/android/app/src/main/res/', import.meta.url))
const NOTE = '<!-- node tools/icon.ts chizadi -->'
const paths = (list: Shape[], pad = '    ') => list.map(([fill, d]) => `${pad}<path android:fillColor="${fill}" android:pathData="${d}" />`).join('\n')
const vector = (body: string) => `<?xml version="1.0" encoding="utf-8"?>\n${NOTE}
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">\n${body}\n</vector>\n`
const placed = (list: Shape[]) => `    <group android:translateX="${CAR.x}" android:translateY="${CAR.y}" android:rotation="${CAR.turn}">\n${paths(list, '        ')}\n    </group>`
/** Bir rangli belgi (Android 13+ mavzuli ekran): oynalar teshik bo'lib qoladi. */
const mono: Shape[] = [['#FFFFFF', car[0][1] + car[1][1]], ['#FFFFFF', car[3][1] + car[5][1]], ['#FFFFFF', car[4][1] + car[6][1]]]
const write = (name: string, text: string) => { mkdirSync(join(res, name, '..'), { recursive: true }); writeFileSync(join(res, name), text) }
write('drawable/ic_launcher_background.xml', vector(paths(back)))
write('drawable/ic_launcher_foreground.xml', vector(placed(car)))
write('drawable/ic_launcher_mono.xml', vector(placed(mono).replaceAll('<path ', '<path android:fillType="evenOdd" ')))
for (const name of ['ic_launcher', 'ic_launcher_round']) write(`mipmap-anydpi-v26/${name}.xml`, `<?xml version="1.0" encoding="utf-8"?>\n${NOTE}
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@drawable/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_mono" />
</adaptive-icon>\n`)

const look = process.argv[2]
if (look) {
  const { chromium } = await import('@playwright/test')
  const svg = (list: Shape[]) => list.map(([fill, d]) => `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>`).join('')
  const lift = (list: Shape[]) => `<g transform="translate(${CAR.x} ${CAR.y}) rotate(${CAR.turn})">${svg(list)}</g>`
  // Ko'rinadigan qism 72 birlik: doira, yumaloq kvadrat, kichik o'lcham, mavzuli va ochilish ekrani.
  const icon = (size: number, round: string, body: string, bg = '') => `<svg width="${size}" height="${size}" viewBox="18 18 72 72" style="border-radius:${round};background:${bg}">${body}</svg>`
  const full = svg(back) + lift(car)
  const browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({ viewport: { width: 1180, height: 300 } })
  await page.setContent(`<body style="margin:0;background:#8a93a0;display:flex;gap:24px;align-items:center;padding:20px">${icon(240, '50%', full)}${icon(240, '24%', full)}${icon(56, '50%', full)}${icon(120, '50%', lift(mono.map(([, d]) => ['#d7e3ff', d])), '#22304a')}
    <div style="width:180px;height:260px;background:#060607;display:grid;place-items:center">${icon(120, '50%', lift(car))}</div></body>`)
  await page.screenshot({ path: look })
  // Brauzerdan bosh ekranga qo'yilganda chiqadigan belgi: chetigacha bo'yalgan, qirqishni telefon o'zi qiladi.
  const out = fileURLToPath(new URL('../apps/game/public/', import.meta.url))
  mkdirSync(out, { recursive: true })
  for (const size of [180, 192, 512]) {
    await page.setViewportSize({ width: size, height: size })
    await page.setContent(`<body style="margin:0">${icon(size, '0', full).replace('<svg', '<svg display="block"').replace('18 18 72 72', '12 12 84 84')}</body>`)
    await page.screenshot({ path: join(out, `icon-${size}.png`) })
  }
  await browser.close()
}
