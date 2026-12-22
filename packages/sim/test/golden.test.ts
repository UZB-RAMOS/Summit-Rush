import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { botInput, generateTrack, PHYSICS_VERSION, Recorder, runReplay, Simulation } from '../src/index.ts'

const file = new URL('./golden.json', import.meta.url)

/**
 * golden.json — 3 km lik yurish yozuvi va uning nazorat yig'indisi. Brauzer testlari ham shu faylga solishtiradi.
 * Fizika ataylab o'zgartirilsa: PHYSICS_VERSION ni oshiring va GOLDEN=1 bilan yangilang.
 */
test('namunaviy yurish nazorat yigʻindisi oʻzgarmagan', () => {
  const car = CARS.cityCoupe
  if (process.env.GOLDEN || !existsSync(file)) {
    const track = generateTrack(11, 3000)
    const sim = new Simulation({ track, car })
    const rec = new Recorder(track, car)
    while (sim.state.status === 'running' && sim.state.time < 400) {
      const input = botInput(sim)
      rec.push(input)
      sim.step(input)
    }
    writeFileSync(file, JSON.stringify({ replay: rec.finish(), hash: sim.hash() }))
  }
  const golden = JSON.parse(readFileSync(file, 'utf8'))
  expect(golden.replay.version).toBe(PHYSICS_VERSION)
  const sim = runReplay(golden.replay)
  expect(sim.state.status).toBe('finished')
  expect(sim.hash()).toBe(golden.hash)
})
