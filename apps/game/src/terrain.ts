import { createRng, TRACK_AFTER, TRACK_BEFORE, type Track } from '@sr/sim'
import * as THREE from 'three'

const CHUNK = 100
const ROAD = 3.1
/** Ko'ndalang qatorlar: z va yo'l balandligidan farq ko'paytirgichi. */
const ROWS = [16, 11, 7, 4.6, 3.6, ROAD, 1.6, 0, -1.6, -ROAD, -3.7, -5.5, -9, -15, -24, -36, -52, -74]

const C = {
  asphalt: new THREE.Color(0x474d54), soil: new THREE.Color(0x96602f), shoulder: new THREE.Color(0x8a7448),
  grass: new THREE.Color(0x5f9434), grass2: new THREE.Color(0x7ba83a), meadow: new THREE.Color(0x4a7f35), cliff: new THREE.Color(0x7c6040),
}

/** Silliq 2D shovqin: faqat ko'rinish uchun, fizikaga ta'sir qilmaydi. */
function noise(x: number, z: number): number {
  return Math.sin(x * 0.031 + z * 0.043) * 0.5 + Math.sin(x * 0.073 - z * 0.057 + 1.7) * 0.3 + Math.sin(x * 0.017 + z * 0.11 + 4.1) * 0.35
}

function groundHeight(track: Track, x: number, z: number): number {
  const road = track.heightAt(x)
  if (z >= -ROAD && z <= ROAD) return road
  if (z > ROAD) {
    const d = z - ROAD
    return road - d * d * 0.045 - d * 0.22 + noise(x, z) * Math.min(1, d / 4) * 0.5
  }
  const d = -ROAD - z
  // Uzoqda yo'l shaklidan asta mustaqil tepalikka o'tadi.
  const blend = Math.min(1, d / 40)
  const smooth = (track.heightAt(x - 18) + road + track.heightAt(x + 18)) / 3
  return road * (1 - blend) + smooth * blend + noise(x, z) * Math.min(1, d / 9) * (1.2 + d * 0.11) + d * 0.05
}

function chunkGeometry(track: Track, from: number, to: number): THREE.BufferGeometry {
  const step = 1
  const nx = Math.round((to - from) / step) + 1
  const nz = ROWS.length
  const position = new Float32Array(nx * nz * 3)
  const color = new Float32Array(nx * nz * 3)
  const c = new THREE.Color()
  for (let i = 0; i < nx; i++) {
    const x = from + i * step
    const soil = track.surfaceAt(x) === 1
    for (let j = 0; j < nz; j++) {
      const z = ROWS[j]
      const k = (i * nz + j) * 3
      position[k] = x
      position[k + 1] = groundHeight(track, x, z)
      position[k + 2] = z
      const a = Math.abs(z)
      if (a <= ROAD) c.copy(soil ? C.soil : C.asphalt).offsetHSL(0, 0, soil ? noise(x * 9, z * 9) * 0.03 : 0)
      else if (a < 4) c.copy(C.shoulder)
      else if (z > 8) c.copy(C.cliff).lerp(C.meadow, 0.45)
      else c.copy(C.grass).lerp(C.grass2, 0.5 + noise(x * 1.7, z * 2.1) * 0.5).lerp(C.meadow, Math.min(1, a / 60))
      color[k] = c.r
      color[k + 1] = c.g
      color[k + 2] = c.b
    }
  }
  const index: number[] = []
  for (let i = 0; i < nx - 1; i++)
    for (let j = 0; j < nz - 1; j++) {
      const a = i * nz + j
      index.push(a, a + nz, a + 1, a + 1, a + nz, a + nz + 1)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.BufferAttribute(color, 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

function board(text: string, w: number, h: number, bg: string, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.round((512 * h) / w)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = fg
  ctx.font = `700 ${Math.round(canvas.height * 0.62)}px Bahnschrift, "Roboto Condensed", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.53)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.8 }))
}

export class Terrain {
  readonly group = new THREE.Group()
  private readonly chunks = new Map<number, THREE.Group>()
  private readonly ground = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.96 })
  private readonly leaf = [0x3f7a3a, 0x2f6b45].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.9, flatShading: true }))
  private readonly bark = new THREE.MeshStandardMaterial({ color: 0x6d4a30, roughness: 1 })
  private readonly stone = new THREE.MeshStandardMaterial({ color: 0x90908a, roughness: 1, flatShading: true })
  private readonly line = new THREE.MeshStandardMaterial({ color: 0xf1ead2, roughness: 0.9 })
  private readonly fir: THREE.BufferGeometry
  private readonly round = new THREE.IcosahedronGeometry(1.5, 1).translate(0, 3.1, 0)
  private readonly trunk = new THREE.CylinderGeometry(0.14, 0.22, 2, 6).translate(0, 1, 0)
  private readonly rock = new THREE.DodecahedronGeometry(0.5, 0)
  private readonly dash = new THREE.BoxGeometry(1.6, 0.02, 0.13)

  constructor(private readonly track: Track) {
    // Archa: uchta konus bitta geometriyada.
    const parts = [[1.55, 2.2, 2], [1.2, 1.9, 3.3], [0.8, 1.6, 4.5]].map(([r, h, y]) => new THREE.ConeGeometry(r, h, 7).translate(0, y, 0).toNonIndexed())
    const total = parts.reduce((n, p) => n + p.attributes.position.count, 0)
    const pos = new Float32Array(total * 3)
    let o = 0
    for (const p of parts) { pos.set(p.attributes.position.array, o); o += p.attributes.position.array.length }
    this.fir = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3))
    this.fir.computeVertexNormals()

    this.gate(0, 'START', '#16302b', '#fff3d6')
    this.gate(track.length, 'MARRA', '#f2541b', '#fff3d6')
    for (let d = 500; d < track.length; d += 500) {
      const sign = board(`${d} m`, 2.4, 0.9, '#fff3d6', '#16302b')
      const y = track.heightAt(d)
      sign.position.set(d, groundHeight(track, d, -4.4) + 2.1, -4.4)
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8), this.bark)
      pole.position.set(d, y + 0.9, -4.45)
      this.group.add(sign, pole)
    }
  }

  private gate(x: number, text: string, bg: string, fg: string): void {
    const y = this.track.heightAt(x)
    const post = new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.7 })
    // Ustunlar yo'lning narigi chetida: mashinani to'smaydi.
    for (const dx of [-2.35, 2.35]) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 5.4, 0.2), post)
      p.position.set(x + dx, y + 2.2, -3.8)
      p.castShadow = true
      this.group.add(p)
    }
    const sign = board(text, 4.9, 1.2, bg, fg)
    sign.position.set(x, y + 4.4, -3.68)
    // Yo'l ustidagi chiziq.
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.02, ROAD * 2), post)
    stripe.position.set(x, y + 0.012, 0)
    this.group.add(sign, stripe)
  }

  /** Mashina atrofidagi bo'laklarni yaratadi, uzoqdagilarni o'chiradi. */
  update(x: number, treeDensity: number): void {
    const now = Math.floor(x / CHUNK)
    for (let k = now - 1; k <= now + 2; k++)
      if (!this.chunks.has(k) && (k + 1) * CHUNK > -TRACK_BEFORE - 100 && k * CHUNK < this.track.length + TRACK_AFTER + 100) this.build(k, treeDensity)
    for (const [k, g] of this.chunks)
      if (k < now - 2 || k > now + 3) {
        this.group.remove(g)
        g.traverse((o) => {
          if (o instanceof THREE.InstancedMesh) o.dispose()
          else if (o instanceof THREE.Mesh) o.geometry.dispose()
        })
        this.chunks.delete(k)
      }
  }

  private build(k: number, density: number): void {
    const g = new THREE.Group()
    const { track } = this
    const from = k * CHUNK
    const land = new THREE.Mesh(chunkGeometry(track, from, from + CHUNK), this.ground)
    land.receiveShadow = true
    g.add(land)

    const rng = createRng(track.seed * 7919 + k * 104729 + 17)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const up = new THREE.Vector3(0, 1, 0)
    const scatter = (geometry: THREE.BufferGeometry, material: THREE.Material, items: THREE.Matrix4[], shadow: boolean) => {
      if (items.length === 0) return
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      items.forEach((it, i) => mesh.setMatrixAt(i, it))
      mesh.castShadow = shadow
      mesh.computeBoundingSphere()
      g.add(mesh)
    }
    const firs: THREE.Matrix4[] = []
    const rounds: THREE.Matrix4[] = []
    const trunks: THREE.Matrix4[] = []
    const rocks: THREE.Matrix4[] = []
    const place = (list: THREE.Matrix4[], x: number, z: number, scale: number, sink = 0.15) =>
      list.push(m.compose(new THREE.Vector3(x, groundHeight(track, x, z) - sink, z), q.setFromAxisAngle(up, rng() * 6.28), new THREE.Vector3(scale, scale * (0.85 + rng() * 0.4), scale)).clone())
    for (let i = 0; i < 46 * density; i++) {
      const x = from + rng() * CHUNK
      const z = -7.5 - rng() * rng() * 55
      const s = 0.7 + rng() * 0.8
      const isFir = noise(x * 1.3, z) + rng() * 0.6 > 0.1
      const list = isFir ? firs : rounds
      place(list, x, z, s)
      trunks.push(list[list.length - 1])
    }
    for (let i = 0; i < 14; i++) place(rocks, from + rng() * CHUNK, rng() < 0.5 ? 5 + rng() * 5 : -5 - rng() * 9, 0.4 + rng() * 1.1, 0.05)
    scatter(this.fir, this.leaf[1], firs, true)
    scatter(this.round, this.leaf[0], rounds, true)
    scatter(this.trunk, this.bark, trunks, false)
    scatter(this.rock, this.stone, rocks, true)

    const dashes: THREE.Matrix4[] = []
    const zAxis = new THREE.Vector3(0, 0, 1)
    for (let x = from; x < from + CHUNK; x += 4) {
      if (track.surfaceAt(x) !== 0 || track.surfaceAt(x + 1) !== 0 || x < -TRACK_BEFORE) continue
      dashes.push(m.compose(new THREE.Vector3(x, track.heightAt(x) + 0.012, 0), q.setFromAxisAngle(zAxis, Math.atan((track.heightAt(x + 0.8) - track.heightAt(x - 0.8)) / 1.6)), new THREE.Vector3(1, 1, 1)).clone())
    }
    scatter(this.dash, this.line, dashes, false)
    this.group.add(g)
    this.chunks.set(k, g)
  }
}

/** Uzoq tog'lar: kameraga ergashib, sekinroq siljiydigan uch qatlam. */
export class Mountains {
  readonly group = new THREE.Group()
  private readonly layers: { mesh: THREE.Mesh; factor: number; period: number }[] = []

  constructor(seed: number) {
    const rng = createRng(seed + 991)
    const spec = [
      { z: -230, base: -34, h: 72, color: 0x8fabbb, snow: true, factor: 0.93, n: 16 },
      { z: -170, base: -30, h: 46, color: 0x7ea08f, snow: false, factor: 0.86, n: 20 },
      { z: -115, base: -24, h: 30, color: 0x6d9a63, snow: false, factor: 0.74, n: 26 },
    ]
    for (const s of spec) {
      const period = 420
      const heights = Array.from({ length: s.n }, (_, i) => (i % 2 ? 0.45 + rng() * 0.55 : 0.2 + rng() * 0.35) * s.h)
      const pos: number[] = []
      const col: number[] = []
      const base = new THREE.Color(s.color)
      const shade = base.clone().offsetHSL(0, 0, -0.05)
      const white = new THREE.Color(0xf6fafc)
      const push = (x: number, y: number, c: THREE.Color) => { pos.push(x, y, c === white ? 1.5 : 0); col.push(c.r, c.g, c.b) }
      for (let rep = -1; rep <= 1; rep++)
        for (let i = 0; i < s.n; i++) {
          const w = period / s.n
          const x0 = rep * period + i * w
          const h0 = heights[i]
          const h1 = heights[(i + 1) % s.n]
          const c = h1 > h0 ? base : shade
          push(x0, -60, c); push(x0 + w, -60, c); push(x0, h0, c)
          push(x0, h0, c); push(x0 + w, -60, c); push(x0 + w, h1, c)
          if (s.snow) {
            const top = Math.max(h0, h1)
            if (top > s.h * 0.62) {
              const peak = h1 > h0 ? x0 + w : x0
              const other = h1 > h0 ? x0 : x0 + w
              const low = Math.min(h0, h1)
              const t = 0.42
              const px = peak + (other - peak) * t
              const py = top + (low - top) * t
              const a: [number, number][] = [[peak, top + 0.05], [px, py + 0.05], [peak, top - (top - low) * 0.75 - 2]]
              if (h1 > h0) a.reverse()
              for (const [x, y] of a) push(x, y, white)
            }
          }
        }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide }))
      mesh.position.set(0, s.base, s.z)
      mesh.renderOrder = -1
      mesh.frustumCulled = false
      this.group.add(mesh)
      this.layers.push({ mesh, factor: s.factor, period })
    }
  }

  update(cameraX: number, cameraY: number): void {
    this.group.position.set(cameraX, cameraY * 0.9, 0)
    for (const l of this.layers) {
      const shift = cameraX * (1 - l.factor)
      l.mesh.position.x = -(((shift % l.period) + l.period) % l.period)
    }
  }
}
