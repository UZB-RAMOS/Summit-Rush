import { bridgeBelow, type BridgeState, type Line, type SimEvent, type SimState, type Simulation, type Track, type WheelState } from '@sr/sim'
import { capture, createPose, POSE_SIZE, type Pose } from './view.ts'

/** Ekran va ovozga kerakli hamma narsa: haqiqiy yurish ham, uning lentasi ham shunga mos keladi. */
export interface Stage {
  readonly track: Track
  readonly state: SimState
  /** Ko'priklarning shu paytdagi holati. */
  readonly bridges: readonly BridgeState[]
  took(item: number): boolean
  deckBelow(x: number, y: number): Line | null
}

/** Lentaga har ikkinchi qadam yoziladi: soniyasiga 60 kadr. */
const EVERY = 2
export const RATE = 60
/** Bir kadrdagi sonlar. */
const SIZE = 19 + POSE_SIZE
/** 20 daqiqadan keyin yozilmaydi: xotira ~9 MB dan oshmaydi. */
const LIMIT = 20 * 60 * RATE

/** Ko'prik holati o'zgargan kadr. */
interface Change { from: number; strain: number; broke: number; at: number }

/** Oxirgi yurish lentasi. Orqaga surish bepul: hech narsa qayta hisoblanmaydi. */
export class Tape implements Stage {
  readonly state: SimState
  readonly bridges: { line: Line; strain: number; broke: number; at: number }[]
  readonly prev: Pose = createPose()
  readonly next: Pose = createPose()
  alpha = 0
  length = 0
  private data = new Float32Array(SIZE * RATE * 30)
  private readonly events: { at: number; event: SimEvent }[] = []
  /** Mashina bir joydan boshqasiga ko'chgan kadrlar (nazorat nuqtasidan davom etish). */
  private readonly cuts = new Set<number>()
  private readonly changes: Change[][]
  private taken: Uint32Array
  private tick = 0
  private skip = 0

  constructor(readonly track: Track, sim: Simulation) {
    this.taken = sim.taken
    this.state = structuredClone(sim.state)
    this.bridges = sim.bridges.map(({ line }) => ({ line, strain: 0, broke: 0, at: 0 }))
    this.changes = this.bridges.map(() => [{ from: 0, strain: 0, broke: 0, at: 0 }])
    this.write(sim)
  }

  /** Har fizika qadamidan keyin chaqiriladi. */
  record(sim: Simulation, events: readonly SimEvent[]): void {
    for (const event of events) this.events.push({ at: this.length, event })
    if (++this.skip % EVERY === 0) this.write(sim)
  }

  /** Nazorat nuqtasidan davom etildi: yangi dunyo, ko'priklar yana butun. */
  cut(sim: Simulation): void {
    this.cuts.add(this.length - 1)
    this.taken = sim.taken
    this.write(sim)
  }

  private write(sim: Simulation): void {
    if (this.length >= LIMIT) return
    const at = this.length * SIZE
    if (at + SIZE > this.data.length) {
      const more = new Float32Array(this.data.length * 2)
      more.set(this.data)
      this.data = more
    }
    const s = sim.state
    capture(this.scratch, s)
    this.data.set(this.scratch.v, at)
    this.data.set([
      s.speed, s.rpm, s.throttle, s.airborne, s.front.travel, s.rear.travel, s.front.slip, s.rear.slip,
      (s.braking ? 1 : 0) + (s.front.contact ? 2 : 0) + (s.rear.contact ? 4 : 0), s.gear, s.front.surface, s.rear.surface,
      s.tick, s.distance, s.fuel, s.coins, ['running', 'crashed', 'empty', 'finished'].indexOf(s.status), s.boost, s.nitro,
    ], at + POSE_SIZE)
    sim.bridges.forEach(({ strain, broke, at }, i) => {
      const last = this.changes[i].at(-1)!
      if (last.strain !== strain || last.broke !== broke) this.changes[i].push({ from: this.length, strain, broke, at })
    })
    this.length++
  }
  private readonly scratch = createPose()

  /** Lentani `at`-kadrga qo'yadi (kasr — ikki kadr orasi). */
  seek(at: number): void {
    const { data, state: s } = this
    const i = Math.min(Math.max(0, Math.floor(at)), Math.max(0, this.length - 2))
    const jump = this.cuts.has(i)
    const j = jump ? i : Math.min(i + 1, this.length - 1)
    this.alpha = jump ? 0 : Math.min(1, Math.max(0, at - i))
    const a = i * SIZE
    this.prev.v.set(data.subarray(a, a + POSE_SIZE))
    this.next.v.set(data.subarray(j * SIZE, j * SIZE + POSE_SIZE))
    const v = data.subarray(a + POSE_SIZE, a + SIZE)
    const flags = v[8]
    const wheel = (w: WheelState, o: number, travel: number, slip: number, contact: number, surface: number) =>
      Object.assign(w, { x: data[a + o], y: data[a + o + 1], angle: data[a + o + 2], travel, slip, contact: (flags & contact) !== 0, surface })
    Object.assign(s.chassis, { x: data[a], y: data[a + 1], angle: data[a + 2] })
    Object.assign(s, { z: data[a + 9], steer: data[a + 10], yaw: data[a + 11] })
    wheel(s.front, 3, v[4], v[6], 2, v[10])
    wheel(s.rear, 6, v[5], v[7], 4, v[11])
    Object.assign(s, {
      speed: v[0], rpm: v[1], throttle: v[2], airborne: v[3], braking: (flags & 1) !== 0, gear: v[9],
      tick: v[12], distance: v[13], fuel: v[14], coins: v[15], status: (['running', 'crashed', 'empty', 'finished'] as const)[v[16]], boost: v[17], nitro: v[18],
    })
    this.tick = v[12]
    this.bridges.forEach((b, n) => {
      const { strain, broke, at } = this.changes[n].findLast((c) => c.from <= i) ?? this.changes[n][0]
      Object.assign(b, { strain, broke, at })
    })
  }

  /** (from, to] oralig'idagi hodisalar. */
  *between(from: number, to: number): Generator<SimEvent> {
    let lo = 0
    let hi = this.events.length
    while (lo < hi) {
      const mid = (lo + hi) >> 1
      if (this.events[mid].at <= from) lo = mid + 1
      else hi = mid
    }
    for (; lo < this.events.length && this.events[lo].at <= to; lo++) yield this.events[lo].event
  }

  took(item: number): boolean {
    return this.taken[item] > 0 && this.taken[item] <= this.tick
  }

  deckBelow(x: number, y: number): Line | null {
    return bridgeBelow(this.bridges, x, y)
  }
}
