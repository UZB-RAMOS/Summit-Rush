import { CARS } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { DT, flatTrack, Simulation, type Input, type Item, type Track } from '../src/index.ts'

const car = CARS.cityCoupe
const GAS: Input = { gas: true, brake: false }
const IDLE: Input = { gas: false, brake: false }
const withItems = (items: Item[], length = 1200): Track => ({ ...flatTrack(length), items })
const item = (kind: Item['kind'], x: number, y = 0): Item => ({ kind, x, y, value: 0, tilt: 0 })

describe('toʻsiqlar', () => {
  test.each(['ramp', 'rock', 'log'] as const)('%s ustidan har bir mashina oʻta oladi', (kind) => {
    for (const c of Object.values(CARS))
      for (const speed of [6, 16]) {
        const sim = new Simulation({ track: withItems([item(kind, 120)]), car: c })
        for (let i = 0; i < 40 / DT && sim.state.chassis.x < 135 && sim.state.status === 'running'; i++) sim.step(sim.state.speed < speed ? GAS : IDLE)
        expect(sim.state.chassis.x, `${c.name} ${speed} m/s`).toBeGreaterThan(134)
        expect(sim.state.status, c.name).toBe('running')
        sim.free()
      }
  })

  test('quti uyumi uchib ketadi va mashinani biroz sekinlatadi, toʻxtatib qoʻymaydi', () => {
    const boxes = [0, 1, 2].map((i) => item('crate', 100 + (i % 2) * 0.12, 0.35 + i * 0.68))
    const speeds = [[], boxes].map((items) => {
      const sim = new Simulation({ track: withItems(items), car })
      while (sim.state.chassis.x < 108) sim.step(GAS)
      if (items.length) {
        expect(sim.events.some((e) => e.kind === 'hit')).toBe(true)
        expect(Math.max(...sim.loose.map((o) => o.x))).toBeGreaterThan(101)
      }
      return sim.state.speed
    })
    expect(speeds[1]).toBeLessThan(speeds[0] - 0.4)
    expect(speeds[1]).toBeGreaterThan(speeds[0] * 0.7)
  })
})
