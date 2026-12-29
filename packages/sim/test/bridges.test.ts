import { CARS, ROUTES } from '@sr/content'
import { describe, expect, test } from 'vitest'
import { botInput, deckLine, DT, generateTrack, patience, REWARD, Simulation, type Input, type SimEvent, type Track } from '../src/index.ts'

const [route] = ROUTES
const IDLE: Input = { gas: false, brake: false }
const track = generateTrack(route.seed, route.length, route.hard, route.id)
const [span] = track.spans
const middle = (span.x0 + span.x1) / 2

/** Mashinani ko'prikka olib kelib, o'rtasida to'xtatadi. */
function park(car: (typeof CARS)[keyof typeof CARS], t: Track = track) {
  const [s] = t.spans
  const sim = new Simulation({ track: t, car, startX: s.x0 - 14 })
  const events: SimEvent[] = []
  const step = (input: Input) => { sim.step(input); events.push(...sim.events.splice(0)) }
  while (sim.state.chassis.x < s.x0 + 3 && sim.state.time < 20) step({ gas: sim.state.speed < 7, brake: false })
  while (sim.state.speed > 0.4 && !sim.bridges.at(-t.spans.length)!.broke && sim.state.time < 30) step({ gas: false, brake: true })
  return { sim, events, step, bridge: sim.bridges[t.decks.length] }
}

describe('sinadigan koʻpriklar', () => {
  test.each(ROUTES)('$name: koʻprik yetarli, yoʻl bilan bir tekis, tagi jarlik', (r) => {
    const t = generateTrack(r.seed, r.length, r.hard, r.id)
    expect(t.spans.length).toBeGreaterThanOrEqual(Math.floor(r.length / 1000))
    t.spans.forEach((s, i) => {
      if (i) expect(s.x0 - t.spans[i - 1].x1).toBeGreaterThan(70)
      expect(s.x0).toBeGreaterThan(140)
      expect(s.x1).toBeLessThan(t.length - 40)
      expect(s.x1 - s.x0).toBeGreaterThan(20)
      expect(Math.abs(t.heightAt(s.x0 - 0.5) - s.y0)).toBeLessThan(0.06)
      expect(Math.abs(t.heightAt(s.x1 + 0.5) - s.y1)).toBeLessThan(0.06)
      expect(s.y0 - t.heightAt((s.low[0] + s.low[1]) / 2)).toBeGreaterThan(4.5)
      // Tagi bo'sh: qirg'oq kirishdan olti metr o'tib ham ko'prikdan ancha pastda.
      expect(s.y0 - t.heightAt(s.x0 + 6)).toBeGreaterThan(2)
      for (const d of t.decks) expect(s.x1 + 8 < d.foot - 46 || s.x0 > d.x1 + 40).toBe(true)
    })
  })

  test('toʻxtamay oʻtgan mashina uchun butun turadi va mukofot beradi', () => {
    const sim = new Simulation({ track, car: CARS.cityCoupe, startX: span.x0 - 40 })
    const events: SimEvent[] = []
    while (sim.state.chassis.x < span.x1 + 12) {
      sim.step(botInput(sim))
      events.push(...sim.events.splice(0))
      const { x, y } = sim.state.chassis
      if (x > span.x0 && x < span.x1) expect(y).toBeGreaterThan(deckLine(span, x))
    }
    expect(events.filter((e) => e.kind === 'crossed')).toMatchObject([{ value: REWARD.bridge }])
    expect(events.some((e) => e.kind === 'break')).toBe(false)
    expect(sim.state.cabin).toBe(100)
  })

  test('ustida turib qolinsa avval qirsillaydi, keyin sinadi va mashina pastga tushadi', () => {
    const { sim, events, step, bridge } = park(CARS.cityCoupe)
    expect(bridge.broke).toBe(0)
    const from = sim.state.time
    while (!bridge.broke && sim.state.time < from + 5) step(IDLE)
    expect(sim.state.time - from).toBeLessThan(patience(CARS.cityCoupe.mass) + 0.1)
    const kinds = events.map((e) => e.kind).filter((k) => k === 'crack' || k === 'break')
    expect(kinds.at(-1)).toBe('break')
    expect(kinds.filter((k) => k === 'crack').length).toBeGreaterThanOrEqual(3)
    for (let i = 0; i < 2 / DT; i++) step(IDLE)
    expect(sim.state.chassis.y).toBeLessThan(deckLine(span, middle) - 0.8)
    expect(sim.deckBelow(middle, span.y0 + 1)).toBeNull()
  })

  test('ogʻir mashinani koʻprik kamroq koʻtaradi', () => {
    expect(patience(3000)).toBeLessThan(patience(1000))
    expect(patience(3000)).toBeGreaterThan(1.2)
  })

  test.each(Object.entries(CARS))('%s jarga tushsa ham tik turib, oʻzi chiqib oladi', (_, car) => {
    const { sim, step, bridge } = park(car)
    while (!bridge.broke && sim.state.time < 40) step(IDLE)
    const from = sim.state.time
    while (sim.state.chassis.x < span.x1 + 6 && sim.state.status === 'running' && sim.state.time < from + 25) step(botInput(sim))
    expect(sim.state.status).toBe('running')
    expect(sim.state.chassis.x).toBeGreaterThan(span.x1 + 5)
    sim.free()
  })

  test.each(Object.entries(CARS))('%s: gaz bosib turilsa ham jarga tushayotib agʻdarilmaydi', (_, car) => {
    const { sim, step, bridge } = park(car)
    while (!bridge.broke && sim.state.time < 40) step(IDLE)
    const from = sim.state.time
    while (sim.state.chassis.x < span.x1 + 3 && sim.state.status === 'running' && sim.state.time < from + 15) step({ gas: true, brake: false })
    expect(sim.state.status).toBe('running')
    expect(sim.state.chassis.x).toBeGreaterThan(span.x1 + 2.9)
    sim.free()
  })

  test('nazorat nuqtasidan davom etilganda koʻprik yana butun, mukofot ikki marta berilmaydi', () => {
    const { sim, step, bridge } = park(CARS.cityCoupe)
    while (!bridge.broke) step(IDLE)
    const next = sim.resume()
    expect(next.bridges.every((b) => b.broke === 0 && b.strain === 0)).toBe(true)
    sim.bridges[0].passed = true
    expect(sim.resume().bridges[0].passed).toBe(true)
  })
})
