import type { CarKey } from '@sr/content'
import { EFFECTS, type EffectName } from './effects.ts'
import { engineLoop, VOICES } from './engine.ts'

export type Order = { effect: EffectName } | { car: CarKey; rpm: number; load: boolean }

export function synthesize(o: Order): Float32Array<ArrayBuffer> {
  return ('effect' in o ? EFFECTS[o.effect]() : engineLoop(VOICES[o.car], o.rpm, o.load, o.load ? 7 : 3)) as Float32Array<ArrayBuffer>
}
