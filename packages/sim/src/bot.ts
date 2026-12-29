import type { Simulation } from './simulation.ts'
import { LANE } from './steer.ts'
import type { Input } from './vehicle.ts'

/** Oldindagi birinchi olinmagan buyumning qatoriga o'tadi; benzin kamaygan bo'lsa, avval kanistrga. */
function wheelTo(sim: Simulation): { left: boolean; right: boolean } {
  const { state: s, track: { items } } = sim
  // Havoda rul tugmalari salto qildiradi.
  if (s.airborne > 0) return { left: false, right: false }
  const from = s.chassis.x + 2
  const far = from + Math.max(24, s.speed * 1.5)
  let to: number | undefined
  for (let i = sim.ahead; i < items.length && items[i].x < far; i++) {
    const { x, z, kind } = items[i]
    if (x < from || z === undefined || sim.took(i)) continue
    if (kind !== 'fuel') to ??= z
    else if (s.fuel < 0.75 && (Math.abs(z - s.z) < LANE * 1.1)) { to = z; break }
  }
  // Rul qaytguncha mashina yana biroz yonga suriladi.
  const off = to === undefined ? 0 : to - s.z - s.speed * s.yaw * 0.16
  return { left: off < -0.45, right: off > 0.45 }
}

/** Sodda haydovchi: trassadan o'tsa bo'lishini tekshiradi, onlaynda esa kompyuter raqib. `pace` — tezligi, 1 — odatdagi. */
export function botInput(sim: Simulation, pace = 1): Input {
  const s = sim.state
  const vx = sim.vehicle.chassis.linvel().x
  const spin = sim.vehicle.chassis.angvel()
  const turn = wheelTo(sim)
  const slopeAt = (x: number) => {
    const d = sim.deckBelow(x, s.chassis.y)
    return d ? (d.y1 - d.y0) / (d.x1 - d.x0) : sim.track.slopeAt(x)
  }
  if (!s.front.contact && !s.rear.contact) {
    const slope = slopeAt(s.chassis.x + Math.max(vx, 2) * 0.45)
    const error = s.chassis.angle + spin * 0.35 - slope
    return { gas: error < -0.12, brake: error > 0.12, ...turn }
  }
  const pitch = s.chassis.angle - slopeAt(s.chassis.x)
  if (pitch > 0.5) return { gas: false, brake: s.speed > 2, ...turn }
  return { gas: s.speed < 21 * pace, brake: s.speed > 25 * pace, ...turn }
}
