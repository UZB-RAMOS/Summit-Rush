/**
 * Brauzerlar Math.sin/cos ni bir oz farqli hisoblashi mumkin, bu esa arvoh va reytingni buzadi.
 * Shu sababli bu yerda faqat + − × ÷ dan iborat, hamma joyda bir xil chiqadigan variant.
 */
const TWO_PI = 6.283185307179586
const PI = 3.141592653589793
const HALF_PI = 1.5707963267948966

export function dsin(x: number): number {
  let a = x - TWO_PI * Math.floor(x / TWO_PI + 0.5)
  if (a > HALF_PI) a = PI - a
  else if (a < -HALF_PI) a = -PI - a
  const s = a * a
  return a * (1 + s * (-1 / 6 + s * (1 / 120 + s * (-1 / 5040 + s * (1 / 362880 + s * (-1 / 39916800 + s / 6227020800))))))
}

export function dcos(x: number): number {
  return dsin(x + HALF_PI)
}

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v)
