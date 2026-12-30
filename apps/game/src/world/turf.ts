import type { MapId } from '@sr/content'
import * as THREE from 'three'
import type { GroundUniforms } from './ground.ts'
import { hash } from './noise.ts'
import { weathered } from './skin.ts'

/** Bir tutam o't: ildiz va uch rangi, balandligi (m), tutamlar oralig'i (m), bir tutamdagi barglar. */
interface Sward { root: number; tip: number; tall: number; every: number; blades: number }
const SWARDS: Partial<Record<MapId, Sward>> = {
  vodiy: { root: 0x3c5a25, tip: 0xa3bd5c, tall: 0.34, every: 0.62, blades: 20 },
  samarqand: { root: 0x7a6c3c, tip: 0xc3b26c, tall: 0.36, every: 0.68, blades: 18 },
  botqoq: { root: 0x1a2818, tip: 0x55703f, tall: 0.46, every: 0.8, blades: 16 },
  qum: { root: 0x8a5c3a, tip: 0xd3ad70, tall: 0.3, every: 2.1, blades: 12 },
  qor: { root: 0x5b6474, tip: 0xc4cfe2, tall: 0.24, every: 1.9, blades: 9 },
  shahar: { root: 0x18241f, tip: 0x4c6a55, tall: 0.24, every: 0.72, blades: 16 },
  neft: { root: 0x26231c, tip: 0x6a5f43, tall: 0.3, every: 1.3, blades: 12 },
}
/** Maysa orasidagi gullar: ranglari va bir bo'lakdagi soni. */
const BLOOMS: Partial<Record<MapId, { colors: number[]; count: number }>> = {
  vodiy: { colors: [0xfdf6e4, 0xfdf6e4, 0xf2c230, 0xe2574c, 0x9a7be0], count: 150 },
  samarqand: { colors: [0xd8342a, 0xe0452f, 0xd8342a, 0xf3e3c0], count: 120 },
  qum: { colors: [0xe9b8c8, 0xf0d9a0], count: 14 },
}
/** Yo'l bo'ylab bitta bo'lak va mashinadan orqa-oldinga chizish masofasi, metr. */
const LONG = 10

/** Quyosh barg orqasidan o'tib, uni ichidan yoritadi. */
export function backlit<T extends THREE.MeshStandardMaterial>(material: T, sky: GroundUniforms, power: number): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.sunColor = sky.sunColor
    shader.uniforms.sunDir = sky.sunDir
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 sunColor, sunDir;')
      // Barg yupqa: orqa tomoni ham oldi kabi yoritiladi, qorayib qolmaydi.
      .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'))
      .replace('#include <opaque_fragment>', `
  {
    float through = max(dot(normalize(-vViewPosition), normalize((viewMatrix * vec4(sunDir, 0.)).xyz)), 0.) * smoothstep(-.05, .1, sunDir.y);
    outgoingLight += diffuseColor.rgb * sunColor * ${power.toFixed(2)} * (.18 + 1.1 * through * through * through);
  }
  #include <opaque_fragment>`)
  }
  material.customProgramCacheKey = () => `backlit-${power}`
  return material
}

function tuft({ root, tip, tall, blades }: Sward): THREE.BufferGeometry {
  const [pos, nor, col]: number[][] = [[], [], []]
  const [low, high, c] = [new THREE.Color(root), new THREE.Color(tip), new THREE.Color()]
  for (let i = 0; i < blades; i++) {
    const r = (k: number) => hash(i, 400 + k)
    const [a, d] = [r(1) * 6.283, Math.sqrt(r(2)) * 0.52]
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]
    const [turn, lean, h, w] = [r(3) * 6.283, tall * (0.15 + 0.5 * r(4)), tall * (0.55 + 0.6 * r(5)), 0.011 + 0.01 * r(6)]
    const [dx, dz] = [Math.cos(turn), Math.sin(turn)]
    const at = (up: number, side: number): number[] => { const k = side * w * (1 - up * 0.45); return [x + dx * lean * up * up - dz * k, h * up, z + dz * lean * up * up + dx * k] }
    const [p, q, s, t, end] = [at(0, -1), at(0, 1), at(0.55, -1), at(0.55, 1), at(1, 0)]
    for (const v of [p, q, t, p, t, s, s, t, end]) {
      pos.push(...v)
      nor.push(dx * 0.25, 1, dz * 0.25)
      c.copy(low).lerp(high, (v[1] / h) ** 1.3 * (0.6 + 0.4 * r(7)))
      col.push(c.r, c.g, c.b)
    }
  }
  const g = new THREE.BufferGeometry()
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3))
  g.normalizeNormals()
  return g
}

/** Bitta gul: ingichka poya ustida besh gulbarg va qoramtir o'rtasi. */
function bloom(): THREE.BufferGeometry {
  const [pos, nor, col]: number[][] = [[], [], []]
  const face = (list: number[][], tone: number) => { for (const v of list) { pos.push(...v); nor.push(0, 1, 0); col.push(tone, tone, tone) } }
  for (let i = 0; i < 5; i++) {
    const at = (turn: number, far: number, up: number) => [Math.cos(turn) * far, up, Math.sin(turn) * far]
    const a = (i / 5) * 6.283
    const [l, tip, r] = [at(a - 0.5, 0.75, 0.2), at(a, 1, 0.12), at(a + 0.5, 0.75, 0.2)]
    face([[0, 0, 0], tip, l, [0, 0, 0], r, tip], 1)
    const [p, q, s] = [at(a, 0.24, 0.14), at(a + 1.2566, 0.24, 0.14), [0, 0.24, 0]]
    face([p, s, q], 0.28)
  }
  const g = new THREE.BufferGeometry()
  for (const [name, list] of [['position', pos], ['normal', nor], ['color', col]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(list, 3))
  return g
}

/** «Qiyin» grafikadagi qalin maysa: mashina atrofida bo'lak-bo'lak ekiladi, uzoqdagisi yig'ib olinadi. */
export class Turf {
  readonly group = new THREE.Group()
  private readonly strips = new Map<number, THREE.InstancedMesh | null>()
  private readonly blade: THREE.BufferGeometry | null
  private readonly head: THREE.BufferGeometry | null
  private readonly blooms
  private readonly material: THREE.MeshStandardMaterial
  private readonly sward: Sward | null

  /** free — shu nuqtada o't o'sadimi; edge — yo'l chetidan boshlanadigan masofa; both — yo'lning ikki tomoni ham to'liq ko'rinadi. */
  constructor(map: MapId, sky: GroundUniforms, private readonly height: (x: number, z: number) => number, private readonly free: (x: number, z: number) => boolean, private readonly edge: number, private readonly both: boolean, private readonly thin: number) {
    this.sward = SWARDS[map] ?? null
    this.blade = this.sward && tuft(this.sward)
    this.blooms = BLOOMS[map] ?? null
    this.head = this.blooms && bloom()
    this.material = weathered(backlit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: THREE.DoubleSide }), sky, 0.5), { sway: 0.8, snow: 0.8 })
  }

  update(x: number): void {
    if (!this.blade) return
    const now = Math.floor(x / LONG)
    const [from, to] = this.both ? [now - 1, now + 9] : [now - 4, now + 6]
    const first = !this.strips.size
    for (const [k, m] of this.strips) if (k < from - 1 || k > to + 1) { if (m) { this.group.remove(m); this.drop(m) } this.strips.delete(k) }
    // Yurishda kadr boshiga bittadan ekiladi: ekran qotmaydi.
    for (let k = from; k <= to; k++) if (!this.strips.has(k)) { this.plant(k); if (!first) return }
  }

  private plant(k: number): void {
    const { every } = this.sward!
    const step = every * this.thin
    const list: THREE.Matrix4[] = []
    const shade: number[] = []
    const [at, q, spin, up, size, n] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(0, 1, 0), new THREE.Vector3(), new THREE.Vector3()]
    const sow = (side: 1 | -1, wide: number) => {
      // Balandlik har metrda bir marta o'lchanadi, orasi to'g'ri chiziq: har tutamga alohida hisoblash kadrni qotirardi.
      const rows = Math.ceil(wide + step) + 2
      const net = new Float32Array((LONG + 2) * rows)
      for (let i = 0; i < LONG + 2; i++) for (let j = 0; j < rows; j++) net[i * rows + j] = this.height(k * LONG + i, side * (this.edge + j))
      for (let i = 0; i * step < LONG; i++) for (let j = 0; j * step < wide; j++) {
        const [a, b] = [Math.round(k * LONG / step) + i, side * 900 + j * 31]
        const deep = j * step
        // Uzoqda siyrakroq, lekin yirikroq: ekranda qalinligi bir xil ko'rinadi.
        const far = Math.min(1, deep / 22)
        if (hash(a, b + 5) < far * 0.6) continue
        const x = k * LONG + (i + hash(a, b + 1)) * step
        const z = side * (this.edge + deep + hash(a, b + 2) * step)
        if (!this.free(x, z)) continue
        const [u, w] = [x - k * LONG, Math.abs(z) - this.edge]
        const [c0, r0] = [Math.floor(u), Math.floor(w)]
        const [h, dx, dz] = [net[c0 * rows + r0], net[(c0 + 1) * rows + r0], net[c0 * rows + r0 + 1]]
        const y = h + (dx - h) * (u - c0) + (dz - h) * (w - r0)
        n.set(h - dx, 1, (h - dz) * side).normalize()
        q.setFromUnitVectors(up, n).multiply(spin.setFromAxisAngle(up, hash(a, b + 3) * 6.283))
        const s = (0.7 + hash(a, b + 4) * 0.6) * (1 + far * 0.5)
        list.push(new THREE.Matrix4().compose(at.set(x, y - 0.02, z), q, size.set(s, s * (0.75 + 0.5 * hash(a, b + 6)), s)))
        shade.push(0.78 + 0.44 * hash(Math.floor(x / 2.3), Math.floor(z / 2.3)))
      }
    }
    sow(-1, this.both ? 21 : 25)
    sow(1, this.both ? 22 : 10)
    if (!list.length) { this.strips.set(k, null); return }
    const flowers = this.sprinkle(k)
    const mesh = new THREE.InstancedMesh(this.blade!, this.material, list.length)
    const c = new THREE.Color()
    list.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setRGB(shade[i], shade[i], shade[i] * 0.94)) })
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    if (flowers) mesh.add(flowers)
    this.group.add(mesh)
    this.strips.set(k, mesh)
  }

  /** Gullar to'da-to'da ochiladi: dalada dog'-dog' rang ko'rinadi. */
  private sprinkle(k: number): THREE.InstancedMesh | null {
    if (!this.head || !this.blooms || !this.sward) return null
    const { colors, count } = this.blooms
    const mesh = new THREE.InstancedMesh(this.head, this.material, Math.round(count / this.thin))
    const [at, q, size, m, c, turn] = [new THREE.Vector3(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Matrix4(), new THREE.Color(), new THREE.Euler()]
    let n = 0
    for (let i = 0; i < mesh.count; i++) {
      const r = (j: number) => hash(k * 211 + i, 700 + j)
      const patch = Math.floor(i / 12)
      const side = hash(k * 31 + patch, 720) < 0.62 || !this.both && hash(k * 31 + patch, 720) < 0.8 ? -1 : 1
      const [px, pz] = [hash(k * 31 + patch, 721) * LONG, hash(k * 31 + patch, 722) ** 1.4 * (side < 0 ? 17 : 9)]
      const [x, z] = [k * LONG + px + (r(1) - 0.5) * 3.2, side * (this.edge + 0.3 + Math.max(0, pz + (r(2) - 0.5) * 3))]
      if (!this.free(x, z)) continue
      const s = 0.05 + 0.035 * r(3)
      m.compose(at.set(x, this.height(x, z) + this.sward.tall * (0.7 + 0.45 * r(4)), z), q.setFromEuler(turn.set((r(5) - 0.5) * 0.9, r(6) * 6.283, (r(7) - 0.5) * 0.9)), size.setScalar(s))
      mesh.setMatrixAt(n, m)
      mesh.setColorAt(n++, c.set(colors[Math.floor((hash(k * 31 + patch, 723) * 0.75 + r(8) * 0.25) * colors.length) % colors.length]))
    }
    mesh.count = n
    mesh.computeBoundingSphere()
    return mesh
  }

  private drop(m: THREE.InstancedMesh): void {
    for (const f of m.children) (f as THREE.InstancedMesh).dispose()
    m.dispose()
  }

  dispose(): void {
    for (const m of this.strips.values()) if (m) this.drop(m)
    this.head?.dispose()
    this.blade?.dispose()
    this.material.dispose()
  }
}
