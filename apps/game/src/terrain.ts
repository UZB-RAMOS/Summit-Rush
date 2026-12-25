import { t } from './lang/index.ts'
import { SURFACES } from '@sr/content'
import { TRACK_AFTER, TRACK_BEFORE, type Track } from '@sr/sim'
import * as THREE from 'three'
import type { StripLights } from './car/strips.ts'
import { Backdrop } from './world/backdrop.ts'
import { createBridge } from './world/bridge.ts'
import { EDGE, groundMaterial, ROAD, type GroundUniforms } from './world/ground.ts'
import { Spans } from './world/span.ts'
import { hash } from './world/noise.ts'
import { foliageMaterial } from './world/foliage.ts'
import { PROPS, type PropShape } from './world/props.ts'
import { PATTERN, type Prop, type SurfaceLook, type Theme } from './world/theme.ts'

const CHUNK = 100
/** Ko'ndalang qatorlar (z). */
const ROWS = [17, 12, 8, 5.2, 3.9, EDGE + 0.1, ROAD, 1.6, 0, -1.6, -ROAD, -EDGE - 0.1, -4.2, -6, -10, -17, -28, -46]
/** Studiya ustunlari oralig'i: harakat tezligi shulardan seziladi. */
const POST = 26

const C = { floor: new THREE.Color(0x0b0b0c), cut: new THREE.Color(0x070707) }
const STUDIO: SurfaceLook = { color: 0x15171a, gloss: 1, pattern: 'plain', edge: [1.9, 1.86, 1.78], dust: 0x5b6066 }

/** Ko'prikka olib chiqadigan taxta tramplin: har xaritada bor. */
const PLANKS: SurfaceLook = { color: 0x7d5730, gloss: 0.05, pattern: 'boards', edge: [0.9, 0.62, 0.08], dust: 0x8a765c }

const TUBE = new THREE.Color(1.6, 1.57, 1.5)
const SOFT = new THREE.Color(0.62, 0.61, 0.58)

/** Tekis bo'lmagan dala: faqat ko'rinish, yo'lga tegmaydi. */
function swell(x: number, z: number): number {
  const at = (cell: number, seed: number) => {
    const [px, pz] = [x / cell, z / cell]
    const [i, j] = [Math.floor(px), Math.floor(pz)]
    const s = (t: number) => t * t * (3 - 2 * t)
    const [fx, fz] = [s(px - i), s(pz - j)]
    const h = (a: number, b: number) => hash(a + b * 4093, seed)
    const top = h(i, j) + (h(i + 1, j) - h(i, j)) * fx
    return top + (h(i, j + 1) + (h(i + 1, j + 1) - h(i, j + 1)) * fx - top) * fz - 0.5
  }
  return at(23, 5) * 3 + at(7, 6) * 0.7
}

function groundHeight(track: Track, x: number, z: number, wild: boolean): number {
  const road = track.heightAt(x)
  const a = Math.abs(z)
  if (a <= ROAD) return road
  const d = a - ROAD
  const bump = wild ? swell(x, z) * Math.min(1, Math.max(0, d - 1.4) / 11) : 0
  if (z > 0) return road - 0.05 - d * 0.16 - d * d * 0.035 + bump * 0.5
  // Orqada pol yo'l shaklidan asta tekis studiya poliga o'tadi.
  const smooth = (track.heightAt(x - 24) + track.heightAt(x - 10) + road + track.heightAt(x + 10) + track.heightAt(x + 24)) / 5
  const blend = Math.min(1, d / 24)
  return road * (1 - blend) + smooth * blend - Math.min(d, 3) * 0.08 + bump
}

/** Markazdan so'nib boruvchi dog': soya va chiroq shu'lasi uchun. */
function spotTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  for (let i = 0; i <= 8; i++) g.addColorStop(i / 8, `rgba(255,255,255,${(1 - i / 8) ** 1.8})`)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  return new THREE.CanvasTexture(c)
}

interface PropKit { shape: PropShape; solid: THREE.Material; glow: THREE.Material }

/** Yorug' harfli qora taxta. */
function board(text: string, w: number, h: number, fg: string): THREE.Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = Math.round((512 * h) / w)
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#0a0b0d'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = fg
  ctx.font = `600 ${Math.round(canvas.height * 0.6)}px Bahnschrift, "Roboto Condensed", sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height * 0.54)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, fog: false }))
}

export class Terrain {
  readonly group = new THREE.Group()
  readonly uniforms: GroundUniforms = {
    carReflection: { value: null }, resolution: { value: new THREE.Vector2(1, 1) }, mirrorOn: { value: 0 }, car: { value: new THREE.Vector3() }, heading: { value: new THREE.Vector2(1, 0) }, glow: { value: 1 }, time: { value: 0 },
  }
  /** SURFACES tartibida. */
  readonly looks: SurfaceLook[]
  private readonly backdrop: Backdrop | null = null
  readonly spans: Spans | null = null
  private readonly props = new Map<Prop, PropKit>()
  private leaves: THREE.MeshStandardMaterial | null = null
  private readonly spot = spotTexture()
  private readonly disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  private readonly shade = new THREE.MeshBasicMaterial({ map: this.spot, color: 0x000000, transparent: true, opacity: 0.68, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  private readonly pool = new THREE.MeshBasicMaterial({ map: this.spot, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  private readonly halo = new THREE.PointsMaterial({ map: this.spot, size: 2.6, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true })
  private readonly start = new THREE.Group()
  private readonly chunks = new Map<number, THREE.Group>()
  private readonly ground: THREE.MeshStandardMaterial
  private readonly led: THREE.MeshBasicMaterial
  private readonly tube = new THREE.MeshBasicMaterial({ color: TUBE, fog: false })
  private readonly metal = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.5, metalness: 0.6 })
  private readonly soft = new THREE.MeshBasicMaterial({ color: SOFT, fog: false })
  private readonly panel = new THREE.BoxGeometry(1, 1, 0.2)
  private readonly far = new THREE.MeshBasicMaterial({ color: 0x3b4046, fog: false })
  private readonly post = new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0)
  private readonly lamp = new THREE.BoxGeometry(0.05, 1, 0.03).translate(0, 0.5, 0)

  /** theme berilmasa — garajdagi studiya. */
  constructor(private readonly track: Track, lights: StripLights, private readonly theme: Theme | null, sharp = true) {
    this.ground = groundMaterial(lights, this.uniforms, theme)
    this.led = new THREE.MeshBasicMaterial({ vertexColors: true, fog: !!theme })
    const bank: SurfaceLook | null = theme && { color: theme.bank, gloss: 0, pattern: 'plain', edge: [0, 0, 0], dust: theme.bank }
    this.looks = SURFACES.map((k) => theme?.ground[k.key] ?? (k.key === 'bank' ? bank : theme && k.key === 'boards' ? PLANKS : null) ?? STUDIO)
    if (theme) {
      this.backdrop = new Backdrop(theme, track.seed, track.map, sharp)
      this.group.add(this.backdrop.mesh)
      this.uniforms.glow.value = theme.spill
      const height = (x: number, z: number) => groundHeight(track, x, z, true)
      for (const d of track.decks) this.group.add(createBridge(d, height))
      this.spans = new Spans(track, height, theme.stream)
      this.group.add(this.spans.group)
    }

    this.gate(0, t('START'), '#f4f1ea', this.start)
    this.group.add(this.start)
    this.gate(track.length, t('MARRA'), '#ff3b30')
    for (let d = 500; d < track.length; d += 500) {
      const sign = board(`${d} m`, 2, 0.62, '#f4f1ea')
      sign.position.set(d, track.heightAt(d) + 1.7, -4.4)
      const pole = new THREE.Mesh(this.post, this.metal)
      pole.scale.set(0.7, 1.6, 0.7)
      pole.position.set(d, track.heightAt(d) - 0.2, -4.46)
      this.group.add(sign, pole)
    }
  }

  dim(k: number): void {
    if (this.theme || this.uniforms.glow.value === k) return
    this.uniforms.glow.value = k
    this.led.color.setScalar(k * k)
    this.tube.color.copy(TUBE).multiplyScalar(k * k)
    this.soft.color.copy(SOFT).multiplyScalar(k)
    this.start.visible = k > 0.5
  }

  /** Yorug' chiziqdan iborat darvoza. */
  private gate(x: number, text: string, color: string, into: THREE.Group = this.group): void {
    const y = this.track.heightAt(x)
    const solid = this.theme?.gate ?? null
    const light = solid === null ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), fog: false }) : new THREE.MeshStandardMaterial({ color: solid, roughness: 0.6 })
    const thick = solid === null ? 0.05 : 0.16
    const bar = (w: number, h: number, dx: number, dy: number) => {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, thick), light)
      b.position.set(x + dx, y + dy, -3.75)
      into.add(b)
    }
    bar(thick, 4.5, -2.5, 2.25)
    bar(thick, 4.5, 2.5, 2.25)
    bar(5 + thick, thick, 0, 4.5)
    const sign = board(text, 2.6, 0.72, color)
    sign.position.set(x, y + 3.95, -3.74 + (solid === null ? 0 : 0.1))
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, ROAD * 2), new THREE.MeshBasicMaterial({ color: 0xb9b7b1 }))
    stripe.position.set(x, y + 0.008, 0)
    into.add(sign, stripe)
  }

  /** Mashina atrofidagi bo'laklarni yaratadi, uzoqdagilarni o'chiradi. */
  update(x: number, time: number): void {
    this.uniforms.time.value = time
    if (this.backdrop) {
      // Ufq balandligi: atrofdagi 300 metrning o'rtachasi, shunda tog'lar tebranmaydi.
      let level = 0
      for (let i = -5; i <= 5; i++) level += this.track.heightAt(x + i * 30)
      this.backdrop.update(level / 11, time)
    }
    const now = Math.floor(x / CHUNK)
    for (let k = now - 1; k <= now + 2; k++)
      if (!this.chunks.has(k) && (k + 1) * CHUNK > -TRACK_BEFORE - 100 && k * CHUNK < this.track.length + TRACK_AFTER + 100) this.build(k)
    for (const [k, g] of this.chunks)
      if (k < now - 2 || k > now + 3) this.drop(k, g)
  }

  private drop(k: number, g: THREE.Group): void {
    this.group.remove(g)
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose()
      else if (o instanceof THREE.Mesh || o instanceof THREE.Points) o.geometry.dispose()
    })
    this.chunks.delete(k)
  }

  dispose(): void {
    for (const [k, g] of this.chunks) this.drop(k, g)
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return
      o.geometry.dispose()
      const m = o.material as THREE.MeshBasicMaterial
      m.map?.dispose()
      m.dispose()
    })
    this.leaves?.map?.dispose()
    this.backdrop?.dispose()
    for (const { shape, solid, glow } of this.props.values()) { shape.solid.dispose(); shape.glow?.dispose(); solid.dispose(); glow.dispose() }
    for (const m of [this.ground, this.led, this.tube, this.metal, this.soft, this.far, this.shade, this.pool, this.halo, this.spot, this.disc, this.panel, this.post, this.lamp]) m.dispose()
  }

  private build(k: number): void {
    const g = new THREE.Group()
    const from = k * CHUNK
    const land = new THREE.Mesh(this.landGeometry(from), this.ground)
    land.receiveShadow = true
    g.add(land, new THREE.Mesh(this.edgeGeometry(from), this.led))
    this.group.add(g)
    this.chunks.set(k, g)
    if (this.theme) this.scatter(g, from, this.theme)
    else this.studio(g, from)
  }

  private kit(prop: Prop): PropKit {
    let kit = this.props.get(prop)
    if (!kit) {
      const smooth = /ock$/.test(prop) || prop === 'saltHeap' || prop === 'tank' || prop === 'pipe'
      const shape = PROPS[prop]()
      if (shape.leafy) this.leaves ??= foliageMaterial()
      kit = {
        shape,
        solid: shape.leafy ? this.leaves! : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: !smooth, side: prop === 'tuft' || prop === 'flower' || prop === 'reed' || prop === 'flag' ? THREE.DoubleSide : THREE.FrontSide }),
        glow: new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(2.4, 2.4, 2.4) }),
      }
      this.props.set(prop, kit)
    }
    return kit
  }

  /** Yo'l bo'yidagi bezaklar: joyi x ga bog'liq, shuning uchun qaytib kelganda ham o'sha joyda turadi. */
  private scatter(g: THREE.Group, from: number, theme: Theme): void {
    const up = new THREE.Vector3(0, 1, 0)
    const [q, turn, at, size, normal] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const shades: THREE.Matrix4[] = []
    const pools: THREE.Matrix4[] = []
    const halos: number[] = []
    const height = (x: number, z: number) => groundHeight(this.track, x, z, true)
    theme.scatter.forEach(([prop, every, [z0, z1], [s0, s1]], n) => {
      const kit = this.kit(prop)
      const list: THREE.Matrix4[] = []
      const fixed = z0 === z1
      for (let i = Math.ceil(from / every); i * every < from + CHUNK; i++) {
        const r = (k: number) => hash(i, n * 16 + k)
        const x = i * every + (fixed ? 0 : (r(1) - 0.5) * every * 0.9)
        const z = z0 + (z1 - z0) * r(2)
        const scale = s0 + (s1 - s0) * r(3)
        // Jar ichida va ko'prik oldida hech narsa o'smaydi: soy va belgi ochiq turadi.
        if (this.track.spans.some((d) => x > d.x0 - (fixed ? 0.5 : 9) && x < d.x1 + (fixed ? 0.5 : 2) && (fixed || z > -24 || (x > d.low[0] - 6 && x < d.low[1] + 6)))) continue
        const y = height(x, z)
        const slope = (height(x + 0.6, z) - height(x - 0.6, z)) / 1.2
        if (kit.shape.along) q.setFromAxisAngle(at.set(0, 0, 1), Math.atan(slope))
        else q.setFromAxisAngle(up, fixed ? 0 : r(4) * 6.283)
        list.push(new THREE.Matrix4().compose(at.set(x, y - 0.04, z), q, size.setScalar(scale)))
        if (kit.shape.shade) {
          normal.set(-slope, 1, -(height(x, z + 0.6) - height(x, z - 0.6)) / 1.2).normalize()
          // Soya quyoshga teskari tomonga suriladi.
          const { shade } = kit.shape
          const [rx, rz] = typeof shade === 'number' ? [shade, shade] : shade
          const [sx, , sz] = theme.key.from
          const away = (0.3 * Math.min(rx, rz) * scale) / Math.hypot(sx, sz)
          shades.push(new THREE.Matrix4().compose(at.set(x - sx * away, y + 0.05, z - sz * away), turn.setFromUnitVectors(up, normal), size.set(rx * scale, 1, rz * scale)))
        }
        if (kit.shape.glow) {
          // Chiroqning o'zi va ostidagi yorug' dog'.
          const box = kit.shape.glow.boundingBox ?? (kit.shape.glow.computeBoundingBox(), kit.shape.glow.boundingBox!)
          const c = box.getCenter(new THREE.Vector3())
          halos.push(x + c.x * scale, y + c.y * scale, z + c.z * scale)
          if (c.y < 6.5) {
            const [px, pz] = [x + c.x, z + c.z + 0.6]
            pools.push(new THREE.Matrix4().compose(at.set(px, height(px, pz) + 0.06, pz), turn.setFromAxisAngle(size.set(0, 0, 1), Math.atan(slope)), size.setScalar(c.y > 4 ? 5.4 : 2.8)))
          }
        }
      }
      for (const [geometry, material] of [[kit.shape.solid, kit.solid], [kit.shape.glow, kit.glow]] as const) this.instances(g, geometry, material, list)
    })
    this.instances(g, this.disc, this.shade, shades, 2)
    if (!halos.length) return
    const lamp = new THREE.Color(1, 0.62, 0.28)
    this.pool.color.copy(lamp).multiplyScalar(0.3)
    this.instances(g, this.disc, this.pool, pools, 2)
    const points = new THREE.BufferGeometry()
    points.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3))
    points.setAttribute('color', new THREE.Float32BufferAttribute(halos.map((_, i) => [lamp.r, lamp.g, lamp.b][i % 3]), 3))
    const glow = new THREE.Points(points, this.halo)
    glow.renderOrder = 3
    g.add(glow)
  }

  private instances(g: THREE.Group, geometry: THREE.BufferGeometry | undefined, material: THREE.Material, list: THREE.Matrix4[], order = 0): void {
    if (!geometry || !list.length) return
    const mesh = new THREE.InstancedMesh(geometry, material, list.length)
    list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    mesh.renderOrder = order
    g.add(mesh)
  }

  private studio(g: THREE.Group, from: number): void {
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const place = (geometry: THREE.BufferGeometry, material: THREE.Material, items: [number, number, number, number, number, number][]) => {
      if (!items.length) return
      const mesh = new THREE.InstancedMesh(geometry, material, items.length)
      items.forEach(([x, y, z, sx, sy, sz], i) => mesh.setMatrixAt(i, m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(sx, sy, sz))))
      mesh.computeBoundingSphere()
      g.add(mesh)
    }
    const posts: [number, number, number, number, number, number][] = []
    const lamps: typeof posts = []
    const distant: typeof posts = []
    for (let x = Math.ceil((from - POST / 2) / POST) * POST + POST / 2; x < from + CHUNK; x += POST) {
      const y = groundHeight(this.track, x, -8, false)
      posts.push([x, y - 0.5, -8, 1, 7.5, 1])
      lamps.push([x, y + 3.6, -7.92, 1, 3.2, 1])
    }
    // Uzoqdagi xira chiroqlar qatori: chuqurlik va harakat sezilsin.
    for (let x = Math.ceil(from / 17) * 17; x < from + CHUNK; x += 17) distant.push([x, groundHeight(this.track, x, -30, false) + 2.5, -30, 2.2, 6.5, 1])
    // Shift ostidagi uzun panellar: kuzovda aks etadigan chiziqlarning o'zi.
    const strips: typeof posts = []
    for (let x = Math.ceil(from / 22) * 22; x < from + CHUNK; x += 22) strips.push([x, groundHeight(this.track, x, -17, false) + 7.4, -17, 14, 0.16, 1])
    place(this.panel, this.soft, strips)
    place(this.post, this.metal, posts)
    place(this.lamp, this.tube, lamps)
    place(this.lamp, this.far, distant)
  }

  private landGeometry(from: number): THREE.BufferGeometry {
    const { theme } = this
    const rows = theme ? [...ROWS.slice(0, 5), ...ROWS.slice(5, -3), -22, -30, -42, -58, -80] : ROWS
    const nx = CHUNK + 1
    const nz = rows.length
    const pos = new Float32Array(nx * nz * 3)
    const col = new Float32Array(nx * nz * 3)
    const look = new Float32Array(nx * nz * 4)
    const pattern = new Float32Array(nx * nz)
    const c = new THREE.Color()
    const near = theme ? new THREE.Color(theme.verge[0]) : C.floor
    const far = theme ? new THREE.Color(theme.verge[1]) : C.floor
    for (let i = 0; i < nx; i++) {
      const x = from + i
      const s = this.looks[this.track.surfaceAt(x)]
      for (let j = 0; j < nz; j++) {
        const z = rows[j]
        const v = i * nz + j
        pos.set([x, groundHeight(this.track, x, z, !!theme), z], v * 3)
        if (Math.abs(z) <= ROAD) c.set(s.color)
        else if (z > 0) c.copy(theme ? near : C.cut)
        else c.copy(near).lerp(far, Math.min(1, -z / 40))
        col.set([c.r, c.g, c.b], v * 3)
        look.set([s.gloss, ...s.edge], v * 4)
        pattern[v] = PATTERN[s.pattern]
      }
    }
    const index: number[] = []
    for (let i = 0; i < nx - 1; i++)
      for (let j = 0; j < nz - 1; j++) {
        const a = i * nz + j
        index.push(a, a + nz, a + 1, a + 1, a + nz, a + nz + 1)
      }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.setAttribute('floorLook', new THREE.BufferAttribute(look, 4))
    g.setAttribute('pattern', new THREE.BufferAttribute(pattern, 1))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  }

  /** Yo'l chetidagi uzluksiz chiziq: rangi yer turini, egilishi yo'l shaklini bildiradi. Tunda nur sochadi. */
  private edgeGeometry(from: number): THREE.BufferGeometry {
    const pos: number[] = []
    const col: number[] = []
    const index: number[] = []
    for (const side of [1, -1]) {
      const base = pos.length / 3
      for (let i = 0; i <= CHUNK; i++) {
        const x = from + i
        const y = this.track.heightAt(x)
        const c = this.looks[this.track.surfaceAt(x)].edge
        const k = side > 0 && !this.theme?.day ? 0.5 : 1
        // Kameraga qaragan yuz: tepa va old qirra.
        for (const [dy, dz] of [[-0.045, 0.05], [0.03, 0.05], [0.03, -0.05]]) {
          pos.push(x, y + dy, side * EDGE + dz)
          col.push(c[0] * k, c[1] * k, c[2] * k)
        }
        // Jar ustida chet chizig'i uziladi: yo'lni ko'prikning o'zi davom ettiradi.
        const gap = this.theme && this.track.spans.some((d) => x > d.x0 && x <= d.x1 + 0.99)
        if (i && !gap) for (const s of [0, 1]) {
          const a = base + (i - 1) * 3 + s
          index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4)
        }
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
    g.setIndex(index)
    return g
  }
}
