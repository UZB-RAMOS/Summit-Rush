import * as THREE from 'three'

/** Blender'da yasalgan narsalar (art/props/make.py): soyasi uchlar rangiga pishirilgan. Hammasi bitta faylda keladi. */
export type Built = 'peshtoq' | 'rasta' | 'erkak' | 'ayol' | 'konteyner' | 'dvigatel' | 'ventil'
  | 'qoy' | 'tuya' | 'qarqara' | 'flamingo' | 'qorbobo' | 'koza' | 'garam' | 'uyalar' | 'otov' | 'asos' | 'tosin' | 'kanistr' | 'otboynik' | 'toskich' | 'panjara' | 'quvur'
  | 'shina' | 'bochka' | 'sandiq' | 'tapchan'
type Finish = 'mat' | 'metal'
interface Piece { pos: Float32Array; nor: Float32Array; col: Float32Array; index: Uint16Array }
type Head = Record<Built, { f: Finish; v: number; t: number; s: number }[]>
const models = new Map<string, Piece>()

/** Fayl tuzilishi make.py dagi `pack` bilan bir xil: sarlavha, keyin siqilgan ustunlar. */
export async function unpack(file: ArrayBuffer): Promise<void> {
  const long = new DataView(file).getUint32(0, true)
  const head = JSON.parse(new TextDecoder().decode(new Uint8Array(file, 4, long))) as Head
  const raw = new Uint8Array(await new Response(new Blob([new Uint8Array(file, 4 + long)]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer())
  let at = 0
  /** Avval past baytlar, keyin yuqori baytlar; qiymatlar — oldingisidan ayirma. */
  const column = (n: number, each: (value: number, i: number) => void) => {
    let last = 0
    for (let i = 0; i < n; i++) each((last = (last + (raw[at + i] | (raw[at + n + i] << 8))) & 0xffff), i)
    at += n * 2
  }
  for (const [name, parts] of Object.entries(head)) for (const { f, v, t, s } of parts) {
    const p: Piece = { pos: new Float32Array(v * 3), nor: new Float32Array(v * 3), col: new Float32Array(v * 3), index: new Uint16Array(t * 3) }
    for (let c = 0; c < 3; c++) column(v, (q, i) => { p.pos[i * 3 + c] = ((q << 16 >> 16) / 32767) * s })
    for (let c = 0; c < 3; c++, at += v) for (let i = 0; i < v; i++) p.nor[i * 3 + c] = (raw[at + i] << 24 >> 24) / 127
    for (let c = 0; c < 3; c++, at += v) for (let i = 0; i < v; i++) p.col[i * 3 + c] = (raw[at + i] / 255) ** 2
    column(t * 3, (q, i) => { p.index[i] = q })
    models.set(`${name}/${f}`, p)
  }
}

let wait: Promise<void> | null = null
/** Kelmasa o'yin to'xtamaydi: o'rnida kod chizgan sodda shakllar qoladi. */
export function loadBuilt(): Promise<void> {
  return (wait ??= fetch(new URL('../assets/props/props.bin', import.meta.url))
    .then(async (r) => { if (!r.ok) throw new Error(`props.bin ${r.status}`); await unpack(await r.arrayBuffer()) })
    .catch((e: unknown) => { wait = null; console.warn('3D buyumlar yuklanmadi', e) }))
}

/** Modelning yangi nusxasi; `tint` — kulrang modelga beriladigan rang. */
export function built(name: Built, finish: Finish = 'mat', tint?: number): THREE.BufferGeometry | null {
  const p = models.get(`${name}/${finish}`)
  if (!p) return null
  const col = p.col.slice()
  if (tint !== undefined) {
    const c = new THREE.Color(tint).toArray()
    for (let i = 0; i < col.length; i++) col[i] *= c[i % 3]
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(p.pos.slice(), 3))
  g.setAttribute('normal', new THREE.BufferAttribute(p.nor.slice(), 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setIndex(new THREE.BufferAttribute(p.index, 1))
  return g
}
