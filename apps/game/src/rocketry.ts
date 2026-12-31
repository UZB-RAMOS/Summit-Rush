import { GLOW } from './world/glow.ts'
import { WEB_S, type RocketSpot } from '@sr/sim'
import * as THREE from 'three'
import type { Footprint } from './car/contact.ts'
import { merge } from './carModel.ts'

const AHEAD = { side: 60, along: 150 }
const BEHIND = 30
const POOL = 8
const TAU = Math.PI * 2

/** To'r naqshi: markazdan tarqalgan iplar va ular orasidagi osilgan halqalar. */
function webTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.lineCap = 'round'
  const web = (cx: number, cy: number, r: number, arms: number, turn: number) => {
    const at = (i: number, d: number): [number, number] => [cx + Math.cos((i / arms) * TAU + turn) * d, cy + Math.sin((i / arms) * TAU + turn) * d]
    g.lineWidth = 3
    for (let i = 0; i < arms; i++) { g.beginPath(); g.moveTo(cx, cy); g.lineTo(...at(i, r)); g.stroke() }
    g.lineWidth = 2
    for (let d = r * 0.12; d < r; d += r * 0.1) for (let i = 0; i < arms; i++) {
      g.beginPath()
      g.moveTo(...at(i, d))
      g.quadraticCurveTo(...at(i + 0.5, d * 0.8), ...at(i + 1, d))
      g.stroke()
    }
  }
  g.strokeStyle = '#fff'
  // Chetlari qo'shni nusxa bilan ulanib ketadi.
  for (const [x, y, r, arms, turn] of [[150, 140, 230, 13, 0.1], [390, 370, 240, 12, 0.6]] as const)
    for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) web(x + dx, y + dy, r, arms, turn)
  const map = new THREE.CanvasTexture(c)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.anisotropy = 4
  return map
}

/** Kuzovning past va baland nuqtasi, o'z koordinatasida. */
function tall(body: THREE.Object3D): [number, number] {
  const box = new THREE.Box3()
  body.updateMatrixWorld(true)
  const back = body.matrixWorld.clone().invert()
  body.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || !o.visible) return
    o.geometry.boundingBox ?? o.geometry.computeBoundingBox()
    box.union(o.geometry.boundingBox!.clone().applyMatrix4(o.matrixWorld.clone().premultiply(back)))
  })
  return box.isEmpty() ? [-0.4, 1.2] : [Math.max(-0.7, box.min.y), Math.min(2.3, box.max.y)]
}

/** Mashinani o'rab turgan to'r va uni yerga tortib turgan iplar. Kuzovga ilinadi: u bilan birga yuradi. */
class Web {
  readonly group = new THREE.Group()
  private readonly cocoon: THREE.Mesh
  private readonly skin: THREE.MeshBasicMaterial
  private readonly thread: THREE.MeshBasicMaterial
  constructor({ foot, body }: Mark, map: THREE.Texture) {
    const [low, high] = tall(body)
    const half = (foot.nose - foot.tail) / 2
    const mid = (foot.nose + foot.tail) / 2
    // Yumshoq qutisimon qobiq: mashina ichida yaqqol ko'rinib turadi.
    const shell = new THREE.SphereGeometry(1, 40, 24)
    const p = shell.getAttribute('position')
    const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.62
    for (let i = 0; i < p.count; i++) p.setXYZ(i, mid + soft(p.getX(i)) * (half + 0.12), (low + high) / 2 + soft(p.getY(i)) * ((high - low) / 2 + 0.1), soft(p.getZ(i)) * (foot.wide + 0.14))
    this.skin = new THREE.MeshBasicMaterial({ map, color: 0xf4f8ff, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true })
    this.cocoon = new THREE.Mesh(shell, this.skin)
    this.thread = new THREE.MeshBasicMaterial({ color: 0xeef4ff, transparent: true, opacity: 0.85, depthWrite: false })
    const strands: THREE.BufferGeometry[] = []
    const up = new THREE.Vector3(0, 1, 0)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + 0.2
      const from = new THREE.Vector3(mid + Math.cos(a) * half * 0.95, low + (high - low) * (0.62 + 0.2 * Math.sin(i * 2.4)), Math.sin(a) * foot.wide)
      const to = new THREE.Vector3(mid + Math.cos(a) * (half + 1.5), low - 0.18, Math.sin(a) * (foot.wide + 1.4))
      const d = to.clone().sub(from)
      strands.push(new THREE.CylinderGeometry(0.012, 0.016, d.length(), 4).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray()))
    }
    this.group.add(this.cocoon, new THREE.Mesh(merge(strands), this.thread))
    this.group.traverse((o) => { o.renderOrder = 6 })
  }

  /** `age` — to'rga ilinganidan beri, soniya. Tez tortiladi, oxirida yorilib ochiladi. */
  update(age: number): void {
    const on = Math.min(1, age / 0.22)
    const off = Math.max(0, (age - WEB_S + 0.35) / 0.35)
    this.group.visible = age >= 0 && off < 1
    const k = (1.5 - 0.5 * on * (2 - on)) * (1 + off * 0.35) + Math.sin(age * 22) * 0.012 * (1 - on * 0.4)
    this.cocoon.scale.setScalar(k)
    this.skin.opacity = on * (1 - off) * 0.92
    this.thread.opacity = on * (1 - off) * 0.85
  }

  dispose(): void {
    this.group.removeFromParent()
    this.group.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.skin.dispose()
    this.thread.dispose()
  }
}

/** Uchayotgan yoki tushgan raketa. `age` — otilganidan beri, `hit` — tegishigacha, soniya; to'rga o'ralgach age > hit. */
export interface Shot { key: number; from: number; to: number; age: number; hit: number }
/** Poygadagi mashina: to'r ilinadigan kuzovi va kattaligi. */
export interface Mark { body: THREE.Object3D; foot: Footprint }

/** To'r raketalari: yo'lda turgani, uchayotgani va o'ralgan mashinalar. Faqat onlayn poygada. */
export class Rocketry {
  readonly group = new THREE.Group()
  private readonly stock: THREE.Group[] = []
  private readonly flying = new Map<number, THREE.Group>()
  private readonly webs = new Map<number, Web>()
  private readonly map = webTexture()
  private readonly parts: [THREE.BufferGeometry, THREE.Material][]
  private readonly halo: THREE.Mesh
  private readonly blaze: THREE.MeshBasicMaterial
  private readonly a = new THREE.Vector3()
  private readonly b = new THREE.Vector3()
  private readonly to = new THREE.Vector3()
  private readonly up = new THREE.Vector3(0, 1, 0)
  private clock = 0

  constructor() {
    const std = (color: number, glow = 0.35, metalness = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness, emissive: color, emissiveIntensity: glow })
    const lathe = (list: [number, number][]) => new THREE.LatheGeometry(list.map(([x, y]) => new THREE.Vector2(x, y)), 20)
    const fins = merge([0, 1, 2, 3].map((i) => new THREE.BoxGeometry(0.26, 0.24, 0.03).translate(0.2, -0.36, 0).rotateY((i / 4) * TAU + 0.4)))
    this.parts = [
      [lathe([[0.1, -0.48], [0.15, -0.42], [0.16, 0.1], [0.13, 0.28]]), std(0xf2f4f6, 0.28)],
      [lathe([[0.132, 0.28], [0.09, 0.44], [0.03, 0.55], [0, 0.57]]), std(0xff5a1f, 0.7)],
      [lathe([[0.165, 0.04], [0.165, 0.12]]), std(0x7a4dff, 1.1)],
      [fins, std(0x7a4dff, 0.6)],
    ]
    this.halo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.03, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xa98bff).multiplyScalar(1.7), transparent: true, opacity: 0.9, depthWrite: false }))
    this.blaze = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(2), transparent: true, opacity: 0.85, ...GLOW, depthWrite: false })
    for (let i = 0; i < POOL; i++) {
      const g = this.rocket()
      g.add(this.halo.clone())
      g.scale.setScalar(1.35)
      g.visible = false
      this.stock.push(g)
    }
    this.group.add(...this.stock)
  }

  private rocket(): THREE.Group {
    const g = new THREE.Group()
    for (const [geometry, m] of this.parts) g.add(new THREE.Mesh(geometry, m))
    return g
  }

  /** Yo'lda turgan raketalar: olinganlari ko'rinmaydi. */
  spots(list: RocketSpot[], took: Set<number>, x: number, dt: number, along: boolean): void {
    this.clock += dt
    let n = 0
    for (let i = 0; i < list.length && n < POOL; i++) {
      const r = list[i]
      if (r.x < x - BEHIND || r.x > x + (along ? AHEAD.along : AHEAD.side) || took.has(i)) continue
      const g = this.stock[n++]
      g.visible = true
      g.position.set(r.x, r.y + 0.95 + Math.sin(this.clock * 2.4 + r.x) * 0.07, r.z)
      g.rotation.set(0.18, this.clock * 1.9 + r.x, 0.22)
    }
    for (; n < POOL; n++) this.stock[n].visible = false
  }

  update(shots: Shot[], marks: Map<number, Mark>, dt: number): void {
    const live = new Set<number>()
    const held = new Set<number>()
    for (const s of shots) {
      const target = marks.get(s.to)
      if (!target) continue
      if (s.age < s.hit) {
        live.add(s.key)
        this.fly(s, marks.get(s.from) ?? target, target, dt)
      } else if (s.age - s.hit < WEB_S) {
        held.add(s.to)
        let web = this.webs.get(s.to)
        if (!web) this.webs.set(s.to, (web = new Web(target, this.map)))
        // Mashina modeli almashgan bo'lsa, to'r yangisiga o'tadi.
        if (web.group.parent !== target.body) target.body.add(web.group)
        web.update(s.age - s.hit)
      }
    }
    for (const [key, g] of this.flying) if (!live.has(key)) { g.removeFromParent(); this.flying.delete(key) }
    for (const [id, web] of this.webs) if (!held.has(id)) { web.dispose(); this.webs.delete(id) }
  }

  /** Yoy bo'ylab otgan mashinadan nishonga: nishon yursa ham aynan unga tushadi. */
  private fly(s: Shot, from: Mark, target: Mark, dt: number): void {
    let g = this.flying.get(s.key)
    if (!g) {
      g = this.rocket()
      const cone = new THREE.Mesh(this.cone, this.blaze)
      g.add(cone)
      g.scale.setScalar(1.7)
      this.group.add(g)
      this.flying.set(s.key, g)
      g.position.setFromMatrixPosition(from.body.matrixWorld)
    }
    const k = Math.min(1, s.age / s.hit)
    this.a.setFromMatrixPosition(from.body.matrixWorld)
    this.b.setFromMatrixPosition(target.body.matrixWorld)
    const far = this.a.distanceTo(this.b)
    this.to.lerpVectors(this.a, this.b, k * k * (3 - 2 * k))
    this.to.y += 0.9 + Math.sin(k * Math.PI) * Math.min(9, 2.5 + far * 0.12) - k * 0.6
    const way = this.a.copy(this.to).sub(g.position)
    if (dt > 0 && way.lengthSq() > 1e-4) g.quaternion.setFromUnitVectors(this.up, way.normalize())
    g.position.copy(this.to)
    const flame = g.children[g.children.length - 1]
    flame.scale.set(1, 0.8 + 0.4 * Math.sin(s.age * 90), 1)
  }
  private readonly cone = new THREE.ConeGeometry(0.13, 1.1, 14, 1, true).rotateX(Math.PI).translate(0, -1.02, 0)

  dispose(): void {
    for (const web of this.webs.values()) web.dispose()
    for (const [g, m] of this.parts) { g.dispose(); m.dispose() }
    this.halo.geometry.dispose()
    ;(this.halo.material as THREE.Material).dispose()
    this.cone.dispose()
    this.blaze.dispose()
    this.map.dispose()
    this.group.removeFromParent()
  }
}
