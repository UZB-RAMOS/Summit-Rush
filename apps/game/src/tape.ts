import { deckBelow, type Deck, type SimEvent, type SimState, type Simulation, type Track, type WheelState } from '@sr/sim'
import { capture, createPose, type Pose } from './view.ts'

/** Ekran va ovozga kerakli hamma narsa: haqiqiy yurish ham, uning lentasi ham shunga mos keladi. */
export interface Stage {
  readonly track: Track
  readonly state: SimState
  /** Urilgan quti va bochkalar: oldingi va hozirgi holati. */
  readonly loose: { item: number; x: number; y: number; angle: number; last: { x: number; y: number; angle: number } }[]
  took(item: number): boolean
  deckBelow(x: number, y: number): Deck | null
}

/** Lentaga har ikkinchi qadam yoziladi: soniyasiga 60 kadr. */
const EVERY = 2
export const RATE = 60
/** Bir kadrdagi sonlar. */
const SIZE = 26
/** 20 daqiqadan keyin yozilmaydi: xotira ~7,5 MB dan oshmaydi. */
const LIMIT = 20 * 60 * RATE

interface Track1 { from: number; data: number[] }

/** Oxirgi yurish lentasi. Orqaga surish bepul: hech narsa qayta hisoblanmaydi. */
export class Tape implements Stage {
  readonly state: SimState
  readonly loose: Stage['loose'] = []
  readonly prev: Pose = createPose()
  readonly next: Pose = createPose()
  alpha = 0
  length = 0
  private data = new Float32Array(SIZE * RATE * 30)
  private readonly events: { at: number; event: SimEvent }[] = []
  /** Mashina bir joydan boshqasiga ko'chgan kadrlar (nazorat nuqtasidan davom etish). */
  private readonly cuts = new Set<number>()
  private readonly paths: Track1[][]
  private taken: Uint32Array
  private tick = 0
  private skip = 0

  constructor(readonly track: Track, sim: Simulation) {
    this.taken = sim.taken
    this.state = structuredClone(sim.state)
    this.paths = sim.loose.map(() => [])
    this.loose = sim.loose.map((o) => ({ item: o.item, x: o.x, y: o.y, angle: o.angle, last: { x: o.x, y: o.y, angle: o.angle } }))
    this.start = this.loose.map((o) => ({ ...o.last }))
    this.write(sim)
  }
  private readonly start: { x: number; y: number; angle: number }[]

  /** Har fizika qadamidan keyin chaqiriladi. */
  record(sim: Simulation, events: readonly SimEvent[]): void {
    for (const event of events) this.events.push({ at: this.length, event })
    if (++this.skip % EVERY === 0) this.write(sim)
  }

  /** Nazorat nuqtasidan davom etildi: yangi dunyo, qutilar yana joyida. */
  cut(sim: Simulation): void {
    this.cuts.add(this.length - 1)
    this.taken = sim.taken
    this.paths.forEach((p, i) => { if (p.length) p.push({ from: this.length, data: Object.values(this.start[i]) }) })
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
      s.tick, s.distance, s.fuel, s.coins, ['running', 'crashed', 'empty', 'finished'].indexOf(s.status),
    ], at + 9)
    sim.loose.forEach((o, i) => {
      if (o.hitTick < 0) return
      const list = this.paths[i]
      let path = list[list.length - 1]
      if (!path || path.from + path.data.length / 3 !== this.length) list.push((path = { from: this.length, data: [] }))
      path.data.push(o.x, o.y, o.angle)
    })
    this.length++
  }
  private readonly scratch = createPose()

  private pose(i: number, k: number): { x: number; y: number; angle: number } {
    const path = this.paths[i].findLast((p) => p.from <= k)
    if (!path) return this.start[i]
    const at = Math.min(k - path.from, path.data.length / 3 - 1) * 3
    return { x: path.data[at], y: path.data[at + 1], angle: path.data[at + 2] }
  }

  /** Lentani `at`-kadrga qo'yadi (kasr — ikki kadr orasi). */
  seek(at: number): void {
    const { data, state: s } = this
    const i = Math.min(Math.max(0, Math.floor(at)), Math.max(0, this.length - 2))
    const jump = this.cuts.has(i)
    const j = jump ? i : Math.min(i + 1, this.length - 1)
    this.alpha = jump ? 0 : Math.min(1, Math.max(0, at - i))
    const a = i * SIZE
    this.prev.v.set(data.subarray(a, a + 9))
    this.next.v.set(data.subarray(j * SIZE, j * SIZE + 9))
    const v = data.subarray(a + 9, a + SIZE)
    const flags = v[8]
    const wheel = (w: WheelState, o: number, travel: number, slip: number, contact: number, surface: number) =>
      Object.assign(w, { x: data[a + o], y: data[a + o + 1], angle: data[a + o + 2], travel, slip, contact: (flags & contact) !== 0, surface })
    Object.assign(s.chassis, { x: data[a], y: data[a + 1], angle: data[a + 2] })
    wheel(s.front, 3, v[4], v[6], 2, v[10])
    wheel(s.rear, 6, v[5], v[7], 4, v[11])
    Object.assign(s, {
      speed: v[0], rpm: v[1], throttle: v[2], airborne: v[3], braking: (flags & 1) !== 0, gear: v[9],
      tick: v[12], distance: v[13], fuel: v[14], coins: v[15], status: (['running', 'crashed', 'empty', 'finished'] as const)[v[16]],
    })
    this.tick = v[12]
    this.loose.forEach((o, n) => {
      o.last = this.pose(n, i)
      Object.assign(o, this.pose(n, j))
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

  deckBelow(x: number, y: number): Deck | null {
    return deckBelow(this.track.decks, x, y)
  }
}
