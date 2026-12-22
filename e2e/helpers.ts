import type { Page } from '@playwright/test'
import type { Simulation } from '../packages/sim/src/index.ts'

export interface GameHandle {
  sim: Simulation
  state: { speed: number; distance: number; status: string; tick: number; time: number }
  paused: boolean
  input: { gas: boolean; brake: boolean }
  intro: number
}
declare global { interface Window { __game: GameHandle } }

export async function open(page: Page, query = ''): Promise<string[]> {
  const problems: string[] = []
  page.on('pageerror', (e) => problems.push(e.message))
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()))
  // Kirish sahnasi alohida testda; qolganlari darhol o'yindan boshlanadi.
  if (!query.includes('intro=')) query += (query ? '&' : '?') + 'intro=0'
  await page.goto('/' + query)
  await page.waitForFunction(() => window.__game?.state.tick > 30)
  return problems
}
export const game = (page: Page) => page.evaluate(() => ({ ...window.__game.state, paused: window.__game.paused, gas: window.__game.input.gas, brake: window.__game.input.brake }))
