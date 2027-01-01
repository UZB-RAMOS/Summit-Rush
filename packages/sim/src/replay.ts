import { carById, NO_UPGRADES, raceTrim, upgraded, type CarSpec, type Levels, type MapId } from '@sr/content'
import { Simulation } from './simulation.ts'
import { generateTrack, type Track } from './track.ts'
import type { Input } from './vehicle.ts'

/** Fizika o'zgarsa oshiriladi: eski yozuvlar yangi fizikada boshqa natija beradi. */
export const PHYSICS_VERSION = 23

/** Yurish yozuvi: faqat tugma holati o'zgargan qadamlar saqlanadi. */
export interface Replay {
  version: number
  seed: number
  length: number
  hard: number
  /** Yo'q bo'lsa — vodiy (xaritalardan oldingi yozuv). */
  map?: MapId
  car: string
  levels: Levels
  /** Birga poyga: mashina pasaytirilgan (raceTrim). */
  race?: boolean
  ticks: number
  /** Juftliklar: [oldingi o'zgarishdan beri qadamlar, tugmalar (1 gaz, 2 tormoz, 4 turbo, 8 chapga, 16 o'ngga, 32 to'rda)] */
  changes: number[]
  /** Nazorat nuqtasidan davom etilgan qadamlar. */
  resumed?: number[]
}

/** Tugmalar holati necha xil bo'ladi. */
export const MASKS = 64
const maskOf = (i: Input) => (i.gas ? 1 : 0) | (i.brake ? 2 : 0) | (i.turbo ? 4 : 0) | (i.left ? 8 : 0) | (i.right ? 16 : 0) | (i.web ? 32 : 0)

export class Recorder {
  private readonly changes: number[] = []
  private last = 0
  private since = 0
  private ticks = 0
  private readonly resumed: number[] = []
  constructor(private readonly track: { seed: number; length: number; hard: number; map: MapId }, private readonly car: CarSpec, private readonly levels: Levels = NO_UPGRADES, private readonly race = false) {}

  push(input: Input): void {
    const mask = maskOf(input)
    if (mask !== this.last) {
      this.changes.push(this.since, mask)
      this.since = 0
      this.last = mask
    }
    this.since++
    this.ticks++
  }

  /** Mashina nazorat nuqtasidan davom ettirildi. */
  resume(): void {
    this.resumed.push(this.ticks)
  }

  finish(): Replay {
    const { seed, length, hard, map } = this.track
    return { version: PHYSICS_VERSION, seed, length, hard, map, car: this.car.id, levels: [...this.levels], ...(this.race ? { race: true } : {}), ticks: this.ticks, changes: [...this.changes], ...(this.resumed.length ? { resumed: [...this.resumed] } : {}) }
  }
}

export function* replayInputs(replay: Replay): Generator<Input> {
  let i = 0
  let mask = 0
  let wait = replay.changes[0] ?? Infinity
  for (let t = 0; t < replay.ticks; t++) {
    while (wait === 0) {
      mask = replay.changes[i + 1]
      i += 2
      wait = replay.changes[i] ?? Infinity
    }
    wait--
    yield { gas: (mask & 1) !== 0, brake: (mask & 2) !== 0, turbo: (mask & 4) !== 0, left: (mask & 8) !== 0, right: (mask & 16) !== 0, web: (mask & 32) !== 0 }
  }
}

/** Yozuvni qadamma-qadam qayta haydaydi: arvoh va natijani tekshirish uchun. */
export class ReplayRun {
  sim: Simulation
  private readonly inputs: Generator<Input>
  private tick = 0
  /** `track` — shu yozuvning tayyor yo'li bo'lsa, qayta qurilmaydi. */
  constructor(readonly replay: Replay, track?: Track) {
    if (replay.version !== PHYSICS_VERSION) throw new Error(`Yozuv eski fizika versiyasida: ${replay.version}`)
    const car = carById(replay.car)
    if (!car) throw new Error(`Yozuvdagi mashina topilmadi: ${replay.car}`)
    const spec = upgraded(car, replay.levels)
    this.sim = new Simulation({ track: track ?? generateTrack(replay.seed, replay.length, replay.hard, replay.map), car: replay.race ? raceTrim(spec) : spec })
    this.inputs = replayInputs(replay)
  }

  /** Bir qadam; yozuv tugagan bo'lsa — false. */
  step(): boolean {
    const next = this.inputs.next()
    if (next.done) return false
    if (this.replay.resumed?.includes(this.tick++)) {
      const old = this.sim
      this.sim = old.resume()
      old.free()
    }
    this.sim.step(next.value)
    return true
  }
}

export function runReplay(replay: Replay): Simulation {
  const run = new ReplayRun(replay)
  while (run.step());
  return run.sim
}
