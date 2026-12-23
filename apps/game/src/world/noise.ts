import * as THREE from 'three'

/** Ko'rinish uchun tasodif: bir xil joyda doim bir xil bezak chiqadi. Fizikaga aloqasi yo'q. */
export function hash(a: number, b = 0): number {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d)
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39)
  return ((h ^ (h >>> 15)) >>> 0) / 4294967296
}

const soft = (t: number) => t * t * (3 - 2 * t)

/** 0…1, `cells` katakdan keyin takrorlanadi. */
export function wave(t: number, cells: number, seed: number): number {
  const p = t * cells
  const i = Math.floor(p)
  const at = (k: number) => hash(((k % cells) + cells) % cells, seed)
  return at(i) + (at(i + 1) - at(i)) * soft(p - i)
}

/** Qotgan tuz va loydagi ko'pburchak yoriqlar: eng yaqin ikki markazgacha masofa farqi. */
function crack(x: number, y: number, cells: number): number {
  let [a, b] = [9, 9]
  for (let j = -1; j <= 1; j++)
    for (let i = -1; i <= 1; i++) {
      const [cx, cy] = [Math.floor(x) + i, Math.floor(y) + j]
      const id = ((cx + cells) % cells) + ((cy + cells) % cells) * 57
      const d = Math.hypot(cx + 0.15 + hash(id, 71) * 0.7 - x, cy + 0.15 + hash(id, 72) * 0.7 - y)
      if (d < a) [a, b] = [d, a]
      else if (d < b) b = d
    }
  return b - a
}

let shared: THREE.DataTexture | null = null
/** Takrorlanadigan shovqin rasmi: r, g — bulut va dog', b — mayda dona, a — yoriqlar (0 — chok). */
export function noiseTexture(): THREE.DataTexture {
  if (shared) return shared
  const n = 256
  const data = new Uint8Array(n * n * 4)
  const grid = (x: number, y: number, cells: number, seed: number) => {
    const [px, py] = [(x / n) * cells, (y / n) * cells]
    const [i, j] = [Math.floor(px), Math.floor(py)]
    const [fx, fy] = [soft(px - i), soft(py - j)]
    const at = (a: number, b: number) => hash((a % cells) + (b % cells) * 131, seed)
    const top = at(i, j) + (at(i + 1, j) - at(i, j)) * fx
    return top + (at(i, j + 1) + (at(i + 1, j + 1) - at(i, j + 1)) * fx - top) * fy
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const fbm = (s: number) => grid(x, y, 4, s) * 0.5 + grid(x, y, 8, s + 1) * 0.26 + grid(x, y, 16, s + 2) * 0.15 + grid(x, y, 32, s + 3) * 0.09
      data.set([fbm(1) * 255, fbm(9) * 255, grid(x, y, 64, 17) * 255, Math.min(1, crack((x / n) * 9, (y / n) * 9, 9) * 3.2) * 255], (y * n + x) * 4)
    }
  shared = new THREE.DataTexture(data, n, n)
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping
  shared.magFilter = THREE.LinearFilter
  shared.minFilter = THREE.LinearMipmapLinearFilter
  shared.generateMipmaps = true
  shared.needsUpdate = true
  return shared
}
