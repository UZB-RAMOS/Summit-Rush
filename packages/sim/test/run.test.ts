import { CARS, raceTrim, ROUTES, surfaceId, upgraded, upgradeCost, type Levels } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { botInput, DT, flatTrack, generateTrack, LANES, REWARD, SIDE_LIMIT, Simulation, START_LANE, type Input, type Item, type SimEvent, type Track } from '../src/index.ts'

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
    // To'liq aylanish faqat rul bilan: o'ngga bosib turiladi, oxirida qo'yib yuboriladi.
    let turned = 0
    do { sim.step({ ...GAS, right: turned < 4.6 }); turned += sim.vehicle.chassis.angvel() * DT } while (!sim.state.rear.contact && !sim.state.front.contact)
    const trick = run(sim, IDLE, 2).find((e) => e.kind === 'trick')
    expect(trick).toMatchObject({ flips: 1 })
    expect(sim.state.coins).toBeGreaterThanOrEqual(REWARD.flip)
    expect(sim.state.status).toBe('running')
  })

  test('tomi yerga tegishi bilan yurish tugaydi', () => {
    const left = [0.35, 1.2].map((up) => {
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

  test('benzin oddiy gazdagidek ketadi', () => {
    const used = [GAS, TURBO].map((input) => on(input, 1).fuel - on(input, 4).fuel)
    expect(used[1] / used[0]).toBeCloseTo(1, 2)
  })

  test('toʻla balon 10 soniyaga yetadi va 17 soniyada 0 dan toʻladi', () => {
    const sim = new Simulation({ track: withItems([], 9000), car })
    run(sim, TURBO, 9.9)
    expect(sim.state.boost).toBe(1)
    run(sim, TURBO, 0.2)
    expect(sim.state.nitro).toBeLessThan(0.02)
    run(sim, IDLE, 16.8)
    expect(sim.state.nitro).toBeLessThan(1)
    run(sim, IDLE, 0.3)
    expect(sim.state.nitro).toBe(1)
  })

  test('boʻsh balon tugma bosib turilsa ham uzuq-yuluq yonmaydi: qoʻyib yuborilsa yoki toʻlsa yonadi', () => {
    const sim = new Simulation({ track: withItems([], 9000), car })
    const full = () => { sim.vehicle.fuel = 1 }
    run(sim, TURBO, 10.5); full()
    for (let i = 0; i < 15 / DT; i++) { sim.step(TURBO); expect(sim.state.boost).toBe(0) }
    full(); run(sim, TURBO, 2.5)
    expect(sim.state.boost).toBe(1)
    run(sim, TURBO, 9); full(); run(sim, IDLE, 3)
    run(sim, TURBO, 0.5)
    expect(sim.state.boost).toBe(1)
  })

  test('tormoz bosilsa yoki benzin tugasa ishlamaydi', () => {
    expect(on({ gas: false, brake: true, turbo: true }, 1).boost).toBe(0)
    const sim = new Simulation({ track: withItems([]), car })
    sim.vehicle.fuel = 0
    run(sim, TURBO, 1)
    expect(sim.state.boost).toBe(0)
  })

})

describe('havodagi turbo', () => {
  /** Yerdan `up` metr balandda, `speed` m/s tezlikda qo'yib yuborilgan mashina. */
  const aloft = (up = 8, speed = 20, spec = car) => {
    const sim = new Simulation({ track: withItems([], 6000), car: spec })
    run(sim, IDLE, 0.5)
    lift(sim, up)
    for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: speed, y: 0 }, true)
    return sim
  }
  const UP: Input = { gas: true, brake: false, turbo: true }

  test('faqat oldinga itaradi, mashinani koʻtarib turmaydi', () => {
    const [plain, turbo, up] = [IDLE, TURBO, UP].map((input) => { const s = aloft(); run(s, input, 1); return s.state })
    expect(turbo.boost).toBe(1)
    expect(turbo.chassis.x).toBeGreaterThan(plain.chassis.x + 0.3)
    expect(Math.abs(turbo.chassis.y - plain.chassis.y)).toBeLessThan(0.3)
    expect(up.chassis.y).toBeLessThan(plain.chassis.y + 0.3)
  })

  test('pedal qoʻyib yuborilsa agʻdarilib ketayotgan mashina ham oʻzi oʻnglanadi', () => {
    const sim = aloft(30)
    lift(sim, 0, 1, 1.3)
    run(sim, IDLE, 2)
    expect(Math.abs(sim.state.chassis.angle)).toBeLessThan(0.3)
  })

  test('gaz burunni koʻtaradi, tormoz tushiradi', () => {
    const [up, flat, down] = [TURBO, IDLE, { gas: false, brake: true }].map((input) => { const s = aloft(16); run(s, input, 1); return s.state.chassis.angle })
    expect(up).toBeGreaterThan(flat + 0.2)
    expect(down).toBeLessThan(flat - 0.2)
  })

  test('pedal bosib turilsa ham mashina havoda dumalab ketmaydi: burun chegarada toʻxtaydi', () => {
    for (const input of [GAS, TURBO, { gas: false, brake: true }]) {
      const sim = aloft(120)
      let most = 0
      for (let i = 0; i < 2.5 / DT; i++) { sim.step(input); most = Math.max(most, Math.abs(sim.state.chassis.angle)) }
      expect(sim.state.airborne).toBeGreaterThan(2)
      expect(most).toBeGreaterThan(0.3)
      expect(most).toBeLessThan(0.6)
    }
  })

  test('65° gacha qiyshayib tushgan mashina gʻildiragiga qaytadi, agʻdarilmaydi', () => {
    for (const key of ['cityCoupe', 'supra', 'karvon'] as const) for (const deg of [-60, -45, -30, 30, 45, 60]) for (const input of [IDLE, GAS]) {
      const sim = new Simulation({ track: withItems([], 3000), car: CARS[key] })
      run(sim, IDLE, 1)
      lift(sim, 1.5, 0, (deg * Math.PI) / 180)
      for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 18, y: 0 }, true)
      run(sim, input, 3)
      expect(sim.state.status, `${key} ${deg}`).toBe('running')
      expect(Math.abs(sim.state.chassis.angle)).toBeLessThan(0.3)
      sim.free()
    }
  })

  test('eng yuqori tezlikdan oshmaydi', () => {
    for (const c of [car, CARS.tovron, CARS.karvon]) {
      const sim = aloft(10, c.top * 0.9, c)
      let fast = 0
      while (sim.state.status === 'running' && sim.state.time < 10) { sim.step(UP); fast = Math.max(fast, sim.state.speed) }
      expect(fast).toBeLessThan(c.top * 1.12)
      sim.free()
    }
  })

  test('benzin tugasa ishlamaydi', () => {
    const sim = aloft(16)
    sim.vehicle.fuel = 0
    run(sim, UP, 1)
    expect(sim.state.boost).toBe(0)
  })
})

test('birga poygada hamma mashina ozgina, birdek pasayadi: tezlik va turbo', () => {
  for (const c of Object.values(CARS)) {
    const r = raceTrim(c)
    expect(r.top / c.top).toBeCloseTo(0.94)
    expect(r.horsepower / c.horsepower).toBeCloseTo(0.92, 1)
    expect(r.thrust / c.thrust).toBeCloseTo(0.85)
    expect(r).toMatchObject({ mass: c.mass, grip: c.grip, tank: c.tank, hull: c.hull })
  }
  const far = (spec: typeof car, input: Input, seconds: number) => {
    const sim = new Simulation({ track: withItems([], 6000), car: spec })
    run(sim, input, seconds)
    return sim.state.chassis
  }
  const ratio = far(raceTrim(car), TURBO, 8).x / far(car, TURBO, 8).x
  expect(ratio).toBeGreaterThan(0.8)
  expect(ratio).toBeLessThan(0.97)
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
    expect(upgraded(car, [10, 0, 0, 0, 0]).top / car.top).toBeCloseTo(1.2)
  })
})

test('yoʻllar ketma-ket ochiladi', () => {
  expect(ROUTES[0].unlock).toBe(0)
  for (let i = 1; i < ROUTES.length; i++) expect(ROUTES[i].unlock).toBeLessThanOrEqual(ROUTES[i - 1].length)
})

describe('ogʻirlik va yer', () => {
  const swing = (key: 'karvon' | 'trassa') => {
    const sim = new Simulation({ track: withItems([], 2500), car: CARS[key] })
    run(sim, IDLE, 1)
    let [squat, dive] = [0, 0]
    while (sim.state.speed < 20) { sim.step(GAS); squat = Math.max(squat, sim.state.chassis.angle) }
    while (sim.state.speed > 1) { sim.step({ gas: false, brake: true }); dive = Math.min(dive, sim.state.chassis.angle) }
    return [squat, -dive]
  }
  test('gazda orqasi choʻkadi, tormozda oldi egiladi, ogʻir mashinada koʻproq', () => {
    const [heavy, light] = [swing('karvon'), swing('trassa')]
    for (const [i, least] of [0.05, 0.08].entries()) {
      expect(heavy[i]).toBeGreaterThan(least)
      expect(heavy[i]).toBeLessThan(0.2)
      expect(heavy[i]).toBeGreaterThan(light[i] * 1.8)
    }
  })

  test('qor va loyda gʻildirak koʻproq sirpanadi, gazni oʻlchab bosgan tezroq ketadi', () => {
    const on = (key: string, careful: boolean) => {
      const id = surfaceId(key as 'snow')
      const flat = withItems([], 2500)
      const sim = new Simulation({ track: { ...flat, surface: new Uint8Array(flat.xs.length).fill(id), surfaceAt: () => id }, car })
      run(sim, IDLE, 0.5)
      let spin = 0
      while (sim.state.speed < 15 && sim.state.time < 40) {
        const slip = Math.abs(sim.state.front.slip)
        spin = Math.max(spin, slip)
        sim.step({ gas: !careful || slip < 1, brake: false })
      }
      return { time: sim.state.time, spin }
    }
    for (const key of ['snow', 'mud']) {
      expect(on(key, false).time).toBeGreaterThan(on('asphalt', false).time * 1.6)
      expect(on(key, true).time).toBeLessThan(on(key, false).time * 0.95)
    }
  })
})

test('kuchli mashina nitro bilan ham yoʻldan uchib ketmaydi', () => {
  for (const [key, map] of [['vetta', 7], ['hyper', 1], ['tovron', 0], ['libellula', 5]] as const) {
    const r = ROUTES[map]
    const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car: CARS[key] })
    let [air, long] = [0, 0]
    while (sim.state.status === 'running' && sim.state.time < 200) { sim.step(sim.state.airborne > 0.2 ? IDLE : TURBO); sim.vehicle.fuel = 1; long = Math.max(long, sim.state.airborne); if (sim.state.airborne > 0) air++ }
    expect(long, key).toBeLessThan(2)
    expect(air / sim.state.tick, key).toBeLessThan(0.35)
    sim.free()
  }
})

describe('havo va qoʻnish', () => {
  const far = (key: 'hyper', input: (s: Simulation) => Input) => {
    const [r] = ROUTES
    const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car: CARS[key] })
    while (sim.state.status === 'running' && sim.state.time < 200) sim.step(input(sim))
    const { status, time } = sim.state
    sim.free()
    return { status, time }
  }

  test('nitroni bosib turgan ham agʻdarilmaydi, lekin havoda qoʻyib yuborgan marraga oldinroq yetadi', () => {
    const [held, eased] = [far('hyper', () => TURBO), far('hyper', (s) => (s.state.airborne > 0.2 ? IDLE : TURBO))]
    expect([held.status, eased.status]).toEqual(['finished', 'finished'])
    expect(eased.time).toBeLessThan(held.time * 0.97)
  })

  test('parvoz tekis yoy: chiqishda ham, tushishda ham bir xil tortiladi', () => {
    const sim = new Simulation({ track: withItems([], 6000), car: CARS.supra })
    while (sim.state.speed < 45) sim.step(TURBO)
    const fall = (vy: number) => {
      for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 45, y: vy }, true)
      sim.step(IDLE)
      const from = sim.vehicle.chassis.linvel().y
      run(sim, IDLE, 0.2)
      return (from - sim.vehicle.chassis.linvel().y) / 0.2
    }
    lift(sim, 30, 0, 0)
    const [up, down] = [fall(12), fall(-12)]
    expect(Math.abs(up - down)).toBeLessThan(1.2)
    expect(up).toBeGreaterThan(11)
  })

  test('silliq qoʻngan mashina oldinga otiladi, ketma-ketlari sanaladi, qiyshiq qoʻnsa hisob nolga tushadi', () => {
    const land = (sim: Simulation, angle: number) => {
      lift(sim, 3.5, 0, angle)
      for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 20, y: 0 }, true)
      sim.events.length = 0
      return run(sim, IDLE, 2.5).filter((e) => e.kind === 'smooth').map((e) => e.value)
    }
    const sim = new Simulation({ track: withItems([], 6000), car })
    run(sim, GAS, 1)
    expect([land(sim, 0), land(sim, 0)]).toEqual([[1], [2]])
    land(sim, 0.9)
    expect(sim.state.combo).toBe(0)
    const speed = (dash: number) => { const s = new Simulation({ track: withItems([], 3000), car }); run(s, GAS, 4); s.vehicle.dash = dash; run(s, GAS, 0.7); return s.state.speed }
    expect(speed(0.7)).toBeGreaterThan(speed(0) + 1.5)
  })
})

describe('rul', () => {
  const LEFT: Input = { gas: true, brake: false, left: true }
  const RIGHT: Input = { gas: true, brake: false, right: true }
  const after = (input: Input, seconds: number, track = withItems([], 3000)) => { const sim = new Simulation({ track, car }); run(sim, input, seconds); return sim.state }

  test('A chapga, D oʻngga buradi, rul qoʻyilsa mashina yoʻl boʻylab toʻgʻrilanadi', () => {
    const [l, m, r] = [LEFT, GAS, RIGHT].map((i) => after(i, 3).z)
    expect(l).toBeLessThan(m - 2)
    expect(r).toBeGreaterThan(m + 2)
    const sim = new Simulation({ track: withItems([], 3000), car })
    run(sim, GAS, 3)
    run(sim, LEFT, 0.4)
    expect(sim.state.yaw).toBeLessThan(-0.05)
    run(sim, GAS, 1)
    expect(Math.abs(sim.state.yaw)).toBeLessThan(0.01)
  })

  test('yoʻldan chiqib ketmaydi, joyida turgan mashina yonga surilmaydi', () => {
    expect(Math.abs(after(LEFT, 9).z)).toBeLessThanOrEqual(SIDE_LIMIT)
    expect(after(RIGHT, 9).z).toBeLessThanOrEqual(SIDE_LIMIT)
    expect(after({ gas: false, brake: false, left: true }, 2).z).toBeCloseTo(START_LANE, 1)
  })

  test('buyum faqat oʻz qatoridan olinadi', () => {
    const lane = (z: number) => ({ ...item('coin', 60, 0.75, 5), z })
    const coins = (z: number, input = GAS) => after(input, 7, withItems([lane(z)])).coins
    expect(coins(START_LANE)).toBe(5)
    expect(coins(LANES[0])).toBe(0)
    expect(coins(LANES[0], LEFT)).toBe(5)
  })

  test('havoda A oldinga, D orqaga toʻliq salto qildiradi, qoʻyib yuborilsa oʻnglanadi', () => {
    for (const [side, way] of [['right', 1], ['left', -1]] as const) for (const turbo of [false, true]) {
      const sim = new Simulation({ track: withItems([], 6000), car: CARS.supra })
      while (sim.state.speed < 45) sim.step(TURBO)
      lift(sim, 40, 0, 0)
      for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 45, y: 0 }, true)
      const { z } = sim.state
      let turned = 0
      for (let i = 0; i < 400 && turned < 5; i++) { sim.step({ gas: false, brake: false, turbo, [side]: true }); turned += sim.vehicle.chassis.angvel() * way * DT }
      expect(turned).toBeGreaterThanOrEqual(5)
      run(sim, { gas: false, brake: false, turbo }, 0.7)
      expect(Math.cos(sim.state.chassis.angle)).toBeGreaterThan(0.95)
      expect(Math.abs(sim.state.z - z)).toBeLessThan(1)
      sim.free()
    }
  })

  test('oʻxshamagan salto: yonboshlab yoki teskari tushgan mashina portlaydi, tekis tushgani yuradi', () => {
    for (const side of ['right', 'left'] as const) for (const up of [3, 5, 8]) for (const hold of [0.25, 0.4, 0.55, 0.7, 0.85, 1]) {
      const sim = new Simulation({ track: withItems([], 6000), car: CARS.m8 })
      run(sim, GAS, 2)
      lift(sim, up)
      for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 30, y: 3 }, true)
      let tilt = 1
      for (let t = 0; t < 6; t += DT) {
        sim.step({ gas: false, brake: false, [side]: t < hold })
        if (t > 0.2 && (sim.state.airborne === 0 || sim.vehicle.bodyContact)) { tilt = Math.cos(sim.state.chassis.angle); break }
      }
      if (tilt < 0.4) expect(sim.state.status).toBe('crashed')
      else if (tilt > 0.9) { run(sim, GAS, 1); expect(sim.state.status).toBe('running') }
      sim.free()
    }
  })

  test('tez ketayotganda ham havoda gaz burunni koʻtaradi, tormoz tushiradi', () => {
    for (const turbo of [false, true]) {
      const [up, down] = [true, false].map((gas) => {
        const sim = new Simulation({ track: withItems([], 6000), car: CARS.supra })
        while (sim.state.speed < 45) sim.step(TURBO)
        lift(sim, 30, 0, 0)
        for (const b of sim.world.bodies.getAll()) b.setLinvel({ x: 45, y: 0 }, true)
        run(sim, gas ? { gas, brake: false, turbo } : { gas, brake: true }, 0.7)
        return sim.state.chassis.angle
      })
      expect(up).toBeGreaterThan(0.2)
      expect(down).toBeLessThan(-0.2)
    }
  })
})
