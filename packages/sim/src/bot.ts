import type { Simulation } from './simulation.ts'
import type { Input } from './vehicle.ts'

/** Sodda haydovchi: trassa o'tsa bo'ladiganligini tekshirish uchun, o'yinchi uchun emas. */
export function botInput(sim: Simulation): Input {
  const s = sim.state
  const vx = sim.vehicle.chassis.linvel().x
  const spin = sim.vehicle.chassis.angvel()
  if (!s.front.contact && !s.rear.contact) {
    const slope = sim.track.slopeAt(s.chassis.x + Math.max(vx, 2) * 0.45)
    const error = s.chassis.angle + spin * 0.35 - slope
    return { gas: error < -0.12, brake: error > 0.12 }
  }
  const pitch = s.chassis.angle - sim.track.slopeAt(s.chassis.x)
  if (pitch > 0.5) return { gas: false, brake: s.speed > 2 }
  return { gas: s.speed < 21, brake: s.speed > 25 }
}
