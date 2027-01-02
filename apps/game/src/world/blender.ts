import * as THREE from 'three'

/** Blender'da yasalgan narsalar (art/props/make.py, maps.py va houses.py): soyasi uchlar rangiga pishirilgan. Mayda buyumlar bitta faylda, yirik xarita buyumlari ikkinchisida keladi. */
export type Built = 'peshtoq' | 'rasta' | 'erkak' | 'ayol' | 'konteyner' | 'dvigatel' | 'ventil'
  | 'qoy' | 'tuya' | 'qarqara' | 'flamingo' | 'qorbobo' | 'koza' | 'garam' | 'uyalar' | 'otov' | 'asos' | 'tosin' | 'kanistr' | 'otboynik' | 'toskich' | 'panjara' | 'quvur'
  | 'shina' | 'bochka' | 'sandiq' | 'tapchan' | Big | Fitting
/** Uy va do'kon qismlari (houses.py). */
export type Fitting = 'deraza' | 'balkon' | 'karniz' | 'pilyastr' | 'vitrina' | 'soyabon' | 'narvon' | 'kafe' | 'ravoq' | 'ustuncha' | 'kungura' | 'shinak' | 'darcha' | 'qopqoq' | 'gulquti' | 'eshik' | 'ayvoncha' | 'fronton' | 'mori' | 'tomcha' | 'tosiq' | 'bursa'
  | 'darvoza' | 'mori_t' | 'quvurlar' | 'dokon'
export type Big = 'ustun' | 'qasr' | 'ark' | 'palax' | 'xarsang' | 'muzqoya' | 'tegirmon' | 'tegirmon_qanot' | 'traktor' | 'quduq' | 'qayiq' | 'tonka' | 'ratrak' | 'kolonna' | 'tuzuyum' | 'barja' | 'minora' | 'maqbara' | 'avtobus' | 'bekat'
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

const waits = new Map<string, Promise<void>>()
/** Kelmasa o'yin to'xtamaydi: o'rnida kod chizgan sodda shakllar qoladi. */
function load(url: URL): Promise<void> {
  let wait = waits.get(url.href)
  if (!wait) waits.set(url.href, (wait = fetch(url)
    .then(async (r) => { if (!r.ok) throw new Error(`${url.pathname} ${r.status}`); await unpack(await r.arrayBuffer()) })
    .catch((e: unknown) => { waits.delete(url.href); console.warn('3D buyumlar yuklanmadi', e) })))
  return wait
}
/** `simple` — «Yengil» grafika: yirik buyumlar va uy qismlari u yerda chizilmaydi, shuning uchun kutilmaydi. */
export async function loadBuilt(simple = false): Promise<void> {
  const big = Promise.all([load(new URL('../assets/props/maps.bin', import.meta.url)), load(new URL('../assets/props/houses.bin', import.meta.url))])
  await load(new URL('../assets/props/props.bin', import.meta.url))
  if (!simple) await big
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
