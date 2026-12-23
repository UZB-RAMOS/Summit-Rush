import type { Page } from '@playwright/test'
import type { Simulation } from '../packages/sim/src/index.ts'

export interface GameHandle {
  sim: Simulation
  state: Simulation['state']
  paused: boolean
  input: { gas: boolean; brake: boolean }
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
/** Garajdagi bo'limni ochadi. */
export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(`^${name}`) }).click()
export const game = (page: Page) => page.evaluate(() => ({ ...window.__game.state, paused: window.__game.paused, gas: window.__game.input.gas, brake: window.__game.input.brake }))
export const saved = (page: Page) => page.evaluate(() => JSON.parse(localStorage.getItem('sr:save') ?? '{}'))

/** Kabina sinadi: natija oynasi chiqadi. */
export async function crash(page: Page): Promise<void> {
  await page.evaluate(() => { window.__game.sim.state.cabin = 0 })
  await page.getByRole('heading', { name: 'Kabina sindi' }).waitFor()
}
