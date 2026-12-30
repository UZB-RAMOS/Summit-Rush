import { CARS, raceTrim, upgraded } from '@sr/content'
import type { Frame, NetCourse, Ride } from '@sr/net'
import { botInput, DT, generateTrack, Simulation, WEB_TICKS } from '@sr/sim'

/** Bir chaqiruvda ko'pi bilan shuncha qadam: server bir zum qotib qolsa, yo'qotilgan vaqt asta quvib yetiladi. */
const BURST = 60
/** Har kompyuter haydovchi o'z tezligida yuradi, aks holda hammasi bitta joyda ustma-ust turardi. */
export const PACES = [0.94, 0.86, 0.78]

/** Kompyuter raqib: o'yinchilar bilan bir xil fizikada, serverda haydaydi. */
export class BotDriver {
  private readonly sim: Simulation
  constructor(course: NetCourse, ride: Ride, private readonly pace: number) {
    this.sim = new Simulation({ track: generateTrack(course.seed, course.length, course.hard, course.map), car: raceTrim(upgraded(CARS[ride.car], ride.levels)) })
  }

  /** Poyga boshidan `ms` o'tgan paytgacha haydaydi. */
  /** Shu qadamda to'rga o'raladi. */
  web = -1

  drive(ms: number): Frame {
    const { sim } = this
    const target = Math.floor(ms / 1000 / DT)
    for (let n = 0; n < BURST && sim.state.status === 'running' && sim.state.tick < target; n++) {
      const caught = this.web >= 0 && sim.state.tick >= this.web && sim.state.tick < this.web + WEB_TICKS
      sim.step(caught ? { gas: false, brake: false, web: true } : botInput(sim, this.pace))
      sim.events.length = 0
    }
    const { chassis: c, front: f, rear: r, z, yaw, distance, status, tick } = sim.state
    return { tick, metres: Math.min(distance, sim.track.length), state: status, v: [c.x, c.y, c.angle, f.x, f.y, r.x, r.y, z, yaw] }
  }

  free(): void {
    this.sim.free()
  }
}
