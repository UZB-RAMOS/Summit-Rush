export const RATE = 32000

export type Random = () => number
/** Har ovoz o'z urug'idan yasaladi: qayta yasalganda ham bir xil chiqadi. */
export function random(seed: number): Random {
  let s = (seed * 2654435761) >>> 0 || 1
  return () => {
    s ^= s << 13; s >>>= 0
    s ^= s >>> 17
    s ^= s << 5; s >>>= 0
    return s / 4294967296
  }
}

export type FilterKind = 'low' | 'high' | 'band' | 'peak'
/** Ikkinchi tartibli filtr, joyida. passes = 2 — halqa ovozlar uchun: birinchi aylanishda filtr «qiziydi», chok qolmaydi. */
export function filter(x: Float32Array, kind: FilterKind, hz: number, q = 0.707, gain = 0, passes = 1): Float32Array {
  const w = (2 * Math.PI * Math.min(hz, RATE * 0.47)) / RATE
  const cos = Math.cos(w)
  const a = Math.sin(w) / (2 * q)
  const A = 10 ** (gain / 40)
  let [b0, b1, b2, a0, a1, a2] = [0, 0, 0, 1 + a, -2 * cos, 1 - a]
  if (kind === 'low') [b0, b1, b2] = [(1 - cos) / 2, 1 - cos, (1 - cos) / 2]
  else if (kind === 'high') [b0, b1, b2] = [(1 + cos) / 2, -1 - cos, (1 + cos) / 2]
  else if (kind === 'band') [b0, b1, b2] = [a, 0, -a]
  else [b0, b1, b2, a0, a1, a2] = [1 + a * A, -2 * cos, 1 - a * A, 1 + a / A, -2 * cos, 1 - a / A]
  b0 /= a0; b1 /= a0; b2 /= a0; a1 /= a0; a2 /= a0
  let [z1, z2] = [0, 0]
  for (let p = 0; p < passes; p++)
    for (let i = 0; i < x.length; i++) {
      const v = x[i]
      const y = b0 * v + z1
      z1 = b1 * v - a1 * y + z2
      z2 = b2 * v - a2 * y
      if (p === passes - 1) x[i] = y
    }
  return x
}

export function noise(length: number, r: Random): Float32Array {
  const x = new Float32Array(length)
  for (let i = 0; i < length; i++) x[i] = r() * 2 - 1
  return x
}

export function add(to: Float32Array, x: Float32Array, gain = 1, at = 0): Float32Array {
  const n = Math.min(x.length, to.length - at)
  for (let i = 0; i < n; i++) to[at + i] += x[i] * gain
  return to
}

export function level(x: Float32Array): number {
  let sum = 0
  for (const v of x) sum += v * v
  return Math.sqrt(sum / x.length)
}

/** Balandlikni tenglaydi: halqalar o'rtacha quvvat, zarbalar eng baland nuqta bo'yicha. */
export function normalize(x: Float32Array, target: number, by: 'peak' | 'rms'): Float32Array {
  let peak = 0
  for (const v of x) peak = Math.max(peak, Math.abs(v))
  const k = Math.min(by === 'peak' ? target / (peak || 1) : target / (level(x) || 1), 0.98 / (peak || 1))
  for (let i = 0; i < x.length; i++) x[i] *= k
  return x
}

/**
 * Urilgan jism: har tebranish turi (mode) o'z balandligi va so'nishi bilan.
 * Chastotalar karrali emas, shuning uchun nota emas, taxta yoki temir eshitiladi.
 */
export function modal(seconds: number, modes: [hz: number, gain: number, decay: number][], r: Random): Float32Array {
  const x = new Float32Array(Math.round(seconds * RATE))
  for (const [hz, gain, decay] of modes) {
    const w = (2 * Math.PI * hz) / RATE
    const phase = r() * 6.283
    const k = Math.exp(-1 / (decay * RATE))
    let e = gain
    for (let i = 0; i < x.length && e > 1e-4; i++, e *= k) x[i] += Math.sin(w * i + phase) * e * Math.min(1, i / 24)
  }
  return x
}

/** Qisqa shovqin portlashi: zarba boshlanishi, shag'al donasi, tomchi. */
export function burst(seconds: number, decay: number, r: Random): Float32Array {
  const x = noise(Math.round(seconds * RATE), r)
  const k = Math.exp(-1 / (decay * RATE))
  let e = 1
  for (let i = 0; i < x.length; i++, e *= k) x[i] *= e * Math.min(1, i / 8)
  return x
}
