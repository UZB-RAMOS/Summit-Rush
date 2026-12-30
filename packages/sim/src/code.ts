import { carById, MAX_LEVEL, ROUTES, type Levels } from '@sr/content'
import { MASKS, PHYSICS_VERSION, type Replay } from './replay.ts'

/** Yozuv kodining o'z versiyasi: tartib o'zgarsa oshiriladi. */
const FORMAT = 5
/** Eng uzun yurish: 20 daqiqa. Begona kod o'yinni qotirib qo'ymasin. */
const MAX_TICKS = 144_000

/**
 * Yozuvni qisqa matnga aylantiradi (havola uchun): sonlar 7 bitlik bo'laklarda, oxirida nazorat bayti.
 * `metres` — yurilgan masofa, faqat ko'rsatish uchun: arvoh baribir qayta haydaladi.
 */
export function encodeReplay(r: Replay, metres: number): string {
  const bytes: number[] = [FORMAT]
  const put = (n: number) => {
    for (; n >= 128; n = Math.floor(n / 128)) bytes.push((n % 128) + 128)
    bytes.push(n)
  }
  put(r.version)
  put(ROUTES.findIndex((x) => x.id === (r.map ?? 'vodiy')))
  put(r.seed)
  put(r.length)
  put(Math.round(r.hard * 1000))
  put(r.car.length)
  for (const c of r.car) put(c.charCodeAt(0))
  for (const level of r.levels) put(level)
  put(r.race ? 1 : 0)
  put(r.ticks)
  put(Math.floor(metres))
  put(r.changes.length / 2)
  for (let i = 0; i < r.changes.length; i += 2) put(r.changes[i] * MASKS + r.changes[i + 1])
  bytes.push(check(bytes))
  let text = ''
  for (let i = 0; i < bytes.length; i += 4096) text += String.fromCharCode(...bytes.slice(i, i + 4096))
  return btoa(text).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
}

const check = (bytes: number[]) => bytes.reduce((a, b) => (a * 31 + b) % 251, 7)

/** Buzilgan, eskirgan yoki begona kodda — null. */
export function decodeReplay(code: string): { replay: Replay; metres: number } | null {
  let bytes: number[]
  try {
    bytes = Array.from(atob(code.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0))
  } catch {
    return null
  }
  if (bytes.length < 16 || bytes.length > 60_000 || bytes[0] !== FORMAT || bytes.pop() !== check(bytes)) return null
  let at = 1
  let fine = true
  const get = (max: number): number => {
    let n = 0
    for (let k = 1; ; k *= 128) {
      const b = bytes[at++]
      if (b === undefined || k > 4e10) { fine = false; return 0 }
      n += (b % 128) * k
      if (b < 128) break
    }
    if (n > max) fine = false
    return n
  }
  const version = get(1e6)
  const route = ROUTES[get(ROUTES.length - 1)]
  const seed = get(0x7fffffff)
  const length = get(6000)
  const hard = get(1000) / 1000
  const car = Array.from({ length: Math.min(40, get(40)) }, () => String.fromCharCode(get(127))).join('')
  const levels = Array.from({ length: 5 }, () => get(MAX_LEVEL)) as Levels
  const race = get(1) === 1
  const ticks = get(MAX_TICKS)
  const metres = get(length)
  const changes: number[] = []
  let sum = 0
  for (let n = get(MAX_TICKS); n > 0 && fine; n--) {
    const v = get(MAX_TICKS * MASKS + MASKS - 1)
    changes.push(Math.floor(v / MASKS), v % MASKS)
    sum += Math.floor(v / MASKS)
  }
  const spec = carById(car)
  if (!fine || at !== bytes.length || version !== PHYSICS_VERSION || !spec || length < 500 || seed < 1 || sum > ticks) return null
  return { replay: { version, seed, length, hard, map: route.id, car: spec.id, levels, ...(race ? { race } : {}), ticks, changes }, metres }
}
