import { execSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { expect, test, type Page } from '@playwright/test'

/**
 * Android ilovasi: ilova uchun yig'ilgan o'yin, Capacitor'ning haqiqiy native-bridge.js fayli va ilovadagi manzil (https://localhost).
 * Faqat telefonning javoblari taqlid qilinadi; APK ning o'zi bu yerda ishga tushmaydi.
 */
const WWW = 'apps/mobile/www'
const MIME: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.wasm': 'application/wasm', '.webp': 'image/webp', '.woff2': 'font/woff2', '.json': 'application/json', '.svg': 'image/svg+xml' }
const promise = (...names: string[]) => names.map((name) => ({ name, rtype: 'promise' }))
const HEADERS = [
  { name: 'App', methods: [{ name: 'addListener' }, { name: 'removeListener' }, ...promise('minimizeApp', 'exitApp')] },
  { name: 'SystemBars', methods: promise('hide', 'show') },
  { name: 'Share', methods: promise('share', 'canShare') },
  { name: 'Filesystem', methods: promise('writeFile') },
]
interface Call { pluginId: string; methodName: string; options: Record<string, unknown>; callbackId: string }
declare global { interface Window { __calls: Call[]; __refuse?: string } }

test.describe.configure({ mode: 'serial' })
test.beforeAll(() => { execSync('node tools/android.ts www', { stdio: 'pipe' }) })

async function launch(page: Page, save: object = {}): Promise<string[]> {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  await page.route('**/*', (route) => {
    const url = new URL(route.request().url())
    if (url.protocol === 'data:' || url.protocol === 'blob:') return route.continue()
    if (url.origin !== 'https://localhost') { problems.push(`tashqi soʻrov: ${url}`); return route.abort() }
    const file = join(WWW, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname))
    return existsSync(file) ? route.fulfill({ body: readFileSync(file), contentType: MIME[extname(file)] ?? 'application/octet-stream' }) : route.fulfill({ status: 404 })
  })
  page.on('websocket', (ws) => problems.push(`ulanish: ${ws.url()}`))
  await page.addInitScript(`
    window.__calls = []
    window.androidBridge = { postMessage(text) {
      const call = JSON.parse(text); window.__calls.push(call)
      if (call.methodName === 'addListener') return
      const refuse = window.__refuse && call.methodName === 'share'
      const data = call.methodName === 'writeFile' ? { uri: 'file:///data/user/0/app/cache/' + call.options.path } : {}
      setTimeout(() => window.androidBridge.onmessage({ data: JSON.stringify(refuse
        ? { callbackId: call.callbackId, pluginId: call.pluginId, methodName: call.methodName, success: false, error: { message: window.__refuse } }
        : { callbackId: call.callbackId, pluginId: call.pluginId, methodName: call.methodName, success: true, data }) }), 5)
    } }
    Object.defineProperty(Navigator.prototype, 'share', { value: undefined, configurable: true })
    Object.defineProperty(Navigator.prototype, 'canShare', { value: undefined, configurable: true })
    ${readFileSync('node_modules/@capacitor/android/capacitor/src/main/assets/native-bridge.js', 'utf8')}
    window.Capacitor.PluginHeaders = ${JSON.stringify(HEADERS)}
    if (!localStorage.getItem('sr:save')) localStorage.setItem('sr:save', ${JSON.stringify(JSON.stringify(save))})
  `)
  await page.goto('https://localhost/?intro=0')
  await page.waitForFunction(() => window.__game?.inMenu && window.__calls.some((c) => c.methodName === 'addListener'))
  return problems
}
const calls = (page: Page, plugin: string, method: string) =>
  page.evaluate(([p, m]) => window.__calls.filter((c) => c.pluginId === p && c.methodName === m).map((c) => c.options), [plugin, method])
/** Telefonning «orqaga» tugmasi: Android xuddi shunday xabar yuboradi. */
const back = (page: Page) => page.evaluate(() => {
  const on = window.__calls.find((c) => c.methodName === 'addListener' && c.options.eventName === 'backButton')!
  const bridge = (window as unknown as { androidBridge: { onmessage(e: { data: string }): void } }).androidBridge
  bridge.onmessage({ data: JSON.stringify({ callbackId: on.callbackId, pluginId: 'App', methodName: 'addListener', success: true, save: true, data: { canGoBack: false } }) })
})

test('ilova internetsiz ochiladi, «orqaga» tugmasi oynani yopadi, yurishni toʻxtatadi va garajda ilovani yigʻadi', async ({ page }) => {
  const problems = await launch(page)
  expect(await calls(page, 'SystemBars', 'hide')).toHaveLength(1)

  await page.getByRole('button', { name: /haqida/ }).first().click()
  const info = page.locator('.sheet.info')
  await expect(info).toBeVisible()
  await back(page)
  await expect(info).toBeHidden()
  expect(await calls(page, 'App', 'minimizeApp')).toHaveLength(0)

  await page.getByRole('button', { name: 'Haydash', exact: true }).click()
  await page.waitForFunction(() => !window.__game.inMenu && window.__game.state.tick > 30)
  await back(page)
  await page.waitForFunction(() => window.__game.paused)
  await back(page)
  await page.waitForFunction(() => !window.__game.paused)
  await back(page)
  await page.getByRole('button', { name: 'Garaj' }).click()
  await page.waitForFunction(() => window.__game.inMenu)
  await page.waitForTimeout(1500) // parda ochilguncha
  await back(page)
  await expect.poll(() => calls(page, 'App', 'minimizeApp')).toHaveLength(1)
  expect(problems).toEqual([])
})

test('server ochilmaguncha doʻstlar boʻlimi buni aytadi va hech qayerga ulanmaydi', async ({ page }) => {
  const problems = await launch(page)
  await page.getByRole('button', { name: /Doʻstlar/ }).first().click()
  const friends = page.locator('.sheet.friends')
  await expect(friends).toContainText('oʻyin serveri hali ochilmagan')
  await expect(friends.getByRole('button', { name: 'Yoqish' })).toHaveCount(0)
  await back(page)
  await page.getByRole('button', { name: 'Onlayn' }).first().click()
  await expect(page.locator('.sheet.online:not(.friends)').first()).toContainText('oʻyin serveri hali ochilmagan')
  expect(problems).toEqual([])
})

test('rasm Android’ning ulashish oynasiga fayl boʻlib boradi, oyna yopilsa xato chiqmaydi', async ({ page }) => {
  const problems = await launch(page)
  const shared = await page.evaluate(async () => {
    const file = new File([new Uint8Array([1, 2, 3])], 'rasm.jpg', { type: 'image/jpeg' })
    await navigator.share({ files: [file] })
    await navigator.share({ text: 'Poygaga kel' })
    window.__refuse = 'Share canceled'
    const closed = await navigator.share({ text: 'x' }).catch((e: Error) => e.name)
    window.__refuse = 'Boshqa xato'
    const broken = await navigator.share({ text: 'x' }).catch((e: Error) => e.message)
    return { closed, broken, can: navigator.canShare({ files: [file] }) }
  })
  expect(shared).toEqual({ closed: 'AbortError', broken: 'Boshqa xato', can: true })
  expect(await calls(page, 'Filesystem', 'writeFile')).toEqual([{ path: 'rasm.jpg', data: 'AQID', directory: 'CACHE' }])
  const sent = await calls(page, 'Share', 'share')
  expect(sent[0].files).toEqual(['file:///data/user/0/app/cache/rasm.jpg'])
  expect(sent[1]).toMatchObject({ text: 'Poygaga kel' })
  expect(problems).toEqual([])
})
