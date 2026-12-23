import { carById, NO_UPGRADES, upgraded, type CarSpec, type Levels, type MapId } from '@sr/content'
import { Simulation } from './simulation.ts'
import { generateTrack } from './track.ts'
import type { Input } from './vehicle.ts'

/** Fizika o'zgarsa oshiriladi: eski yozuvlar yangi fizikada boshqa natija beradi. */
export const PHYSICS_VERSION = 4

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
  ticks: number
  /** Juftliklar: [oldingi o'zgarishdan beri qadamlar, tugmalar (1 gaz, 2 tormoz)] */
  changes: number[]
}

export class Recorder {
  private readonly changes: number[] = []
  private last = 0
  private since = 0
  private ticks = 0
  constructor(private readonly track: { seed: number; length: number; hard: number; map: MapId }, private readonly car: CarSpec, private readonly levels: Levels = NO_UPGRADES) {}

  push(input: Input): void {
    const mask = (input.gas ? 1 : 0) | (input.brake ? 2 : 0)
    if (mask !== this.last) {
      this.changes.push(this.since, mask)
      this.since = 0
      this.last = mask
    }
    this.since++
    this.ticks++
  }

  finish(): Replay {
    const { seed, length, hard, map } = this.track
    return { version: PHYSICS_VERSION, seed, length, hard, map, car: this.car.id, levels: [...this.levels], ticks: this.ticks, changes: [...this.changes] }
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
    yield { gas: (mask & 1) !== 0, brake: (mask & 2) !== 0 }
  }
}

export function runReplay(replay: Replay): Simulation {
  if (replay.version !== PHYSICS_VERSION) throw new Error(`Yozuv eski fizika versiyasida: ${replay.version}`)
  const car = carById(replay.car)
  if (!car) throw new Error(`Yozuvdagi mashina topilmadi: ${replay.car}`)
  const sim = new Simulation({ track: generateTrack(replay.seed, replay.length, replay.hard, replay.map), car: upgraded(car, replay.levels) })
  for (const input of replayInputs(replay)) sim.step(input)
  return sim
}
