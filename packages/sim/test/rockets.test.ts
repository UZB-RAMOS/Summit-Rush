import { CAR_KEYS, CARS, NO_UPGRADES, PROVING, raceTrim, ROUTES, upgraded } from '@sr/content'
import { expect, test } from 'vitest'
import { botInput, DT, generateTrack, grabs, placeRockets, provingTrack, Recorder, runReplay, Simulation, WEB_TICKS, webTicks } from '../src/index.ts'

const drive = (sim: Simulation, seconds: number, web = false) => { for (let i = 0; i < seconds / DT && sim.state.status === 'running'; i++) sim.step(web ? { ...botInput(sim), web } : botInput(sim)) }

test('raketalar: har xaritada bor, joyi hammada bir xil, koʻprik va jar ustida emas', () => {
  for (const r of ROUTES) {
    const track = generateTrack(r.seed, r.length, r.hard, r.id)
    const list = placeRockets(track)
    expect(list.length, r.name).toBeGreaterThanOrEqual(8)
    expect(placeRockets(generateTrack(r.seed, r.length, r.hard, r.id))).toEqual(list)
    for (const p of list) expect(track.spans.some((s) => p.x > s.x0 && p.x < s.x1), `${r.name} ${p.x}`).toBe(false)
    expect(grabs(list[0], list[0].x, list[0].y + 0.6, list[0].z)).toBe(true)
    expect(grabs(list[0], list[0].x, list[0].y + 0.6, list[0].z + 3.4)).toBe(false)
  }
})

test.each(CAR_KEYS.filter((_, i) => i % 4 === 0))('%s: toʻr mashinani toʻxtatadi, hech qachon agʻdarmaydi, keyin yurish davom etadi', (key) => {
  for (const [n, id] of ['vodiy', 'qor', 'neft'].entries()) {
    const r = ROUTES.find((x) => x.id === id)!
    const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car: raceTrim(upgraded(CARS[key], NO_UPGRADES)) })
    let webs = 0
    for (let at = 4 + n; webs < 9 && sim.state.status === 'running'; at = 3.7 + (webs % 3)) {
      drive(sim, at)
      if (sim.state.status !== 'running') break
      webs++
      sim.vehicle.fuel = 0.8 // bu yerda faqat to'r sinaladi: poygada bunchalik tez-tez otilmaydi
      sim.step(botInput(sim))
      const { fuel } = sim.state
      drive(sim, WEB_TICKS * DT, true)
      expect(sim.state.status, `${id} ${webs}-toʻr, ${sim.state.distance | 0} m`).toBe('running')
      expect(Math.abs(sim.state.speed), `${id} ${webs}-toʻr tezlik`).toBeLessThan(0.6)
      expect(sim.state.fuel).toBeGreaterThanOrEqual(fuel - 1e-9)
      drive(sim, 1.1)
      expect(sim.state.status, `${id} toʻrdan keyin`).toBe('running')
    }
    expect(webs, id).toBeGreaterThan(4)
    sim.free()
  }
})

test('toʻr yozuvda saqlanadi: qayta haydalganda natija bir xil, vaqti ham sanaladi', () => {
  const r = ROUTES[0]
  const track = generateTrack(r.seed, r.length, r.hard, r.id)
  const sim = new Simulation({ track, car: upgraded(CARS.cityCoupe, NO_UPGRADES) })
  const rec = new Recorder(track, CARS.cityCoupe, NO_UPGRADES)
  for (let i = 0; i < 2400; i++) {
    const command = { ...botInput(sim), web: i >= 700 && i < 700 + WEB_TICKS }
    rec.push(command)
    sim.step(command)
  }
  const replay = rec.finish()
  expect(webTicks(replay)).toBe(WEB_TICKS)
  expect(runReplay(replay).state.distance).toBe(sim.state.distance)
})

test('sinov yoʻli: tekis, boʻsh, benzin tugamaydi, tanga bermaydi, har mashina marragacha boradi', () => {
  for (const key of ['cityCoupe', CAR_KEYS.at(-1)!] as const) {
    const track = provingTrack(PROVING.length)
    expect([track.items.length, track.spans.length, track.decks.length, Math.max(...track.ys), placeRockets(track).length]).toEqual([0, 0, 0, 0, 0])
    const sim = new Simulation({ track, car: upgraded(CARS[key], NO_UPGRADES) })
    for (let i = 0; i < 300 / DT && sim.state.status === 'running'; i++) sim.step({ gas: true, brake: false })
    expect(sim.state).toMatchObject({ status: 'finished', fuel: 1, coins: 0, gems: 0 })
  }
})
