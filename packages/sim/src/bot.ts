import type { Simulation } from './simulation.ts'
import type { Input } from './vehicle.ts'

/** Sodda haydovchi: trassadan o'tsa bo'lishini tekshiradi, onlaynda esa kompyuter raqib. `pace` — tezligi, 1 — odatdagi. */
export function botInput(sim: Simulation, pace = 1): Input {
  const s = sim.state
  const vx = sim.vehicle.chassis.linvel().x
  const spin = sim.vehicle.chassis.angvel()
  const slopeAt = (x: number) => {
    const d = sim.deckBelow(x, s.chassis.y)
    return d ? (d.y1 - d.y0) / (d.x1 - d.x0) : sim.track.slopeAt(x)
  }
  if (!s.front.contact && !s.rear.contact) {
    const slope = slopeAt(s.chassis.x + Math.max(vx, 2) * 0.45)
    const error = s.chassis.angle + spin * 0.35 - slope
    return { gas: error < -0.12, brake: error > 0.12 }
  }
  const pitch = s.chassis.angle - slopeAt(s.chassis.x)
  if (pitch > 0.5) return { gas: false, brake: s.speed > 2 }
  return { gas: s.speed < 21 * pace, brake: s.speed > 25 * pace }
}
