import type { BrowserContext, Page } from '@playwright/test'
import type { Simulation } from '../packages/sim/src/index.ts'

export interface GameHandle {
  sim: Simulation
  state: Simulation['state']
  paused: boolean
  input: { gas: boolean; brake: boolean; turbo: boolean }
  intro: number
  garage: number
  inMenu: boolean
  car: string
  /** Yoqilsa, o'yinchi o'rniga dastur haydaydi. */
  auto: boolean
  course: { id: string }
  ghost: { live: boolean; next: { v: Float32Array } } | null
  tape: { length: number; state: Simulation['state']; prev: { v: Float32Array }; seek(at: number): void }
  film: { at: number; playing: boolean; open: boolean }
  sound: { debug: { state: string; threaded: boolean; master?: GainNode; engines: number; engine: number; loops: Record<string, number> } }
}
declare global { interface Window { __game: GameHandle } }

function watch(page: Page): string[] {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  return problems
}

/** Menyusiz, darhol yo'lda. */
export async function open(page: Page, query = '?drive'): Promise<string[]> {
  const problems = watch(page)
  await page.goto('/' + query)
  await page.waitForFunction(() => window.__game?.state.tick > 30)
  return problems
}

/** Garaj, berilgan saqlangan holat bilan. */
export async function openMenu(page: Page, save: Record<string, unknown> | string = {}): Promise<string[]> {
  const problems = watch(page)
  const text = typeof save === 'string' ? save : JSON.stringify(save)
  // Faqat birinchi ochilishda: qayta yuklashda o'yinning o'z yozuvi qolishi kerak.
  await page.addInitScript((s) => { if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('sr:save', s) } }, text)
  await page.goto('/?intro=0')
  await page.waitForFunction(() => window.__game?.inMenu)
  return problems
}
/** Akkauntga kirilganda chiqadigan grafika oynasi: sinovlarda tavsiya etilgani o'zi tanlanadi. */
export const skipGraphics = (context: BrowserContext): Promise<unknown> => context.addInitScript(() => { setInterval(() => document.querySelector<HTMLElement>('#graphics .best')?.click(), 100) })
/** Yuqoridagi bitta belgi ostidagi tugma: do'stlar, onlayn, kunlik trassa, akkaunt, ovoz, sozlash, ma'lumot. */
export async function more(page: Page, name: string | RegExp): Promise<void> {
  const button = page.locator('.more').getByRole('button', { name })
  if (!(await button.isVisible())) await page.locator('.burger').click()
  await button.click()
}
/** Garajdagi bo'limni ochadi. */
export async function tab(page: Page, name: string): Promise<void> {
  // Tuning butun ekranni oladi: undan orqaga tugmasi bilan chiqiladi.
  if (await page.locator('.menu[data-on="looks"]').count()) await page.locator('.menu .back').click()
  const button = page.getByRole('tab', { name: new RegExp(`^${name}`) })
  // Ochiq turgan «Mashinalar» yana bosilsa yig'iladi.
  if (await button.getAttribute('aria-selected') !== 'true') await button.click()
}
export const game = (page: Page) => page.evaluate(() => ({ ...window.__game.state, paused: window.__game.paused, gas: window.__game.input.gas, brake: window.__game.input.brake, turbo: window.__game.input.turbo }))
export const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sr:save') ?? '{}'))

/** Mashina to'ntarilib, tomi bilan yerga tegadi (sahifada chaqiriladi). */
export function tip(): void {
  const { sim } = (window as unknown as { __game: GameHandle }).__game
  const v = sim.vehicle as unknown as { read(): void; roofContact: boolean }
  const read = v.read
  const own = sim as unknown as { tipped(): boolean }
  own.tipped = () => true
  v.read = () => { read.call(v); if (sim.state.status === 'running') v.roofContact = true }
  const wait = () => { if (sim.state.status === 'running') requestAnimationFrame(wait); else { Reflect.deleteProperty(v, 'read'); Reflect.deleteProperty(own, 'tipped') } }
  wait()
}
/** Mashina ag'dariladi: natija oynasi darrov chiqadi. */
export async function crash(page: Page): Promise<void> {
  await page.evaluate(tip)
  await page.getByRole('heading', { name: 'Agʻdarildingiz' }).waitFor()
}
