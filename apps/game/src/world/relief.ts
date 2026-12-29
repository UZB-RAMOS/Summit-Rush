import * as THREE from 'three'
import { hash } from './noise.ts'

const N = 512
/** Rasm yer ustida shuncha metrdan keyin takrorlanadi. */
export const TILE = 2.4

const soft = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** Takrorlanadigan silliq shovqin: har tugunda tasodifiy qiyalik, shuning uchun kataklari ko'rinmaydi. `gain` — ulushi, `ridge` — o'tkir qirrali. */
function lumps(h: Float32Array, cells: number, seed: number, gain: number, ridge = false): void {
  const way = Float32Array.from({ length: cells * cells * 2 }, (_, i) => { const a = hash(i >> 1, seed) * 6.2832; return i & 1 ? Math.sin(a) : Math.cos(a) })
  for (let y = 0; y < N; y++) {
    const py = (y / N) * cells, j = Math.floor(py), v = py - j, fy = soft(v), r0 = j * cells, r1 = ((j + 1) % cells) * cells
    for (let x = 0; x < N; x++) {
      const px = (x / N) * cells, i = Math.floor(px), u = px - i, fx = soft(u), k = (i + 1) % cells
      const [a, b, c, d] = [(r0 + i) * 2, (r0 + k) * 2, (r1 + i) * 2, (r1 + k) * 2]
      const g00 = way[a] * u + way[a + 1] * v, g10 = way[b] * (u - 1) + way[b + 1] * v
      const g01 = way[c] * u + way[c + 1] * (v - 1), g11 = way[d] * (u - 1) + way[d + 1] * (v - 1)
      const top = g00 + (g10 - g00) * fx
      const n = top + (g01 + (g11 - g01) * fx - top) * fy
      h[y * N + x] += (ridge ? 1 - Math.sqrt(n * n + 0.004) * 1.9 : n) * gain
    }
  }
}

/** Asfalt donalari: har katakda bitta tosh, balandligi va kattaligi har xil; balandrog'i ko'rinadi. */
function stones(h: Float32Array, cells: number, seed: number): void {
  const size = N / cells
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const id = i + j * cells
      const [cx, cy] = [(i + hash(id, seed)) * size, (j + hash(id, seed + 1)) * size]
      const r = size * (0.45 + 0.5 * hash(id, seed + 2))
      const high = 0.35 + 0.65 * hash(id, seed + 3)
      for (let y = Math.ceil(cy - r); y <= cy + r; y++)
        for (let x = Math.ceil(cx - r); x <= cx + r; x++) {
          const d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r)
          if (d >= 1) continue
          const k = ((y + N) % N) * N + ((x + N) % N)
          h[k] = Math.max(h[k], high * Math.sqrt(1 - d))
        }
    }
}

let shared: THREE.DataTexture | null = null
/** Yuza notekisligi: rg — asfalt donalarining, ba — tuproq va toshning og'ishi (0.5 — tekis). Uzoqda o'rtachasi tekisga aylanadi, shuning uchun jimirlamaydi. */
export function reliefTexture(): THREE.DataTexture {
  if (shared) return shared
  const [tar, soil] = [new Float32Array(N * N), new Float32Array(N * N)]
  stones(tar, 58, 3)
  lumps(tar, 128, 9, 0.16)
  for (const [cells, seed, gain, ridge] of [[4, 21, 2, false], [9, 22, 1.15, true], [19, 23, 0.85, false], [41, 24, 0.42, true], [83, 25, 0.3, false], [128, 26, 0.2, false]] as const) lumps(soil, cells, seed, gain, ridge)
  const data = new Uint8Array(N * N * 4)
  const lean = (h: Float32Array, y: number, x: number, k: number): [number, number] => {
    const [l, r, u, d] = [h[y * N + ((x + N - 1) % N)], h[y * N + ((x + 1) % N)], h[((y + N - 1) % N) * N + x], h[((y + 1) % N) * N + x]]
    const [a, b] = [(l - r) * k, (u - d) * k]
    const n = Math.hypot(a, b, 1)
    return [a / n, b / n]
  }
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const [a, b] = lean(tar, y, x, 1.5)
      const [c, d] = lean(soil, y, x, 5.5)
      data.set([a, b, c, d].map((v) => Math.round((v * 0.5 + 0.5) * 255)), (y * N + x) * 4)
    }
  shared = new THREE.DataTexture(data, N, N)
  shared.wrapS = shared.wrapT = THREE.RepeatWrapping
  shared.magFilter = THREE.LinearFilter
  shared.minFilter = THREE.LinearMipmapLinearFilter
  shared.generateMipmaps = true
  shared.anisotropy = 4
  shared.needsUpdate = true
  return shared
}

/** Narsaning yerga yaqin qismi qorayadi: osmon nuri u yerga kam tushadi. */
export function grounded(g: THREE.BufferGeometry, height: number, amount: number): void {
  const [p, c] = [g.attributes.position, g.attributes.color]
  if (!c) return
  for (let i = 0; i < p.count; i++) {
    const k = 1 - amount * (1 - THREE.MathUtils.smoothstep(p.getY(i), -0.05, height)) ** 1.5
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
  }
  c.needsUpdate = true
}
