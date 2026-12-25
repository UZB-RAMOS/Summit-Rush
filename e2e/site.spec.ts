import { expect, test, type Page } from '@playwright/test'
import { DOWNLOAD_MB } from '../apps/site/src/owner.ts'

const LANGS = ['uz', 'ru', 'en']
const KINDS = ['', 'play/', 'how-to-play/', 'cars/', 'cars/ferrari-sf90/', 'maps/', 'maps/tuz-koli/', 'devlog/', 'devlog/real-speed-turbo-diamonds/', 'devlog/bridges/', 'devlog/online-races/', 'devlog/breaking-bridges-and-friends/', 'devlog/accounts-and-three-languages/', 'devlog/thirty-cars-real-prices/', 'devlog/twenty-new-bodies/', 'about/', 'contact/', 'press/', 'credits/', 'privacy/', 'terms/']
const all = (html: string, re: RegExp) => [...html.matchAll(re)].map((m) => m[1])

test('hamma sahifa bor, havolalari ishlaydi va tillar bir-biriga ulangan', async ({ request }) => {
  const get = async (path: string) => { const r = await request.get(path); return { status: r.status(), html: await r.text() } }
  const urls = all((await get('/sitemap.xml')).html, /<loc>([^<]+)</g).map((u) => new URL(u).pathname)
  expect(urls).toHaveLength(177)
  const seen = new Map<string, string>()
  const targets = new Set<string>()
  const pages = new Map(await Promise.all(urls.map(async (u) => [u, await get(u)] as const)))
  for (const [url, { status, html }] of pages) {
    expect(status, url).toBe(200)
    const [title] = all(html, /<title>([^<]+)</g)
    const [about] = all(html, /<meta name="description" content="([^"]+)"/g)
    for (const text of [title, about]) {
      expect(seen.get(text), `takror: ${url}`).toBeUndefined()
      seen.set(text, url)
    }
    expect(about.length, `${url} tavsifi`).toBeLessThan(200)
    expect(all(html, /(<h1)[ >]/g), url).toHaveLength(1)
    expect(new URL(all(html, /rel="canonical" href="([^"]+)"/g)[0]).pathname).toBe(url)
    const twins = Object.fromEntries([...html.matchAll(/hreflang="([\w-]+)" href="(http[^"]+)"/g)].map((m) => [m[1], new URL(m[2]).pathname]))
    for (const l of LANGS) {
      expect(twins[l], url).toBe(url.replace(/^\/\w+/, `/${l}`))
      expect(pages.has(twins[l]), twins[l]).toBe(true)
    }
    for (const json of all(html, /<script type="application\/ld\+json">(.*?)<\/script>/gs)) {
      expect(JSON.parse(json)['@context']).toBe('https://schema.org')
      expect(json).not.toMatch(/aggregateRating|"review/i)
    }
    for (const link of all(html, /(?:href|src|poster)="(\/[^"]*)"/g)) targets.add(link)
    for (const set of all(html, /srcset="([^"]+)"/g)) for (const part of set.split(', ')) targets.add(part.split(' ')[0])
    targets.add(new URL(all(html, /og:image" content="([^"]+)"/g)[0]).pathname)
  }
  const broken: string[] = []
  await Promise.all([...targets].map(async (t) => {
    const [path, id] = t.split('#')
    const { status, html } = pages.get(path) ?? await get(path)
    if (status !== 200 || (id && !html.includes(`id="${id}"`))) broken.push(t)
  }))
  expect(broken).toEqual([])
})

test('yoʻq sahifa 404 beradi', async ({ page }) => {
  expect((await page.goto('/uz/yoq-sahifa/'))!.status()).toBe(404)
  await expect(page.getByRole('heading', { name: 'Sahifa topilmadi' })).toBeVisible()
})

for (const [locale, home] of [['ru-RU', '/ru/'], ['uz-UZ', '/uz/']]) {
  test(`bosh manzil brauzer tiliga qaraydi: ${locale}`, async ({ browser }) => {
    const page = await browser.newPage({ locale, baseURL: 'http://localhost:4321' })
    await page.goto('/', { waitUntil: 'commit' }) // sahifa yuklanib ulgurmay boshqasiga o'tadi
    await expect(page).toHaveURL(new RegExp(`${home}$`))
    await page.close()
  })
}

test('boshqa tildagi brauzer: til tanlash sahifasi qoladi', async ({ browser }) => {
  const page = await browser.newPage({ locale: 'de-DE', baseURL: 'http://localhost:4321' })
  await page.goto('/')
  await expect(page.locator('a.sign')).toHaveCount(3)
  await expect(page).toHaveURL(/4321\/$/)
  await page.close()
})

test('JavaScriptʼsiz oʻqiladi, telefonda menyu ochiladi', async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 375, height: 812 }, baseURL: 'http://localhost:4321' })
  await page.goto('/')
  await page.getByRole('link', { name: 'O‘zbekcha' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.getByText('Menyu', { exact: true }).click()
  await page.locator('.sheet').getByRole('link', { name: 'Mashinalar' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('30 mashina')
  await page.close()
})

for (const lang of LANGS) {
  test(`hech bir kenglikda yonga chiqib ketmaydi: ${lang}`, async ({ page }) => {
    const wide: string[] = []
    for (const kind of KINDS) {
      await page.goto(`/${lang}/${kind}`, { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => document.fonts.ready)
      for (const width of [320, 375, 600, 768, 1041, 1440, 2200]) {
        await page.setViewportSize({ width, height: 800 })
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
        if (over > 0) wide.push(`${kind || 'bosh'} ${width}px: +${over}`)
        // Yumshoq ko'chirish belgisisiz so'z ikki qatorga bo'linsa, sarlavha buzilgan.
        const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3')].flatMap((h) => {
          const text = h.firstChild
          if (h.childNodes.length !== 1 || !(text instanceof Text)) return []
          return [...text.data.matchAll(/[^\s\u00ad\u2010-]+/g)].filter((m) => {
            const r = document.createRange()
            r.setStart(text, m.index + (text.data[m.index - 1] === '\u00ad' ? 1 : 0)); r.setEnd(text, m.index + m[0].length)
            return new Set([...r.getClientRects()].filter((b) => b.width > 1).map((b) => Math.round(b.top))).size > 1
          }).map((m) => m[0])
        }))
        if (cut.length) wide.push(`${kind || 'bosh'} ${width}px: ${cut}`)
      }
    }
    expect(wide).toEqual([])
  })
}

/** O'rtacha telefon: sekinlashtirilgan protsessor va 4G. */
async function slow(page: Page): Promise<void> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 })
}

for (const path of ['/uz/', '/ru/', '/en/cars/mercedes-amg-g-63/', '/uz/maps/qor/'.replace('qor', 'oq-dovon'), '/ru/how-to-play/']) {
  test(`tez ochiladi va siljimaydi: ${path}`, async ({ browser }) => {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, baseURL: 'http://localhost:4321' })
    await slow(page)
    await page.addInitScript(() => {
      const w = window as any
      w.vitals = { lcp: 0, cls: 0 }
      new PerformanceObserver((l) => { for (const e of l.getEntries()) w.vitals.lcp = e.startTime }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((l) => { for (const e of l.getEntries() as any[]) if (!e.hadRecentInput) w.vitals.cls += e.value }).observe({ type: 'layout-shift', buffered: true })
    })
    await page.goto(path, { waitUntil: 'load' })
    await page.waitForTimeout(800)
    const v = await page.evaluate(() => (window as any).vitals)
    console.log(`${path} LCP ${Math.round(v.lcp)} ms, CLS ${v.cls.toFixed(3)}`)
    expect(v.lcp).toBeGreaterThan(0)
    expect(v.lcp).toBeLessThan(2500)
    expect(v.cls).toBeLessThan(0.1)
    await page.close()
  })
}

test('oʻyin sayt ichida ishga tushadi: xavfsizlik qoidasi toʻsmaydi, begona soʻrov yoʻq', async ({ page }) => {
  const problems: string[] = []
  const outside: string[] = []
  let bytes = 0
  page.on('console', (m) => { if (m.type() === 'error') problems.push(m.text()) })
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('request', (r) => { if (!/^(http:\/\/localhost:4321|data:|blob:)/.test(r.url())) outside.push(r.url()) })
  page.on('response', (r) => { bytes += Number(r.headers()['content-length'] ?? 0) })
  await page.goto('/uz/')
  await page.locator('.hero').getByRole('link', { name: 'O‘ynash' }).click()
  bytes = 0
  await expect(page).toHaveURL(/\/game\/\?lang=uz$/)
  await expect(page.locator('.menu .drive')).toBeVisible({ timeout: 20_000 })
  await page.locator('.menu .drive').click()
  await page.keyboard.down('ArrowRight')
  await page.waitForFunction(() => (window as any).__game ? (window as any).__game.state.chassis.x > 12 : document.querySelector('.menu')?.hasAttribute('hidden'), null, { timeout: 15_000 })
  await page.waitForTimeout(1500)
  await page.keyboard.up('ArrowRight')
  // Garaj, mashina rasmlari va birinchi xaritaning orqa foni: hammasi kelguncha kutiladi.
  await expect.poll(() => Math.abs(bytes / 1024 / 1024 - DOWNLOAD_MB), { message: `saytda ${DOWNLOAD_MB} MB deyilgan`, timeout: 15_000 }).toBeLessThan(0.15)
  console.log(`oʻyin yuklanishi: ${(bytes / 1024 / 1024).toFixed(2)} MB`)
  expect(problems).toEqual([])
  expect(outside).toEqual([])
  await page.goto('/game/')
  await page.locator('.menu h1 a').click()
  await expect(page).toHaveURL(/\/(uz|ru|en)\/$/)
})
