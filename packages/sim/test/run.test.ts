import { CARS, ROUTES, upgraded, upgradeCost, type Levels } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { DT, flatTrack, REWARD, Simulation, type Input, type Item, type SimEvent, type Track } from '../src/index.ts'

const car = CARS.cityCoupe
const GAS: Input = { gas: true, brake: false }
const IDLE: Input = { gas: false, brake: false }
const withItems = (items: Item[], length = 1200): Track => ({ ...flatTrack(length), items })
const item = (kind: Item['kind'], x: number, y = 0, value = 0): Item => ({ kind, x, y, value })
function run(sim: Simulation, input: Input, seconds: number): SimEvent[] {
  for (let i = 0; i < seconds / DT; i++) sim.step(input)
  return sim.events
}
const lift = (sim: Simulation, up: number, spin = 0, angle = 0, rise = 0) => {
  const o = { ...sim.vehicle.chassis.translation() }
  for (const b of sim.world.bodies.getAll()) {
    const p = b.translation()
    const [x, y] = [p.x - o.x, p.y - o.y]
    b.setTranslation({ x: o.x + x * Math.cos(angle) - y * Math.sin(angle), y: o.y + up + x * Math.sin(angle) + y * Math.cos(angle) }, true)
    b.setRotation(angle, true)
    const [rx, ry] = [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
    b.setLinvel({ x: -spin * ry, y: rise + spin * rx }, true)
    b.setAngvel(spin, true)
  }
}

describe('tanga va benzin', () => {
  test('har tanga bir marta olinadi, uzoqdagisi olinmaydi', () => {
    const sim = new Simulation({ track: withItems([item('coin', 10, 0.75, 5), item('coin', 12, 0.75, 25), item('coin', 14, 6, 100)]), car })
    const events = run(sim, GAS, 6)
    expect(sim.state.chassis.x).toBeGreaterThan(30)
    expect(sim.state.coins).toBe(30)
    expect(events.filter((e) => e.kind === 'coin')).toHaveLength(2)
  })

  test('kanistr bakni toʻldiradi', () => {
    const sim = new Simulation({ track: withItems([item('fuel', 90, 0.85)]), car })
    while (sim.state.chassis.x < 80) sim.step(GAS)
    expect(sim.state.fuel).toBeLessThan(0.8)
    while (sim.state.chassis.x < 95) sim.step(GAS)
    expect(sim.state.fuel).toBeGreaterThan(0.95)
  })

  test('benzin tugasa dvigatel oʻchadi, mashina toʻxtagach yurish tugaydi', () => {
    const sim = new Simulation({ track: withItems([], 3000), car })
    sim.vehicle.fuel = 0.05
    let dry = 0
    for (let i = 0; i < 40 / DT && sim.state.status === 'running'; i++) {
      sim.step(GAS)
      if (sim.state.fuel === 0 && !dry) dry = sim.state.speed
    }
    expect(dry).toBeGreaterThan(1)
    expect(sim.state.status).toBe('empty')
  })

  test('joyida turgan mashinaning ham benzini ketadi va oxiri tugaydi', () => {
    const sim = new Simulation({ track: withItems([]), car })
    run(sim, IDLE, 10)
    expect(Math.abs(sim.state.chassis.x)).toBeLessThan(0.5)
    expect(sim.state.fuel).toBeLessThan(0.95)
    for (let i = 0; i < 400 / DT && sim.state.status === 'running'; i++) sim.step(IDLE)
    expect(sim.state.status).toBe('empty')
  })

  test('gaz bosilmasa benzin sekinroq ketadi', () => {
    const [a, b] = [IDLE, GAS].map((input) => {
      const sim = new Simulation({ track: withItems([]), car })
      run(sim, input, 5)
      return 1 - sim.state.fuel
    })
    expect(b / a).toBeGreaterThan(2)
  })

  test('har 500 metrda mukofot va benzin', () => {
    const sim = new Simulation({ track: withItems([], 1200), car })
    while (sim.state.distance < 499) sim.step(GAS)
    const { fuel, coins } = sim.state
    run(sim, GAS, 0.2)
    expect(sim.state.coins).toBe(coins + REWARD.checkpoint)
    expect(sim.state.fuel).toBeGreaterThan(Math.min(1, fuel + 0.2))
  })
})

describe('trik va kabina', () => {
  test('toʻliq aylanib eson qoʻngan mashina mukofot oladi', () => {
    const sim = new Simulation({ track: withItems([], 1200), car })
    run(sim, IDLE, 0.5)
    lift(sim, 0.8, 5.35, 0, 5.2) // tramplindan otilgandek
    // Havoda gaz ushlab turiladi: aylanish tezligi so'nmaydi, xuddi o'yinchidagidek.
    do sim.step(GAS); while (!sim.state.rear.contact && !sim.state.front.contact)
    const trick = run(sim, IDLE, 2).find((e) => e.kind === 'trick')
    expect(trick).toMatchObject({ flips: 1 })
    expect(sim.state.coins).toBeGreaterThanOrEqual(REWARD.flip)
    expect(sim.state.status).toBe('running')
  })

  test('tomga qattiq tushish darhol tugatadi, yengil tegish faqat kamaytiradi', () => {
    const left = [0.35, 9].map((up) => {
      const sim = new Simulation({ track: withItems([], 1200), car })
      run(sim, IDLE, 0.3)
      lift(sim, up + 0.9, 0, Math.PI)
      run(sim, IDLE, 1.6)
      return [sim.state.cabin, sim.state.status] as const
    })
    expect(left[0][0]).toBeGreaterThan(20)
    expect(left[0][0]).toBeLessThan(100)
    expect(left[0][1]).toBe('running')
    expect(left[1]).toEqual([0, 'crashed'])
  })
})

describe('yaxshilash', () => {
  const full: Levels = [10, 10, 10, 10, 10]
  test('dvigatel va shina tezlanishni, bak masofani oshiradi', () => {
    const time = (c: typeof car) => {
      const sim = new Simulation({ track: withItems([], 2500), car: c })
      while (sim.state.speed < 25) sim.step(GAS)
      return [sim.state.time, sim.state.fuel]
    }
    expect(time(upgraded(car, full) as typeof car)[0]).toBeLessThan(time(car)[0] * 0.8)
    expect(upgraded(car, full).tank).toBeGreaterThan(car.tank * 1.5)
  })
  test('narx daraja sari oshadi', () => {
    for (let l = 1; l < 10; l++) expect(upgradeCost(car, l)).toBeGreaterThan(upgradeCost(car, l - 1))
    expect(upgradeCost(CARS.tovron, 0)).toBeGreaterThan(upgradeCost(car, 0))
  })
})

test('eng yuqori tezlik mashinaga bogʻliq, kutubxona chegarasiga emas', () => {
  const top = [car, CARS.tovron].map((c) => {
    const sim = new Simulation({ track: withItems([], 3000), car: c })
    for (let i = 0; i < 25 / DT; i++) { sim.step(GAS); sim.vehicle.fuel = 1 }
    return sim.state.speed * 3.6
  })
  expect(top[0]).toBeGreaterThan(150)
  expect(top[1]).toBeGreaterThan(220)
})

test('yoʻllar ketma-ket ochiladi', () => {
  expect(ROUTES[0].unlock).toBe(0)
  for (let i = 1; i < ROUTES.length; i++) expect(ROUTES[i].unlock).toBeLessThanOrEqual(ROUTES[i - 1].length)
})
