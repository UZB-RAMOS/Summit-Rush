import { readdirSync, readFileSync } from 'node:fs'
import { CARS } from '@sr/content'
import { expect, test } from 'vitest'
import { botInput, DT, flatTrack, generateTrack, Recorder, runReplay, Simulation, type Input } from '../src/index.ts'

const car = CARS.cityCoupe
const IDLE: Input = { gas: false, brake: false }
const GAS: Input = { gas: true, brake: false }
const BRAKE: Input = { gas: false, brake: true }
const run = (sim: Simulation, input: Input, seconds: number) => {
  for (let i = 0; i < Math.round(seconds / DT); i++) sim.step(input)
}

test('turgan mashina tinchlanadi, osma yoʻlning oʻrtasida turadi', () => {
  const sim = new Simulation({ track: flatTrack(500), car })
  run(sim, IDLE, 3)
  expect(Math.abs(sim.state.speed)).toBeLessThan(0.05)
  const { droop, bump } = car.suspension
  for (const w of [sim.state.front, sim.state.rear]) {
    const used = (w.travel + droop) / (droop + bump)
    expect(used).toBeGreaterThan(0.2)
    expect(used).toBeLessThan(0.7)
    expect(w.contact).toBe(true)
  }
})

test('tekis asfaltda 0–100 va 100–0', () => {
  const sim = new Simulation({ track: flatTrack(3000), car })
  run(sim, IDLE, 1)
  let t = 0
  while (sim.state.speed < 100 / 3.6 && t < 40) { sim.step(GAS); t += DT }
  const from = sim.state.chassis.x
  while (sim.state.speed > 0.7) sim.step(BRAKE)
  const stop = sim.state.chassis.x - from
  console.log(`0–100: ${t.toFixed(1)} s, 100–0: ${stop.toFixed(0)} m`)
  expect(t).toBeGreaterThan(8)
  expect(t).toBeLessThan(16)
  expect(stop).toBeGreaterThan(35)
  expect(stop).toBeLessThan(70)
})

test('toʻxtagach tormoz orqaga yurgizadi, gaz yana oldinga', () => {
  const sim = new Simulation({ track: flatTrack(500), car, startX: 60 })
  run(sim, BRAKE, 3)
  expect(sim.state.speed).toBeLessThan(-2)
  run(sim, GAS, 4)
  expect(sim.state.speed).toBeGreaterThan(2)
})

test('havoda gaz old qismni koʻtaradi, tormoz tushiradi', () => {
  for (const [input, sign] of [[GAS, 1], [BRAKE, -1]] as const) {
    const sim = new Simulation({ track: flatTrack(500), car })
    run(sim, IDLE, 1)
    for (const b of sim.world.bodies.getAll()) {
      const p = b.translation()
      b.setTranslation({ x: p.x, y: p.y + 12 }, true)
    }
    run(sim, input, 0.8)
    expect(sim.state.chassis.angle * sign).toBeGreaterThan(0.4)
  }
})

test('tomda 2 soniya yotish yurishni tugatadi', () => {
  const sim = new Simulation({ track: flatTrack(500), car })
  run(sim, IDLE, 0.5)
  const o = sim.vehicle.chassis.translation()
  for (const b of sim.world.bodies.getAll()) {
    const p = b.translation()
    b.setTranslation({ x: 2 * o.x - p.x, y: 2 * o.y - p.y + 1.6 }, true)
    b.setRotation(Math.PI, true)
  }
  run(sim, IDLE, 1.5)
  expect(sim.state.status).toBe('running')
  run(sim, IDLE, 3)
  expect(sim.state.status).toBe('crashed')
})

test('oddiy bot 10 ta trassaning hammasidan oʻtadi', () => {
  const rows: string[] = []
  const failed: number[] = []
  for (let seed = 1; seed <= 10; seed++) {
    const sim = new Simulation({ track: generateTrack(seed, 3000), car })
    let air = 0
    let top = 0
    while (sim.state.status === 'running' && sim.state.time < 400) {
      sim.step(botInput(sim))
      air = Math.max(air, sim.state.airborne)
      top = Math.max(top, sim.state.speed)
    }
    if (sim.state.status !== 'finished') failed.push(seed)
    rows.push(`${seed}: ${sim.state.status} ${sim.state.distance.toFixed(0)} m, ${sim.state.time.toFixed(0)} s, havoda ${air.toFixed(2)} s, ${(top * 3.6).toFixed(0)} km/soat`)
    sim.free()
  }
  console.log(rows.join('\n'))
  expect(failed).toEqual([])
})

test('yozuv qayta oʻynatilganda aynan bir xil natija', () => {
  const sim = new Simulation({ track: generateTrack(5, 1000), car })
  const rec = new Recorder(5, 1000)
  for (let i = 0; i < 60 / DT && sim.state.status === 'running'; i++) {
    const input = botInput(sim)
    rec.push(input)
    sim.step(input)
  }
  const replay = JSON.parse(JSON.stringify(rec.finish()))
  expect(runReplay(replay, car).hash()).toBe(sim.hash())
  expect(JSON.stringify(replay).length).toBeLessThan(8000)
})

test('sim ichida qurilmaga bogʻliq Math funksiyalari yoʻq', () => {
  const dir = new URL('../src/', import.meta.url)
  for (const f of readdirSync(dir)) {
    const code = readFileSync(new URL(f, dir), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
    expect(code.match(/Math\.(random|sin|cos|tan|atan2?|asin|acos|pow|hypot|exp|log\w*|cbrt)|\*\*/), f).toBeNull()
  }
})
