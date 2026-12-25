import type { Patch, V3 } from './loft.ts'

/** Blender'da yasalgan modelning bir bo'lagi: yarim mashina (z ≥ 0), narigi yarmi — ko'zgu. */
export interface Part {
  group: string
  material: string
  pos: Float32Array
  nor: Float32Array
  index: Uint32Array
  /** Faqat bir tomonda turadigan bo'lak (yakka egzoz): 1 — o'ngda, -1 — chapda. */
  only?: 1 | -1
}

interface Head { parts: { g: string; m: string; v: number; t: number; s?: 1 | -1 }[] }

/** Fayl tuzilishi art/cars/studio.py dagi export bilan bir xil: sarlavha, keyin siqilgan ustunlar. */
export async function decode(file: ArrayBuffer): Promise<Part[]> {
  const long = new DataView(file).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Head
  const packed = new Blob([new Uint8Array(file, 4 + long)]).stream().pipeThrough(new DecompressionStream('deflate'))
  const raw = new Uint8Array(await new Response(packed).arrayBuffer())
  let at = 0
  return head.parts.map(({ g, m, v, t, s }) => {
    // Har ustun: avval past baytlar, keyin yuqori baytlar; qiymatlar — oldingi nuqtadan ayirma.
    const column = () => {
      const out = new Int16Array(v)
      let last = 0
      for (let i = 0; i < v; i++) out[i] = last = (last + (raw[at + i] | (raw[at + v + i] << 8))) << 16 >> 16
      at += v * 2
      return out
    }
    const [x, y, z, a, b] = [column(), column(), column(), column(), column()]
    const pos = new Float32Array(v * 3)
    const nor = new Float32Array(v * 3)
    for (let i = 0; i < v; i++) {
      pos[i * 3] = x[i] / 8000
      pos[i * 3 + 1] = y[i] / 8000
      pos[i * 3 + 2] = z[i] / 8000
      let nx = a[i] / 32767
      let ny = b[i] / 32767
      const nz = 1 - Math.abs(nx) - Math.abs(ny)
      if (nz < 0) [nx, ny] = [(1 - Math.abs(ny)) * (nx < 0 ? -1 : 1), (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1)]
      const l = Math.hypot(nx, ny, nz) || 1
      nor[i * 3] = nx / l
      nor[i * 3 + 1] = ny / l
      nor[i * 3 + 2] = nz / l
    }
    const n = t * 3
    const index = new Uint32Array(n)
    let high = 0
    for (let i = 0; i < n; i++) {
      const k = high - (raw[at + i] | (raw[at + n + i] << 8) | (raw[at + n * 2 + i] << 16))
      index[i] = k
      if (k === high) high++
    }
    at += n * 3
    return { group: g, material: m, pos, nor, index, only: s }
  })
}

/** Bir nechta bo'lak — bitta yuza (proyeksiya va o'lchashlar uchun). */
export function patchOf(parts: Part[]): Patch {
  const out: Patch = { p: [], n: [], tri: [] }
  for (const { pos, nor, index } of parts) {
    const base = out.p.length
    for (let i = 0; i < pos.length; i += 3) {
      out.p.push([pos[i], pos[i + 1], pos[i + 2]] as V3)
      out.n.push([nor[i], nor[i + 1], nor[i + 2]] as V3)
    }
    for (const k of index) out.tri.push(base + k)
  }
  return out
}
