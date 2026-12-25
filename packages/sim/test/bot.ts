import { CARS, type CarSpec, type MapId, type Route } from '@sr/content'
import { botInput, generateTrack, Simulation } from '../src/index.ts'

/** Botni oxirigacha haydaydi va yakuniy holatni qaytaradi. */
export function drive(car: CarSpec, seed: number, length: number, hard = 0, map: MapId = 'vodiy') {
  const sim = new Simulation({ track: generateTrack(seed, length, hard, map), car })
  let lowFuel = 1
  while (sim.state.status === 'running' && sim.state.time < 400) {
    sim.step(botInput(sim))
    lowFuel = Math.min(lowFuel, sim.state.fuel)
  }
  const result = { status: sim.state.status, time: Math.round(sim.state.time), distance: Math.round(sim.state.distance), lowFuel, coins: sim.state.coins }
  sim.free()
  return result
}

/** Yaxshilanmagan boshlang'ich mashina: xaritani tugata olsa, u hamma uchun o'tsa bo'ladigan xarita. */
export const starter = (r: Route) => drive(CARS.cityCoupe, r.seed, r.length, r.hard, r.id)
