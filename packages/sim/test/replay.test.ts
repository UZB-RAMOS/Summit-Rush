import { CARS, raceTrim, ROUTES, upgraded } from '@sr/content'
import { expect, test } from 'vitest'
import { botInput, decodeReplay, DT, encodeReplay, generateTrack, Recorder, runReplay, Simulation } from '../src/index.ts'

const [route] = ROUTES
const track = generateTrack(route.seed, route.length, route.hard, route.id)

/** Botni haydaydi; `until` bajarilganda to'xtaydi. */
function ride(sim: Simulation, rec: Recorder, until: (s: Simulation) => boolean): void {
  while (sim.state.status === 'running' && !until(sim)) {
    const input = botInput(sim)
    rec.push(input)
    sim.step(input)
  }
}

test('nazorat nuqtasidan davom etish: tanga saqlanadi, masofa shu nuqtadan sanaladi, yozuv ham aynan takrorlanadi', () => {
  const cut = new Simulation({ track, car: CARS.cityCoupe })
  const log = new Recorder(track, CARS.cityCoupe)
  ride(cut, log, (s) => s.state.distance > 1100)
  expect(cut.checkpointAt).toBe(1000)
  while (cut.state.status === 'running') { // tomiga ag'dariladi: havoda gazni qo'yib yubormaydi
    const input = { gas: true, brake: false }
    log.push(input)
    cut.step(input)
    if (cut.state.time > 200) break
  }
  const { coins, distance, time, status } = cut.state
  expect(status).toBe('crashed')
  const point = cut.checkpointAt
  expect(point).toBeLessThan(distance)
  for (let i = 0; i < 90; i++) cut.step({ gas: false, brake: false }) // natija oynasi chiqquncha yozilmaydi
  const next = cut.resume()
  log.resume()
  expect(next.state).toMatchObject({ coins, distance: point, time, status: 'running', cabin: 100, fuel: 1 })
  expect(next.state.chassis.x).toBeGreaterThan(point - 71)
  expect(next.state.chassis.x).toBeLessThan(point)
  ride(next, log, (s) => s.state.distance > distance + 250)
  expect(next.state.status).toBe('running')
  expect(next.state.time).toBeCloseTo(next.state.tick * DT, 6)
  const again = runReplay(log.finish())
  expect(again.hash()).toBe(next.hash())
  expect(again.state.coins).toBe(next.state.coins)
})

test('har bir nazorat nuqtasida mashina tik turadi va joyidan yuradi', () => {
  for (const r of ROUTES) {
    const t = generateTrack(r.seed, r.length, r.hard, r.id)
    for (let m = 500; m < r.length; m += 500) {
      const old = new Simulation({ track: t, car: CARS.cityCoupe })
      Object.assign(old, { checkpoint: m / 500 + 1 })
      old.state.distance = m
      const sim = old.resume()
      const from = sim.state.chassis.x
      for (let i = 0; i < 9 / DT && sim.state.chassis.x < from + 40; i++) sim.step(botInput(sim))
      expect(sim.state.status, `${r.id} ${m}`).toBe('running')
      expect(sim.state.cabin, `${r.id} ${m}`).toBeGreaterThan(60)
      expect(sim.state.chassis.x, `${r.id} ${m}`).toBeGreaterThan(from + 25)
      old.free()
      sim.free()
    }
  }
})

test('birga poyga yozuvi: pasaytirilgan mashina bilan aynan takrorlanadi', () => {
  const spec = raceTrim(upgraded(CARS.sedan, [1, 2, 3, 0, 10]))
  const sim = new Simulation({ track, car: spec })
  const rec = new Recorder(track, CARS.sedan, [1, 2, 3, 0, 10], true)
  ride(sim, rec, (s) => s.state.time > 20)
  const read = decodeReplay(encodeReplay(rec.finish(), sim.state.distance))!
  expect(read.replay.race).toBe(true)
  expect(runReplay(read.replay).hash()).toBe(sim.hash())
})

test('arvoh kodi: qisqa, qaytib ochiladi, buzilgani qabul qilinmaydi', () => {
  const sim = new Simulation({ track, car: CARS.sedan })
  const rec = new Recorder(track, CARS.sedan, [1, 2, 3, 0, 10])
  ride(sim, rec, (s) => s.state.time > 60)
  const replay = rec.finish()
  const code = encodeReplay(replay, sim.state.distance)
  expect(code.length).toBeLessThan(2500)
  expect(code).toMatch(/^[\w-]+$/)
  expect(decodeReplay(code)).toEqual({ replay, metres: Math.floor(sim.state.distance) })
  const middle = code.length >> 1
  for (const bad of ['', 'salom', code.slice(0, -3), code.slice(2), code.slice(0, middle) + (code[middle] === 'A' ? 'B' : 'A') + code.slice(middle + 1), code + code])
    expect(decodeReplay(bad)).toBeNull()
  expect(decodeReplay(encodeReplay({ ...replay, version: replay.version - 1 }, 1))).toBeNull()
  expect(decodeReplay(encodeReplay({ ...replay, car: 'yoq' }, 1))).toBeNull()
  expect(decodeReplay(encodeReplay({ ...replay, ticks: 10 ** 9 }, 1))).toBeNull()
})
