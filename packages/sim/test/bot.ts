import { type CarSpec } from '@sr/content'
import { botInput, generateTrack, Simulation } from '../src/index.ts'

/** Botni oxirigacha haydaydi va yakuniy holatni qaytaradi. */
export function drive(car: CarSpec, seed: number, length: number, hard = 0) {
  const sim = new Simulation({ track: generateTrack(seed, length, hard), car })
  let lowFuel = 1
  while (sim.state.status === 'running' && sim.state.time < 400) {
    sim.step(botInput(sim))
    lowFuel = Math.min(lowFuel, sim.state.fuel)
  }
  const result = { status: sim.state.status, distance: Math.round(sim.state.distance), lowFuel, coins: sim.state.coins }
  sim.free()
  return result
}
