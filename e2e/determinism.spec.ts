import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { expect, test } from '@playwright/test'

const golden = JSON.parse(readFileSync(new URL('../packages/sim/test/golden.json', import.meta.url), 'utf8'))
const root = '/@fs/' + fileURLToPath(new URL('../packages', import.meta.url)).replace(/\\/g, '/')

test('yozuv Node bilan aynan bir xil natija beradi', async ({ page }) => {
  await page.goto('/')
  const result = await page.evaluate(async ({ root, replay }) => {
    const sim = await import(/* @vite-ignore */ `${root}/sim/src/index.ts`)
    const content = await import(/* @vite-ignore */ `${root}/content/src/index.ts`)
    const run = sim.runReplay(replay, content.CARS.cityCoupe)
    return { hash: run.hash(), status: run.state.status, ticks: run.state.tick }
  }, { root, replay: golden.replay })
  expect(result).toEqual({ hash: golden.hash, status: 'finished', ticks: golden.replay.ticks })
})
