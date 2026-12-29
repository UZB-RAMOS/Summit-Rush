import { CARS, raceTrim, ROUTES, upgraded, upgradeCost, type Levels } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { botInput, DT, flatTrack, generateTrack, REWARD, Simulation, type Input, type Item, type SimEvent, type Track } from '../src/index.ts'

const car = CARS.cityCoupe
const GAS: Input = { gas: true, brake: false }
const IDLE: Input = { gas: false, brake: false }
const TURBO: Input = { gas: false, brake: false, turbo: true }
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
    const sim = new Simulation({ track: withItems([item('coin', 10, 0.75, 1), item('coin', 12, 0.75, 5), item('coin', 14, 6, 20)]), car })
    const events = run(sim, GAS, 6)
    expect(sim.state.chassis.x).toBeGreaterThan(30)
    expect(sim.state.coins).toBe(6)
    expect(events.filter((e) => e.kind === 'coin')).toHaveLength(2)
  })

  test('olmos alohida sanaladi, tanga va benzinga qoʻshilmaydi', () => {
    const sim = new Simulation({ track: withItems([item('gem', 20, 0.95, 1), item('gem', 24, 0.95, 1)]), car })
    const events = run(sim, GAS, 6)
    expect(sim.state).toMatchObject({ gems: 2, coins: 0 })
    expect(sim.state.fuel).toBeLessThan(1)
    expect(events.filter((e) => e.kind === 'gem')).toHaveLength(2)
  })

  test('kanistr bakni toʻldiradi', () => {
    const sim = new Simulation({ track: withItems([item('fuel', 150, 0.85)]), car })
    while (sim.state.chassis.x < 140) sim.step(GAS)
    expect(sim.state.fuel).toBeLessThan(0.8)
    while (sim.state.chassis.x < 155) sim.step(GAS)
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

  test('tomi yerga tegishi bilan yurish tugaydi', () => {
    const left = [0.35, 9].map((up) => {
      const sim = new Simulation({ track: withItems([], 1200), car })
      run(sim, IDLE, 0.3)
      lift(sim, up + 0.9, 0, Math.PI)
      run(sim, IDLE, 1.6)
      return [sim.state.cabin, sim.state.status] as const
    })
    for (const [, status] of left) expect(status).toBe('crashed')
  })
})

describe('turbo', () => {
  const on = (input: Input, seconds: number) => {
    const sim = new Simulation({ track: withItems([], 3000), car })
    run(sim, input, seconds)
    return sim.state
  }
  test('oʻzi gaz beradi va mashinani tezroq tortadi', () => {
    expect(on(TURBO, 4).speed).toBeGreaterThan(on(GAS, 4).speed * 1.5)
  })

  test('benzin oddiy yurishdan 2,5 barobar koʻp ketadi', () => {
    const used = [GAS, TURBO].map((input) => on(input, 6).fuel - on(input, 9).fuel)
    expect(used[1] / used[0]).toBeCloseTo(2.5, 1)
  })

  test('tormoz bosilsa yoki benzin tugasa ishlamaydi', () => {
    expect(on({ gas: false, brake: true, turbo: true }, 1).boost).toBe(0)
    const sim = new Simulation({ track: withItems([]), car })
    sim.vehicle.fuel = 0
    run(sim, TURBO, 1)
    expect(sim.state.boost).toBe(0)
  })

})

describe('havoda uchish', () => {
  /** Yerdan `up` metr balandda, `speed` m/s tezlikda qo'yib yuborilgan mashina. */
  const aloft = (up = 8, speed = 20, spec = car) => {
    const sim = new Simulation({ track: withItems([], 6000), car: spec })
    run(sim, IDLE, 0.5)
    lift(sim, up)
    for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: speed, y: 0 }, true)
    return sim
  }
  const UP: Input = { gas: true, brake: false, turbo: true }
  const DOWN: Input = { gas: false, brake: true, turbo: true }

  test('turbo havoda ham itaradi va mashinani ushlab turadi', () => {
    const [plain, turbo] = [IDLE, TURBO].map((input) => { const s = aloft(); run(s, input, 1.2); return s.state })
    expect(turbo.boost).toBe(1)
    expect(turbo.chassis.y).toBeGreaterThan(plain.chassis.y + 4)
    expect(turbo.speed).toBeGreaterThan(20 + 4)
  })

  test('gaz bilan balandlaydi, tormoz bilan pastga shoʻngʻiydi', () => {
    const at = [UP, TURBO, DOWN].map((input) => { const s = aloft(7); run(s, input, 1.7); return s.state.chassis })
    expect(at[0].y).toBeGreaterThan(at[1].y + 1)
    expect(at[1].y).toBeGreaterThan(at[2].y + 1)
    expect(at[0].y).toBeGreaterThan(7)
  })

  test('turboda burnini tekis ushlaydi, agʻdarilib ketayotgan mashina ham oʻnglanadi', () => {
    for (const input of [TURBO, UP, DOWN]) {
      const sim = aloft(16)
      run(sim, input, 2)
      expect(Math.abs(sim.state.chassis.angle)).toBeLessThan(0.75)
    }
    const sim = aloft(16)
    lift(sim, 0, 1, 1.3)
    run(sim, TURBO, 2.2)
    expect(Math.abs(sim.state.chassis.angle)).toBeLessThan(0.5)
  })

  test('turbosiz gaz va tormoz avvalgidek aylantiradi: triklar joyida', () => {
    const sim = aloft(16)
    run(sim, GAS, 1)
    expect(sim.state.chassis.angle).toBeGreaterThan(1.1)
    expect(sim.state.boost).toBe(0)
  })

  test('uchish kuchi toʻrt soniyacha yetadi va yerda qayta toʻladi', () => {
    const sim = aloft(16)
    expect(sim.state.flight).toBe(1)
    run(sim, UP, 2)
    expect(sim.state.flight).toBeGreaterThan(0.3)
    expect(sim.state.flight).toBeLessThan(0.65)
    let flown = 2
    while (sim.state.boost > 0 && flown < 9) { run(sim, UP, 0.1); flown += 0.1 }
    expect(flown).toBeGreaterThan(3)
    expect(flown).toBeLessThan(5)
    expect(sim.state.flight).toBe(0)
    // Kuch tugagach ham bosib turilgan turbo mashinani ag'darib yubormaydi.
    while (!sim.state.rear.contact && sim.state.time < 30) { run(sim, UP, 0.1); expect(Math.abs(sim.state.chassis.angle)).toBeLessThan(0.9) }
    run(sim, IDLE, 4.5)
    expect(sim.state.status).toBe('running')
    expect(sim.state.flight).toBe(1)
  })

  test('osmonga chiqib ketmaydi va eng yuqori tezlikdan oshmaydi', () => {
    for (const c of [car, CARS.tovron, CARS.karvon]) {
      const sim = aloft(10, c.top * 0.9, c)
      let top = 0
      let fast = 0
      while (sim.state.status === 'running' && sim.state.time < 10) { sim.step(UP); top = Math.max(top, sim.state.chassis.y); fast = Math.max(fast, sim.state.speed) }
      expect(top).toBeLessThan(34)
      expect(fast).toBeLessThan(c.top * 1.12)
      sim.free()
    }
  })

  test('benzin tugasa uchib boʻlmaydi', () => {
    const sim = aloft(16)
    sim.vehicle.fuel = 0
    run(sim, UP, 1)
    expect(sim.state.boost).toBe(0)
  })
})

test('birga poygada hamma mashina ozgina, birdek pasayadi: tezlik, turbo va uchish', () => {
  for (const c of Object.values(CARS)) {
    const r = raceTrim(c)
    expect(r.top / c.top).toBeCloseTo(0.94)
    expect(r.horsepower / c.horsepower).toBeCloseTo(0.92, 1)
    expect([r.thrust, r.wings]).toEqual([0.85, 0.85])
    expect(r).toMatchObject({ mass: c.mass, grip: c.grip, tank: c.tank, hull: c.hull })
  }
  const far = (spec: typeof car, input: Input, seconds: number, up = 0) => {
    const sim = new Simulation({ track: withItems([], 6000), car: spec })
    if (up) lift(sim, up)
    run(sim, input, seconds)
    return sim.state.chassis
  }
  const ratio = far(raceTrim(car), TURBO, 8).x / far(car, TURBO, 8).x
  expect(ratio).toBeGreaterThan(0.8)
  expect(ratio).toBeLessThan(0.97)
  expect(far(raceTrim(car), TURBO, 1.5, 9).y).toBeLessThan(far(car, TURBO, 1.5, 9).y)
})

describe('yaxshilash', () => {
  const full: Levels = [10, 10, 10, 10, 10]
  test('dvigatel va shina tezlanishni, bak masofani oshiradi', () => {
    const time = (c: typeof car) => {
      const sim = new Simulation({ track: withItems([], 2500), car: c })
      while (sim.state.speed < 15) sim.step(GAS)
      return [sim.state.time, sim.state.fuel]
    }
    expect(time(upgraded(car, full) as typeof car)[0]).toBeLessThan(time(car)[0] * 0.95)
    expect(upgraded(car, full).tank).toBeGreaterThan(car.tank * 1.5)
  })
  test('narx daraja sari oshadi', () => {
    for (let l = 1; l < 10; l++) expect(upgradeCost(car, l)).toBeGreaterThan(upgradeCost(car, l - 1))
    expect(upgradeCost(CARS.tovron, 0)).toBeGreaterThan(upgradeCost(car, 0))
  })
})

describe('tezlik hayotdagi bilan bir xil', () => {
  test.each(Object.entries(CARS))('%s tekis yoʻlda jadvaldagi tezlikka yetadi va undan oshmaydi', (_, c) => {
    const sim = new Simulation({ track: withItems([], 9000), car: c })
    let fastest = 0
    while (sim.state.chassis.x < 8800 && sim.state.time < 70) { sim.step(TURBO); sim.vehicle.fuel = 1; fastest = Math.max(fastest, sim.state.speed) }
    expect(Math.abs(fastest * 3.6 - c.kmh)).toBeLessThan(c.kmh * 0.01)
    expect(sim.state.gear).toBe(c.gears.length)
    sim.free()
  })

  test('tik tushishda ham belgilangan tezlikdan deyarli oshmaydi', () => {
    for (const c of [car, CARS.serenat, CARS.tovron]) {
      const r = ROUTES[2]
      const sim = new Simulation({ track: { ...generateTrack(r.seed, r.length, r.hard, r.id) }, car: c })
      let fastest = 0
      while (sim.state.status === 'running' && sim.state.time < 60) { sim.step(botInput(sim)); if (sim.state.rear.contact) fastest = Math.max(fastest, sim.state.speed) }
      expect(fastest).toBeLessThan(c.top * 1.12)
      sim.free()
    }
  })

  test('dvigatel darajasi eng yuqori tezlikni ham oshiradi', () => {
    expect(upgraded(car, [10, 0, 0, 0, 0]).top / car.top).toBeCloseTo(1.15)
  })
})

test('yoʻllar ketma-ket ochiladi', () => {
  expect(ROUTES[0].unlock).toBe(0)
  for (let i = 1; i < ROUTES.length; i++) expect(ROUTES[i].unlock).toBeLessThanOrEqual(ROUTES[i - 1].length)
})
