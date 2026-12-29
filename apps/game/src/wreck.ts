import type { CarKey } from '@sr/content'
import * as THREE from 'three'
import type { CarModel } from './carModel.ts'
import { modelOf } from './car/model.ts'
import type { Crash } from './crash.ts'

const { clamp, smoothstep, lerp } = THREE.MathUtils
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)

// ——— Shovqin
const cell = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s) }
function noise(x: number, y: number, z: number): number {
  const [i, j, k] = [Math.floor(x), Math.floor(y), Math.floor(z)]
  const f = (t: number) => t * t * (3 - 2 * t)
  const [u, v, w] = [f(x - i), f(y - j), f(z - k)]
  const c = (a: number, b: number, d: number) => cell(i + a, j + b, k + d)
  return lerp(lerp(lerp(c(0, 0, 0), c(1, 0, 0), u), lerp(c(0, 1, 0), c(1, 1, 0), u), v), lerp(lerp(c(0, 0, 1), c(1, 0, 1), u), lerp(c(0, 1, 1), c(1, 1, 1), u), v), w)
}
/** Bukilgan tunuka: o'tkir qirralar, orasi tekis. */
const fold = (x: number, y: number, z: number) => 1 - Math.abs(noise(x, y, z) * 2 - 1) * 1.6

const NOISE = `
  float h1(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
  float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(mix(h1(i), h1(i + vec3(1,0,0)), f.x), mix(h1(i + vec3(0,1,0)), h1(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h1(i + vec3(0,0,1)), h1(i + vec3(1,0,1)), f.x), mix(h1(i + vec3(0,1,1)), h1(i + vec3(1,1,1)), f.x), f.y), f.z); }
  // Voronoy: x — eng yaqin chetgacha masofa, y — bo'lak raqami.
  vec2 shard(vec2 p){ vec2 n = floor(p), f = fract(p); float a = 8., b = 8.; float id = 0.;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j); vec3 k = vec3(n + g, 3.); vec2 o = vec2(h1(k), h1(k + 7.)); float d = length(g + o - f); if (d < a) { b = a; a = d; id = h1(k + 13.); } else if (d < b) b = d; }
    return vec2(b - a, id); }`
/** Materialga mashina koordinatasidagi rang-shaffoflik amalini qo'shadi. */
function shaded<T extends THREE.Material>(m: T, body: string): T {
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vUp = normal;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vAt; varying vec3 vUp;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${body}`)
  }
  m.customProgramCacheKey = () => body
  return m
}
/** Tirnalgan bo'yoq: yalang'och metall va tuproq izlari. `soot` — kuyganlik. */
const scraped = (amount: number, soot: number) => shaded(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.35, roughness: 0.6, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.6 }), `
  vec3 q = vAt; float up = smoothstep(.35, .8, abs(vUp.y));
  vec2 w = mix(vec2(q.x, q.y), vec2(q.x, q.z), step(.5, up));
  float zone = smoothstep(.62 - ${amount.toFixed(2)} * .5, .75, n3(q * 2.3 + 4.) + up * .18 + smoothstep(.9, 1.7, abs(q.x)) * .16);
  float tilt = (n3(q * 1.1 + 30.) - .5) * 1.6; vec2 r = vec2(w.x + w.y * tilt, w.y - w.x * tilt * .6);
  float lines = smoothstep(.74, .84, n3(vec3(r.x * 5., r.y * 150., 2.))) + smoothstep(.78, .88, n3(vec3(r.x * 9. + r.y * 20., r.y * 80., 9.))) + smoothstep(.72, .80, n3(q * 7. + 50.)) * .8;
  float bare = clamp(lines * zone, 0., 1.);
  float dirt = smoothstep(.42, .85, n3(q * 5. + 11.) * .6 + n3(q * 17.) * .4) * zone * .75;
  float burn = ${soot.toFixed(2)} * smoothstep(.22, .62, n3(q * 1.7 + 20.) * .65 + n3(q * 7.) * .35 + .12);
  diffuseColor.rgb = mix(mix(vec3(.24, .19, .14), vec3(.62, .64, .66), bare), vec3(.012, .011, .010), burn);
  diffuseColor.a = max(max(bare * .92, dirt), burn * .97);`)
/** Singan oyna: `gone` — tushib ketgan bo'laklar ulushi. */
const cracked = (gone: number, tint: number, opacity: number) => shaded(new THREE.MeshStandardMaterial({ color: tint, metalness: 0.1, roughness: 0.18, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 1.2 }), `
  vec2 g = mix(vec2(vAt.x, vAt.y), vec2(vAt.z, vAt.y * 1.2), step(.62, abs(vUp.x)));
  vec2 big = shard(g * 4.2 + 3.), small = shard(g * 13. + 9.);
  if (big.y < ${gone.toFixed(2)}) discard;
  float near = smoothstep(.75, .25, big.y);
  float line = max(smoothstep(.07, .0, big.x), smoothstep(.09, .0, small.x) * near);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.82, .88, .92), line * .85);
  diffuseColor.a = max(diffuseColor.a, line * .9);`)

/** Tutun va olov: har zarra — kameraga qaragan yumshoq dog'. */
class Smoke {
  readonly points: THREE.Points
  private readonly data: { pos: Float32Array; vel: Float32Array; look: Float32Array; life: Float32Array }
  private next = 0
  constructor(fire: boolean, private readonly most: number) {
    this.data = { pos: new Float32Array(most * 3), vel: new Float32Array(most * 3), look: new Float32Array(most * 3), life: new Float32Array(most * 2) }
    this.base = new Float32Array(most)
    this.size = new Float32Array(most)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.data.pos, 3))
    g.setAttribute('look', new THREE.BufferAttribute(this.data.look, 3))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: fire ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: !fire,
      uniforms: { scale: { value: 900 }, dark: { value: 0 } },
      vertexShader: `attribute vec3 look; uniform float scale; varying vec3 k; void main(){ k = look; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = look.y * scale / -p.z; }`,
      fragmentShader: `varying vec3 k; uniform float dark; ${NOISE}
        void main(){ vec2 c = gl_PointCoord - .5; float d = length(c) * 2.; float a = k.z * 6.283; vec2 r = mat2(cos(a), -sin(a), sin(a), cos(a)) * c;
          float puff = n3(vec3(r * 4.5, k.z * 37.)) * .6 + n3(vec3(r * 11., k.z * 91.)) * .4;
          float s = smoothstep(1., .25, d + (puff - .5) * 1.1) * k.x; if (s < .01) discard;
          ${fire ? 'vec3 t = mix(vec3(1., .16, .01), vec3(1., .52, .10), smoothstep(.05, .30, s)); gl_FragColor = vec4(t * s, 1.);' : 'vec3 t = mix(vec3(.66, .65, .64), vec3(.035), dark) * (.72 + puff * .5); gl_FragColor = vec4(t, s);'}
          #include <colorspace_fragment>
        }`,
    }))
    this.points.frustumCulled = false
    this.points.renderOrder = fire ? 6 : 5
  }
  dispose(): void { this.points.geometry.dispose(); (this.points.material as THREE.Material).dispose() }
  set(scale: number, dark: number): void { const u = (this.points.material as THREE.ShaderMaterial).uniforms; u.scale.value = scale; u.dark.value = dark }
  emit(at: THREE.Vector3, vel: THREE.Vector3, size: number, life: number, dense: number): void {
    const i = this.next
    this.next = (i + 1) % this.most
    this.data.pos.set(at.toArray(), i * 3); this.data.vel.set(vel.toArray(), i * 3)
    this.data.life.set([life, life], i * 2)
    this.data.look.set([dense, size, Math.random()], i * 3)
    this.base[i] = dense; this.size[i] = size
  }
  private readonly base: Float32Array
  private readonly size: Float32Array
  update(dt: number): void {
    const { pos, vel, look, life } = this.data
    for (let i = 0; i < this.most; i++) {
      const left = (life[i * 2] -= dt)
      if (left <= 0) { look[i * 3] = 0; continue }
      const t = 1 - left / life[i * 2 + 1]
      for (let k = 0; k < 3; k++) pos[i * 3 + k] += vel[i * 3 + k] * dt
      vel[i * 3] += 0.35 * dt
      look[i * 3] = this.base[i] * smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.35, 1))
      look[i * 3 + 1] = this.size[i] * (0.55 + t * 1.5)
    }
    for (const a of Object.values(this.points.geometry.attributes)) a.needsUpdate = true
  }
}


// ——— Geometriya
/** Maydalangan qobiq: bir nuqtadagi uchlar birga suriladi (`spot`), silliq choklar silliq qoladi (`soft`). */
interface Shell {
  pos: Float32Array; nor: Float32Array; index: Uint32Array; spot: Uint32Array; soft: Uint32Array
  /** Har uchning ezilishi: x, y, z — kuchga ko'paytiriladi, to'rtinchisi — tomning cho'kishi. */
  field: Float32Array
  /** Har uchburchak qaysi ajraladigan qismga tegishli: 0 — hech qaysi, 1 — kapot, 2 — old bamper, 3 — eshik, 4 — orqa bamper. */
  piece: Uint8Array
}
type Bare = Omit<Shell, 'field' | 'piece'>

/** Katta uchburchaklarni bo'ladi: tekis eshik ham eziladigan bo'lsin. Umumiy qirra bir xil bo'linadi, yoriq chiqmaydi. */
function refine(g: THREE.BufferGeometry, most: number, passes: number): Bare {
  const pos = Array.from(g.attributes.position.array as Float32Array)
  const nor = Array.from(g.attributes.normal.array as Float32Array)
  let idx: ArrayLike<number> = g.index!.array
  const limit = most * most
  for (let pass = 0; pass < passes; pass++) {
    const mids = new Map<number, number>()
    const count = pos.length / 3
    const mid = (a: number, b: number): number => {
      const [dx, dy, dz] = [pos[a * 3] - pos[b * 3], pos[a * 3 + 1] - pos[b * 3 + 1], pos[a * 3 + 2] - pos[b * 3 + 2]]
      if (dx * dx + dy * dy + dz * dz <= limit) return -1
      const key = a < b ? a * count + b : b * count + a
      let m = mids.get(key)
      if (m === undefined) {
        m = pos.length / 3
        for (let k = 0; k < 3; k++) { pos.push((pos[a * 3 + k] + pos[b * 3 + k]) / 2); nor.push((nor[a * 3 + k] + nor[b * 3 + k]) / 2) }
        mids.set(key, m)
      }
      return m
    }
    const next: number[] = []
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i], b = idx[i + 1], c = idx[i + 2]
      const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a)
      const n = +(ab >= 0) + +(bc >= 0) + +(ca >= 0)
      if (n === 0) next.push(a, b, c)
      else if (n === 3) next.push(a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca)
      else if (n === 1) { if (ab >= 0) next.push(a, ab, c, ab, b, c); else if (bc >= 0) next.push(a, b, bc, a, bc, c); else next.push(a, b, ca, ca, b, c) }
      else if (ab < 0) next.push(a, b, bc, a, bc, ca, ca, bc, c)
      else if (bc < 0) next.push(b, c, ca, b, ca, ab, ab, ca, a)
      else next.push(c, a, ab, c, ab, bc, bc, ab, b)
    }
    if (!mids.size) break
    idx = next
  }
  const count = pos.length / 3
  const [spot, soft] = [new Uint32Array(count), new Uint32Array(count)]
  const seen = new Map<number, number[]>()
  for (let i = 0; i < count; i++) {
    const key = (Math.round(pos[i * 3] * 2000) + 8000) * 1073741824 + (Math.round(pos[i * 3 + 1] * 2000) + 8000) * 32768 + Math.round(pos[i * 3 + 2] * 2000) + 8000
    const list = seen.get(key)
    if (!list) { seen.set(key, [i]); spot[i] = soft[i] = i; continue }
    spot[i] = list[0]
    const twin = list.find((j) => nor[i * 3] * nor[j * 3] + nor[i * 3 + 1] * nor[j * 3 + 1] + nor[i * 3 + 2] * nor[j * 3 + 2] > 0.7)
    soft[i] = twin === undefined ? i : soft[twin]
    list.push(i)
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), index: Uint32Array.from(idx), spot, soft }
}

/** Uchlarni tayyor maydon bo'yicha suradi va yorug'lik yo'nalishini qayta hisoblaydi. */
function bend(s: Shell, level: number, crush: number): { pos: Float32Array; nor: Float32Array } {
  const { index, soft, field } = s
  const pos = new Float32Array(s.pos)
  const count = pos.length / 3
  for (let i = 0; i < count; i++) {
    pos[i * 3] += field[i * 4] * level
    pos[i * 3 + 1] += field[i * 4 + 1] * level + field[i * 4 + 3] * crush
    pos[i * 3 + 2] += field[i * 4 + 2] * level
  }
  const nor = new Float32Array(pos.length)
  for (let i = 0; i < index.length; i += 3) {
    const a = index[i] * 3, b = index[i + 1] * 3, c = index[i + 2] * 3
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2]
    const vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx
    let k = soft[index[i]] * 3; nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz
    k = soft[index[i + 1]] * 3; nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz
    k = soft[index[i + 2]] * 3; nor[k] += nx; nor[k + 1] += ny; nor[k + 2] += nz
  }
  for (let i = 0; i < count; i++) {
    const j = soft[i] * 3, k = i * 3
    if (j === k) { const l = 1 / (Math.sqrt(nor[j] * nor[j] + nor[j + 1] * nor[j + 1] + nor[j + 2] * nor[j + 2]) || 1); nor[j] *= l; nor[j + 1] *= l; nor[j + 2] *= l }
    else { nor[k] = nor[j]; nor[k + 1] = nor[j + 1]; nor[k + 2] = nor[j + 2] }
  }
  return { pos, nor }
}

/** Faqat ishlatilgan uchlar qoladi, koordinatalar `from` dan sanaladi. */
function compact(pos: ArrayLike<number>, nor: ArrayLike<number>, index: Uint32Array, from: THREE.Vector3): THREE.BufferGeometry {
  const map = new Int32Array(pos.length / 3).fill(-1)
  let count = 0
  const out = index.map((k) => (map[k] < 0 ? (map[k] = count++) : map[k]))
  const [p, n] = [new Float32Array(count * 3), new Float32Array(count * 3)]
  for (let k = 0; k < map.length; k++) {
    const at = map[k] * 3
    if (at < 0) continue
    p[at] = pos[k * 3] - from.x; p[at + 1] = pos[k * 3 + 1] - from.y; p[at + 2] = pos[k * 3 + 2] - from.z
    n[at] = nor[k * 3]; n[at + 1] = nor[k * 3 + 1]; n[at + 2] = nor[k * 3 + 2]
  }
  return geometry(p, n, out)
}
function geometry(pos: Float32Array, nor: Float32Array, index: Uint32Array): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

const isPaint = (m: THREE.Mesh) => m.material instanceof THREE.MeshPhysicalMaterial && !m.material.transparent
const isCaster = (m: THREE.Mesh) => m.castShadow && m.material instanceof THREE.MeshBasicMaterial
/** Ichki pol va g'ildirak uyalari: ajralgan qismga ergashmaydi. */
const isInner = (m: THREE.Mesh) => m.material instanceof THREE.MeshStandardMaterial && m.material.side === THREE.DoubleSide
const bodyMeshes = (car: CarModel) => car.body.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh && !!o.geometry.index)

/** Shu mashinada nima qayerda ezilishi va nima ajralishi: shakldan kelib chiqadi, tezlikka bog'liq emas. */
function plan(key: CarKey) {
  const { fit } = modelOf(key)!
  const { meta, axles, wide, nose, tail } = fit
  const [roof, mid] = [fit.roof.y, (axles[0] + axles[1]) / 2]
  // Past mashinada ezilish ham kamroq: tom o'rindiqdan pastga tushmasin.
  const tall = clamp((roof - fit.belt(mid)) / 0.45, 0.45, 1)
  // Zarbalar: tumshuq, kapot, orqa burchak va yonlar — joyi, yo'nalishi, radiusi, chuqurligi.
  const hits: [THREE.Vector3, THREE.Vector3, number, number][] = [
    [V(nose - 0.1, 0.45, 0.45), V(-0.85, -0.35, -0.4), 0.95, 0.42], [V(nose - 0.35, fit.deck(nose - 0.4), -0.1), V(-0.2, -1, 0), 0.7, 0.2],
    [V(tail + 0.1, 0.5, 0.5), V(0.7, -0.3, -0.4), 0.7, 0.2], [V(mid + 0.35, 0.35, wide), V(0, 0.05, -1), 0.75, 0.17], [V(mid - 0.75, 0.45, wide), V(0.1, 0, -1), 0.55, 0.17],
    [V(mid, 0.4, -wide), V(0, 0, 1), 0.8, 0.14],
  ]
  const field = (pos: Float32Array, spot: Uint32Array) => {
    const out = new Float32Array((pos.length / 3) * 4)
    for (let i = 0; i < pos.length / 3; i++) {
      const j = spot[i]
      if (j !== i) { for (let k = 0; k < 4; k++) out[i * 4 + k] = out[j * 4 + k]; continue }
      const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]
      let sx = 0, sy = 0, sz = 0, press = 0
      for (const [at, dir, r, deep] of hits) {
        const d2 = ((x - at.x) ** 2 + (y - at.y) ** 2 + (z - at.z) ** 2) / (r * r)
        if (d2 >= 1) continue
        const w = (1 - d2) ** 2
        sx += dir.x * w * deep; sy += dir.y * w * deep; sz += dir.z * w * deep
        press += w
      }
      // Tom ichkariga cho'kadi, ustunlar yonga og'adi.
      const belt = fit.belt(clamp(x, tail, nose))
      const high = smoothstep(y, belt - 0.02, roof)
      out[i * 4 + 3] = -(y - belt) * high * (0.75 + 0.45 * smoothstep(x, mid - 0.8, mid + 0.9) + 0.15 * Math.sin(z * 5 + x * 3))
      sz += high * 0.12 * tall; sx -= high * 0.09 * tall
      press = clamp(press + high * 0.9, 0.12, 1)
      // Bukilgan tunuka to'lqini, ichkariga qarab.
      const crease = ((fold(x * 3.1, y * 3.1 + 5, z * 3.1) - 0.45) * 0.11 + (fold(x * 8 + 3, y * 8, z * 8) - 0.5) * 0.034) * press * 1.15 * (0.6 + 0.4 * tall)
      const ix = clamp(mid - x, -0.7, 0.7), iy = 0.25 - y
      const l = crease / (Math.sqrt(ix * ix + iy * iy + z * z) || 1)
      out[i * 4] = sx + ix * l; out[i * 4 + 1] = sy + iy * l; out[i * 4 + 2] = sz - z * l
    }
    return out
  }
  const [glassFoot] = meta.screen
  const door = [meta.gaps[1]?.[1]?.[0] ?? mid - 0.2, meta.gaps[0]?.[1]?.[0] ?? mid + 0.9].sort((a, b) => a - b)
  const [low, back] = [fit.belt(nose - 0.3) * 0.62, fit.belt(tail + 0.2) * 0.55]
  const pieceAt = (x: number, y: number, z: number, ny: number, nz: number) =>
    ny > 0.45 && x > glassFoot + 0.02 && x < nose - 0.16 && Math.abs(z) < wide * 0.7 && y > fit.deck(x) - 0.16 ? 1
      : x > nose - 0.42 && y < low ? 2
        : z > wide * 0.45 && Math.abs(nz) > 0.3 && x > door[0] + 0.02 && x < door[1] - 0.02 && y > 0 && y < fit.belt(x) + 0.02 ? 3
          : x < tail + 0.3 && y < back ? 4 : 0
  const pieces = ({ pos, nor, index }: Bare) => {
    const out = new Uint8Array(index.length / 3)
    for (let i = 0; i < out.length; i++) {
      const a = index[i * 3] * 3, b = index[i * 3 + 1] * 3, c = index[i * 3 + 2] * 3
      out[i] = pieceAt((pos[a] + pos[b] + pos[c]) / 3, (pos[a + 1] + pos[b + 1] + pos[c + 1]) / 3, (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3, (nor[a + 1] + nor[b + 1] + nor[c + 1]) / 3, (nor[a + 2] + nor[b + 2] + nor[c + 2]) / 3)
    }
    return out
  }
  return { field, pieces }
}

/** Maydalash og'ir ish: har mashinaga bir marta, parda ortida bajariladi. */
const shells = new WeakMap<THREE.BufferGeometry, Shell>()
function shellOf(key: CarKey, m: THREE.Mesh, fine: number): Shell {
  let s = shells.get(m.geometry)
  if (s) return s
  const bare = isCaster(m) || isInner(m) ? refine(m.geometry, 0.2, 2) : refine(m.geometry, isPaint(m) ? fine : fine * 1.7, 5)
  const { field, pieces } = plan(key)
  s = { ...bare, field: field(bare.pos, bare.spot), piece: isCaster(m) || isInner(m) ? new Uint8Array(bare.index.length / 3) : pieces(bare) }
  shells.set(m.geometry, s)
  return s
}
/** Uchburchak o'lchami, metr: kuchli qurilmada mayda. */
export const FINE = { rich: 0.075, plain: 0.12 }
/** Navbatdagi bitta bo'lakni tayyorlaydi; hammasi tayyor bo'lsa — true. */
export function prepareWreck(key: CarKey, car: CarModel, rich: boolean): boolean {
  const next = bodyMeshes(car).find((m) => !shells.has(m.geometry))
  if (next) shellOf(key, next, rich ? FINE.rich : FINE.plain)
  return !next
}

// ——— Uchib ketgan bo'laklar
type Ground = (x: number, z: number) => number
const [Q, R1, R2] = [new THREE.Quaternion(), V(), V()]
/** Yerga tegib sakraydigan va dumalab to'xtaydigan qattiq jism. */
class Debris {
  readonly vel = V()
  readonly spin = V()
  private readonly points: THREE.Vector3[]
  private readonly ease: number
  private calm = 0
  constructor(readonly object: THREE.Object3D, half: THREE.Vector3, round: boolean) {
    this.points = round
      ? Array.from({ length: 24 }, (_, i) => V(Math.cos((i * Math.PI) / 6) * half.x, Math.sin((i * Math.PI) / 6) * half.y, (i < 12 ? -1 : 1) * half.z))
      : [-1, 1].flatMap((x) => [-1, 1].flatMap((y) => [-1, 1].map((z) => V(x * half.x, y * half.y, z * half.z))))
    this.ease = 1 / (0.36 * half.lengthSq() + 0.004)
  }
  update(dt: number, ground: Ground): void {
    if (this.calm > 0.5) return
    const { object: o, vel, spin } = this
    const h = dt / 2
    for (let n = 0; n < 2; n++) {
      vel.y -= 9.81 * h
      o.position.addScaledVector(vel, h)
      const w = spin.length()
      if (w > 1e-4) o.quaternion.premultiply(Q.setFromAxisAngle(R1.copy(spin).divideScalar(w), w * h)).normalize()
      let deep = 0
      for (const p of this.points) {
        const r = R1.copy(p).applyQuaternion(o.quaternion)
        const pen = ground(o.position.x + r.x, o.position.z + r.z) - o.position.y - r.y
        if (pen <= 0) continue
        deep = Math.max(deep, pen)
        const v = R2.copy(spin).cross(r).add(vel)
        const push = Math.max(0, -v.y * 1.28 + pen * 2) / (1 + (r.x * r.x + r.z * r.z) * this.ease)
        const slide = Math.hypot(v.x, v.z)
        const drag = slide > 1e-3 ? Math.min(push * 0.55, slide / (1 + r.lengthSq() * this.ease)) / slide : 0
        const [jx, jy, jz] = [-v.x * drag, push, -v.z * drag]
        vel.x += jx; vel.y += jy; vel.z += jz
        spin.x += (r.y * jz - r.z * jy) * this.ease; spin.y += (r.z * jx - r.x * jz) * this.ease; spin.z += (r.x * jy - r.y * jx) * this.ease
      }
      o.position.y += deep * 0.6
      if (deep > 0) { spin.multiplyScalar(1 - 2.2 * h); vel.multiplyScalar(1 - 0.8 * h) }
    }
    this.calm = vel.lengthSq() < 0.03 && spin.lengthSq() < 0.05 ? this.calm + dt : 0
  }
}

/** Oyna, bo'yoq va plastik parchalari: har turi bitta chizish. */
class Shards {
  readonly mesh: THREE.InstancedMesh
  private readonly at: Float32Array
  private readonly vel: Float32Array
  private time = 0
  private readonly put = new THREE.Object3D()
  constructor(g: THREE.BufferGeometry, m: THREE.Material, private readonly count: number, seed: number, place: (i: number, p: THREE.Vector3, v: THREE.Vector3) => void) {
    this.mesh = new THREE.InstancedMesh(g, m, count)
    this.mesh.frustumCulled = false
    this.at = new Float32Array(count * 7)
    this.vel = new Float32Array(count * 3)
    const [p, v] = [V(), V()]
    for (let i = 0; i < count; i++) {
      place(i, p, v)
      this.at.set([p.x, p.y, p.z, cell(i, seed, 3) * 6, cell(i, seed, 4) * 6, cell(i, seed, 5) * 6, 0.45 + cell(i, seed, 6) * 1.1], i * 7)
      this.vel.set([v.x, v.y, v.z], i * 3)
    }
    this.write()
  }
  private write(): void {
    const { at, put } = this
    for (let i = 0; i < this.count; i++) {
      const k = i * 7
      put.position.set(at[k], at[k + 1], at[k + 2])
      put.rotation.set(at[k + 3], at[k + 4], at[k + 5])
      put.scale.setScalar(at[k + 6])
      put.updateMatrix()
      this.mesh.setMatrixAt(i, put.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
  update(dt: number, ground: Ground): void {
    if (!dt || (this.time += dt) > 4) return
    const { at, vel } = this
    for (let i = 0; i < this.count; i++) {
      const [k, j] = [i * 7, i * 3]
      vel[j + 1] -= 9.81 * dt
      for (let a = 0; a < 3; a++) at[k + a] += vel[j + a] * dt
      const low = ground(at[k], at[k + 2]) + 0.014
      if (at[k + 1] < low) {
        at[k + 1] = low
        vel[j + 1] *= vel[j + 1] < -1 ? -0.28 : 0
        vel[j] *= 0.55; vel[j + 2] *= 0.55
        at[k + 3] *= 0.4; at[k + 5] *= 0.4
      } else { at[k + 3] += dt * 9; at[k + 5] += dt * 7 }
    }
    this.write()
  }
}

export interface Ruin {
  /** Chiroqlarning qolgan yorug'ligi, 0…1. */
  readonly glow: number
  /** Har kadr: bo'laklar, tutun va olov. Qaytaradi: ezilgan mashina shuncha metr pastroq chiziladi. */
  tick(dt: number, scale: number, rolling: boolean): number
  /** Mashinani butun holatiga qaytaradi. */
  undo(): void
}

/** Dvigateli orqada turadigan mashinalar: olov va tutun orqadan chiqadi, kapot ostida dvigatel ko'rinmaydi. */
const REAR: ReadonlySet<CarKey> = new Set(['vetta', 'hyper', 'aventador', 'vespero', 'zarba', 'trassa', 'piuma', 'parsek', 'libellula', 'tovron'])

/** Hamma avariyada bir xil materiallar: birinchi zarbada ekran qotmasin, shuning uchun oldindan tayyorlanadi. */
const wears = new Map<string, THREE.Material>()
const keep = (id: string, make: () => THREE.Material) => { let m = wears.get(id); if (!m) wears.set(id, (m = make())); return m }
const wearOf = (kind: Crash['kind']) => keep(`tirnalgan/${kind}`, () => scraped(kind === 'yengil' ? 0.45 : 0.85, kind === 'yongin' ? 1 : 0))
const GONE = { yengil: 0.1, pachaq: 0.62, bolak: 0.78, yongin: 0.85 }
const crackOf = (kind: Crash['kind'], dark: boolean) => keep(`oyna/${kind}/${dark}`, () => cracked(GONE[kind], kind === 'yongin' ? 0x0a0908 : 0x26323a, dark ? 0.62 : 0.34))
const steel = (id: string, color: number, rough: number, metal = 0.6) => keep(id, () => new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough }))
const liner = () => keep('ichi', () => new THREE.MeshStandardMaterial({ color: 0x101113, roughness: 0.9, side: THREE.BackSide }))
const shardGlass = () => keep('parcha', () => new THREE.MeshStandardMaterial({ color: 0xcfe4ea, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.8 }))
const plastic = () => steel('plastik', 0x15171a, 0.6, 0)

/** Bir marta bekorga buzib ko'radi: brauzer shu amallarni oldindan tezlashtirib oladi, birinchi zarba ham silliq chiqadi. */
export function rehearseWreck(key: CarKey, car: CarModel, rich: boolean): void {
  for (const kind of ['bolak', 'pachaq'] as const) wreckCar(key, car, { kind, speed: 30, vx: 0, vy: 0 }, new THREE.Group(), () => 0, rich).undo()
}

/** Avariyada kerak bo'ladigan shaderlar: sahnaga bir zum qo'shib tayyorlanadi. */
export function wreckSamples(): THREE.Object3D {
  const g = new THREE.Group()
  const box = new THREE.BoxGeometry(0.01, 0.01, 0.01)
  for (const m of [wearOf('yengil'), wearOf('pachaq'), wearOf('yongin'), crackOf('yengil', true), crackOf('pachaq', true), crackOf('bolak', true), crackOf('yongin', true), liner()]) g.add(new THREE.Mesh(box, m))
  g.add(new THREE.InstancedMesh(box, shardGlass(), 1), new THREE.InstancedMesh(box, plastic(), 1), new Smoke(false, 1).points, new Smoke(true, 1).points)
  return g
}

/**
 * Mashinani buzadi. Mashina shu lahzadagi joyida turadi; parchalar `scene` ga tushadi va `ground` bo'yicha sakraydi.
 * `rich` — kuchli qurilma: mayda ezilish va ko'proq parcha.
 */
export function wreckCar(key: CarKey, car: CarModel, crash: Crash, scene: THREE.Object3D, ground: Ground, rich: boolean): Ruin {
  const { kind } = crash
  const { fit } = modelOf(key)!
  const { meta, axles, wide, nose, tail } = fit
  const rear = REAR.has(key)
  const [roof, mid] = [fit.roof.y, (axles[0] + axles[1]) / 2]
  // Bir turning ichida ham tezroq urilgani qattiqroq eziladi.
  const more = { yengil: smoothstep(crash.speed, 0, 9), pachaq: smoothstep(crash.speed, 9, 22), bolak: smoothstep(crash.speed, 22, 60), yongin: smoothstep(crash.speed, 12, 50) }[kind]
  const level = { yengil: 0.22 + more * 0.16, pachaq: 0.95 + more * 0.4, bolak: 0.8 + more * 0.35, yongin: 0.85 + more * 0.3 }[kind]
  const crush = { yengil: 0.08 + more * 0.08, pachaq: 0.5 + more * 0.14, bolak: 0.44 + more * 0.12, yongin: 0.48 + more * 0.12 }[kind]

  car.root.updateMatrixWorld(true)
  const frame = car.body.matrixWorld.clone()
  const upright = frame.elements[5] > 0.3
  const undo: (() => void)[] = []
  const trash: { dispose(): void }[] = []
  const add = (parent: THREE.Object3D, o: THREE.Object3D) => { parent.add(o); undo.push(() => o.removeFromParent()); return o }
  const swap = <T extends object, K extends keyof T>(o: T, k: K, v: T[K]) => { const old = o[k]; o[k] = v; undo.push(() => { o[k] = old }) }
  swap(car, 'reflect', () => {})

  const tall = clamp((roof - fit.belt(mid)) / 0.45, 0.45, 1)
  const fine = rich ? FINE.rich : FINE.plain
  const meshes = bodyMeshes(car)
  const loose: Debris[] = []
  const shards: Shards[] = []
  // Bo'laklar mashina bilan bir tomonga uchadi, tezroq urilsa uzoqroq.
  const force = clamp(crash.speed / 24, 0.35, 1.9)
  let toss = 0
  const rnd = (k: number) => (cell(++toss, k, 9) - 0.5) * 2
  const launch = (o: THREE.Object3D, at: THREE.Vector3, half: THREE.Vector3, round: boolean, out: THREE.Vector3) => {
    o.applyMatrix4(new THREE.Matrix4().multiplyMatrices(frame, new THREE.Matrix4().makeTranslation(at)))
    add(scene, o)
    const d = new Debris(o, half, round)
    const way = out.clone().transformDirection(frame)
    d.vel.set(crash.vx * (0.55 + 0.25 * rnd(1)), Math.max(0, crash.vy * 0.3) + 1.4 + 1.7 * force + rnd(2), rnd(3) * 0.8).addScaledVector(way, 1.2 + 1.6 * force)
    // Kameraga yoki orqadagi daraxtlarga urilmasin: yon tezligi cheklangan.
    d.vel.z = clamp(d.vel.z, -2.6, 2.4)
    d.vel.x = clamp(d.vel.x, -9, 17)
    d.spin.set(rnd(4), rnd(5), rnd(6)).multiplyScalar(2.5 + 3 * force)
    loose.push(d)
  }

  // Ajraladigan qismlar: qaysi biri, qayoqqa.
  const off = new Map<number, THREE.Vector3>()
  if (kind === 'bolak' || (kind !== 'yengil' && !upright)) off.set(1, V(0.2, 1, 0.15))
  if (kind === 'bolak') off.set(2, V(1, 0.2, 0)).set(3, V(-0.1, 0.1, 1))
  if (kind === 'bolak' || kind === 'pachaq') off.set(4, V(-1, 0.2, 0.1))
  const parts = new Map<number, { mesh: THREE.Mesh; pos: Float32Array; nor: Float32Array; index: Uint32Array }[]>()

  const samples: THREE.Vector3[][] = [[], []]
  for (const m of meshes) {
    const shell = shellOf(key, m, fine)
    const { pos, nor } = bend(shell, level, crush)
    const sizes = [0, 0, 0, 0, 0]
    for (const p of shell.piece) sizes[off.has(p) ? p : 0]++
    let left = shell.index
    if (sizes[0] < shell.piece.length) {
      const lists = sizes.map((n) => new Uint32Array(n * 3))
      const at = [0, 0, 0, 0, 0]
      for (let i = 0; i < shell.piece.length; i++) {
        const k = off.has(shell.piece[i]) ? shell.piece[i] : 0
        const list = lists[k]
        list[at[k]++] = shell.index[i * 3]; list[at[k]++] = shell.index[i * 3 + 1]; list[at[k]++] = shell.index[i * 3 + 2]
      }
      left = lists[0]
      for (const k of off.keys()) if (sizes[k]) parts.set(k, [...(parts.get(k) ?? []), { mesh: m, pos, nor, index: lists[k] }])
    }
    const g = geometry(pos, nor, left)
    trash.push(g)
    swap(m, 'geometry', g)
    if (isPaint(m)) {
      const step = Math.max(1, Math.floor(pos.length / 3 / 260))
      for (let i = 0; i < pos.length / 3; i += step) { samples[0].push(V().fromArray(shell.pos, i * 3)); samples[1].push(V().fromArray(pos, i * 3)) }
      add(car.body, new THREE.Mesh(g, liner()))
      add(car.body, new THREE.Mesh(g, wearOf(kind))).renderOrder = 1
    }
  }
  // Ajralgan qismlar o'z markazi bilan alohida uchadi.
  for (const [k, list] of parts) {
    const box = new THREE.Box3()
    const p = V()
    for (const { pos, index } of list) for (const i of index) box.expandByPoint(p.fromArray(pos, i * 3))
    const [centre, half] = [box.getCenter(V()), box.getSize(V()).multiplyScalar(0.5)]
    const o = new THREE.Group()
    for (const { mesh, pos, nor, index } of list) {
      const g = compact(pos, nor, index, centre)
      trash.push(g)
      const part = new THREE.Mesh(g, (mesh.material as THREE.Material).transparent ? crackOf(kind, true) : mesh.material)
      part.castShadow = true
      o.add(part)
      if (isPaint(mesh)) o.add(new THREE.Mesh(g, liner()))
    }
    launch(o, centre, half, false, off.get(k)!)
  }

  // Oynalar yoriladi yoki to'kiladi, chiroqlar o'chadi.
  for (const m of meshes) {
    const mat = m.material as THREE.MeshPhysicalMaterial
    if (!mat.transparent || !(mat instanceof THREE.MeshPhysicalMaterial)) continue
    if (mat.opacity < 0.2 || mat.color.r > mat.color.b * 3) { if (kind !== 'yengil') swap(m, 'visible', false) }
    else swap(m, 'material', crackOf(kind, mat.opacity > 0.8))
  }
  // Kuygan mashina: hamma narsa qorayadi. Asl materiallar tegilmaydi.
  if (kind === 'yongin') {
    const burnt = new Map<THREE.Material, THREE.Material>()
    for (const m of [...meshes, ...car.front.children.flatMap((w) => w.children), ...car.rear.children] as THREE.Mesh[]) {
      const own = m.material as THREE.MeshStandardMaterial
      if (!own.color || own.transparent || isCaster(m)) continue
      let dark = burnt.get(own) as THREE.MeshStandardMaterial | undefined
      if (!dark) {
        dark = own.clone()
        dark.onBeforeCompile = own.onBeforeCompile
        dark.customProgramCacheKey = own.customProgramCacheKey
        dark.color.multiplyScalar(0.35)
        dark.roughness = Math.max(0.75, dark.roughness ?? 0)
        burnt.set(own, dark)
        trash.push(dark)
      }
      swap(m, 'material', dark)
    }
  }
  // Haydovchi ko'rinmaydi, o'rnida ochilgan xavfsizlik yostiqlari.
  if (kind !== 'yengil') {
    for (const o of car.crew) { const old = o.scale.clone(); o.scale.setScalar(0.001); undo.push(() => o.scale.copy(old)) }
    if (kind !== 'yongin') {
      const g = new THREE.SphereGeometry(0.2, 18, 12).scale(0.75, 0.8 * tall, 1)
      trash.push(g)
      for (const z of [-0.34, 0.34]) add(car.body, new THREE.Mesh(g, steel('yostiq', 0xd8d6cf, 0.95, 0))).position.set(meta.seat[0] + 0.32, meta.seat[1] + 0.3 * tall, z)
    }
    // Kapot ostidagi dvigatel: kapot uchib ketgach ko'rinadi.
    const [ex, ey] = [axles[0] - 0.02, fit.deck(axles[0]) - 0.32]
    const block = (g: THREE.BufferGeometry, x: number, y: number, z: number, m: THREE.Material, tilt = 0) => { trash.push(g); const o = add(car.body, new THREE.Mesh(g, m)); o.position.set(x, y, z); o.rotation.z = tilt }
    if (!rear) {
      block(new THREE.BoxGeometry(0.42, 0.2, 0.5), ex, ey, 0, steel('blok', 0x3a3d41, 0.55)); block(new THREE.BoxGeometry(0.3, 0.06, 0.38), ex, ey + 0.12, 0, steel('qopqoq', 0x15171a, 0.55), 0.08)
      block(new THREE.BoxGeometry(0.18, 0.14, 0.2), ex - 0.05, ey + 0.04, 0.4, plastic()); block(new THREE.BoxGeometry(0.05, 0.24, 0.8), ex + 0.36, ey - 0.02, 0, steel('panjara', 0x5d6165, 0.55))
    } else block(new THREE.BoxGeometry(0.6, 0.12, 0.7), ex + 0.1, ey - 0.02, 0, plastic())
  }

  // G'ildiraklar: pachaqda old g'ildirak qiyshayadi, bo'laklanishda kamera tomondagi ikkitasi uchib ketadi.
  const unbolt = (axle: THREE.Object3D, z: number): THREE.Group => {
    const g = new THREE.Group()
    for (const m of [...axle.children] as THREE.Mesh[]) {
      if (!m.geometry?.index) continue
      const { position, normal, uv } = m.geometry.attributes
      const all = m.geometry.index.array
      const s = [1, -1].map((side) => Uint32Array.from((all as Uint32Array).filter((_, i) => { const t = i - (i % 3); return (position.getZ(all[t]) + position.getZ(all[t + 1]) + position.getZ(all[t + 2])) * side > 0 })))
      if (!s[0].length) continue
      const cut = (index: Uint32Array, from: number) => {
        const out = new THREE.BufferGeometry()
        out.setAttribute('position', from ? new THREE.BufferAttribute(new Float32Array(position.array).map((v, i) => (i % 3 === 2 ? v - from : v)), 3) : position)
        out.setAttribute('normal', normal)
        if (uv) out.setAttribute('uv', uv)
        out.setIndex(new THREE.BufferAttribute(index, 1))
        trash.push(out)
        return out
      }
      const part = new THREE.Mesh(cut(s[0], z), m.material)
      part.castShadow = m.castShadow
      g.add(part)
      swap(m, 'geometry', cut(s[1], 0))
    }
    return g
  }
  const track = meta.track[0]
  /** Old o'ng g'ildirak alohida turadi: nusxasi olinadi, o'zi yashiriladi. */
  const takeFront = (): THREE.Group => {
    const own = car.front.children.find((w) => w.position.z > 0)!
    const g = new THREE.Group()
    for (const m of own.children as THREE.Mesh[]) { const part = new THREE.Mesh(m.geometry, m.material); part.castShadow = m.castShadow; g.add(part) }
    swap(own, 'visible', false)
    return g
  }
  if (kind === 'pachaq' || kind === 'yongin') {
    const w = takeFront()
    w.position.set(0, 0.03, track)
    w.rotation.set(0.38, 0.28, 0)
    add(car.front, w)
  } else if (kind === 'bolak') for (const [axle, x] of [[car.front, axles[0]], [car.rear, axles[1]]] as const) {
    const r = -fit.under(mid) + 0.2
    launch(axle === car.front ? takeFront() : unbolt(axle, track), V(x, 0, track), V(r > 0.25 ? Math.min(0.42, r) : 0.33, r > 0.25 ? Math.min(0.42, r) : 0.33, meta.wheels.width / 2), true, V(x > mid ? 0.6 : -0.3, 0.2, 0.8))
  }

  // Parchalar oynalar va bamperlar yonidan sochiladi.
  const many = Math.round({ yengil: 26, pachaq: 90, bolak: 200, yongin: 80 }[kind] * (rich ? 1 : 0.5))
  const scatter = (seed: number) => (i: number, p: THREE.Vector3, v: THREE.Vector3) => {
    const u = (k: number) => cell(i, seed, k)
    p.set(lerp(tail, nose, u(10)), lerp(0.1, roof * 0.8, u(11)), (u(12) - 0.5) * 2 * wide).applyMatrix4(frame)
    p.y = Math.max(p.y, ground(p.x, p.z) + 0.05)
    v.set(crash.vx * (0.25 + 0.55 * u(13)) + (u(14) - 0.5) * 3 * force, 1 + 3 * u(15) * force, (u(16) - 0.5) * 3.4 * force)
    v.x = clamp(v.x, -10, 16)
  }
  const paint = meshes.filter(isPaint).sort((a, b) => b.geometry.attributes.position.count - a.geometry.attributes.position.count)[0]
  // Bo'yoq parchasi oddiy materialda: kuzov bo'yog'ining shaderi donador chizish uchun qayta yig'ilib, zarba lahzasida ekranni qotirardi.
  const chip = plastic().clone() as THREE.MeshStandardMaterial
  if (paint) chip.color.copy((paint.material as THREE.MeshPhysicalMaterial).color)
  trash.push(chip)
  for (const [g, m, n, seed] of [
    [new THREE.TetrahedronGeometry(0.035), shardGlass(), many, 1], [new THREE.BoxGeometry(0.12, 0.012, 0.05), plastic(), Math.round(many / 4), 2],
    [new THREE.BoxGeometry(0.1, 0.01, 0.07), chip, Math.round(many / 6), 3],
  ] as const) {
    const s = new Shards(g, m, n, seed, scatter(seed))
    add(scene, s.mesh)
    trash.push(g, s.mesh)
    shards.push(s)
  }

  const burning = kind === 'yongin'
  const [smoke, fire] = [new Smoke(false, rich ? 260 : 130), new Smoke(true, burning ? (rich ? 200 : 110) : 1)]
  add(scene, smoke.points); if (burning) add(scene, fire.points)
  trash.push(smoke, fire)
  const engine = rear ? axles[1] + 0.1 : axles[0]
  const pace = rich ? 0.028 : 0.056
  let debt = 0
  let sag = 0
  const [was, now, drift] = [V().setFromMatrixPosition(frame), V(), V()]
  let age = 0
  // Kadr orasidagi yo'l bo'ylab taqsimlanadi, mashinaning tezligi ham o'tadi.
  const spot = (x: number, y: number, z: number) => car.body.localToWorld(V(x, y, z)).addScaledVector(back, Math.random())
  const back = V()
  const blow = (x: number, y: number, z: number) => V(x, y, z).addScaledVector(drift, 0.72)
  const jig = (k: number) => (Math.random() - 0.5) * k
  const probe = V()
  const lowest = (list: THREE.Vector3[]) => {
    let low = Infinity
    for (const s of list) { probe.copy(s).applyMatrix4(car.body.matrixWorld); low = Math.min(low, probe.y - ground(probe.x, 0)) }
    return low
  }
  return {
    glow: kind === 'yengil' ? 0.35 : 0,
    tick(dt, scale, rolling) {
      if (dt > 0) {
        age += dt
        for (const d of loose) d.update(Math.min(dt, 1 / 30), ground)
        for (const s of shards) s.update(Math.min(dt, 1 / 30), ground)
        smoke.set(scale, burning ? 0.93 : kind === 'yengil' ? 0 : 0.35)
        fire.set(scale, 0)
        car.body.updateMatrixWorld(true)
        now.setFromMatrixPosition(car.body.matrixWorld)
        back.subVectors(was, now)
        if (back.lengthSq() > 9) back.set(0, 0, 0)
        drift.copy(back).multiplyScalar(-1 / dt).clampLength(0, 40)
        was.copy(now)
        for (debt += dt; debt > pace; debt -= pace) {
          if (kind === 'yengil') { if (Math.random() < 0.35) smoke.emit(spot(engine + jig(0.3), 0.3, jig(0.7)), blow(jig(0.3), 0.55 + Math.random() * 0.3, jig(0.2)), 0.5, 2, 0.16) }
          else if (!burning) { if (Math.random() < 0.8) smoke.emit(spot(engine + jig(0.4), 0.35, jig(0.7)), blow(jig(0.4), 0.8 + Math.random() * 0.5, jig(0.3)), 0.8, 2.6, 0.32) }
          else for (const [x, y, n] of [[engine, 0.35, 2], [mid + (rear ? -0.1 : 0.1), 0.5, 1]] as const) for (let i = 0; i < n; i++) {
            // Olov birdaniga emas, yarim soniyada avj oladi.
            if (Math.random() < Math.min(1, age * 2 + 0.25)) fire.emit(spot(x + jig(0.75), y, jig(1.1)), blow(jig(0.5), 1.1 + Math.random() * 1.1, jig(0.3)), 0.26 + Math.random() * 0.34, 0.4 + Math.random() * 0.4, 0.34)
            if (Math.random() < 0.42) smoke.emit(spot(x + jig(0.6), y + 0.2, jig(0.8)).add(probe.set(0, 0.75, 0)), blow(jig(0.5) + 0.25, 1.2 + Math.random() * 0.7, jig(0.3)), 0.95, 2.6, 0.5)
          }
        }
        smoke.update(dt); fire.update(dt)
        // Ezilgan tom yerga tegib tursin: fizikadagi kuzov butunligicha qolgan.
        const touching = lowest(samples[0]) + sag < 0.07
        const down = touching ? clamp(lowest(samples[1]) + sag, 0, 0.7) : kind === 'bolak' && rolling ? clamp(lowest(samples[1]) + sag, 0, 0.22) : 0
        sag += (down - sag) * Math.min(1, dt * (down < sag ? 30 : 9))
      }
      return sag
    },
    undo() {
      for (const f of undo.reverse()) f()
      for (const t of trash) t.dispose()
    },
  }
}
