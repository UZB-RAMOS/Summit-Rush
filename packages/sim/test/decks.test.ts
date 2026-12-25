import { CARS, ROUTES } from '@sr/content'
import { expect, test } from 'vitest'
import { botInput, deckLine, generateTrack, Simulation, type Deck } from '../src/index.ts'

test.each(ROUTES)('$name: kamida 3 ta ayri yoʻl, tagidan mashina bemalol oʻtadi', (r) => {
  const t = generateTrack(r.seed, r.length, r.hard, r.id)
  expect(t.decks.length).toBeGreaterThanOrEqual(3)
  for (const d of t.decks) {
    expect(d.speed * 1.04).toBeLessThan(CARS.cityCoupe.top) // eng sekin mashina ham chiqa oladi
    expect(d.x1).toBeLessThan(t.length - 40)
    for (let x = d.x0; x < d.x1; x += 1) expect(deckLine(d, x) - t.heightAt(x)).toBeGreaterThan(2.4)
    const above = t.items.filter((i) => i.kind === 'coin' && i.x > d.x0 && i.x < d.x1 && i.y > deckLine(d, i.x))
    const below = t.items.filter((i) => i.kind === 'coin' && i.x > d.x0 && i.x < d.x1 && i.y < deckLine(d, i.x))
    const worth = (list: typeof above) => list.reduce((s, i) => s + i.value, 0)
    expect(worth(above)).toBeGreaterThan(4 * worth(below))
  }
})

/** Birinchi ko'prikdan o'tkazadi: limit — tramplin oldidagi tezlik chegarasi, m/s. */
function cross(limit: number) {
  const [r] = ROUTES
  const sim = new Simulation({ track: generateTrack(r.seed, r.length, r.hard, r.id), car: CARS.cityCoupe })
  const d: Deck = sim.track.decks[0]
  let over = 0
  let under = 0
  while (sim.state.status === 'running' && sim.state.chassis.x < d.x1 + 60) {
    const { x, y } = sim.state.chassis
    const input = botInput(sim)
    if (x > d.foot - 60 && x < d.top && sim.state.speed > limit) { input.gas = false; input.brake = sim.state.speed > limit + 2 }
    sim.step(input)
    if (x > d.x0 && x < d.x1) y > deckLine(d, x) ? over++ : under++
  }
  const result = { status: sim.state.status, cabin: sim.state.cabin, over, under, coins: sim.state.coins }
  sim.free()
  return result
}

test('tez kelgan koʻprikdan, sekin kelgan pastdan oʻtadi; ikkalasi ham shikastlanmaydi', () => {
  const fast = cross(99)
  const slow = cross(9)
  expect(fast).toMatchObject({ status: 'running', cabin: 100, under: 0 })
  expect(slow).toMatchObject({ status: 'running', cabin: 100, over: 0 })
  expect(fast.coins).toBeGreaterThan(slow.coins + 40)
})
