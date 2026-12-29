import { t } from '../lang/index.ts'
import { deckLine, DT, type BridgeState, type Span, type Track } from '@sr/sim'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { beam } from './bridge.ts'
import { ROAD } from './ground.ts'
import { hash } from './noise.ts'
import { weathered } from './skin.ts'
import type { Stream } from './theme.ts'

const HALF = ROAD + 0.06
const PITCH = 0.42
/** Bir vaqtda ekranda ko'pi bilan uchta ko'prik bo'ladi. */
const PLANKS = 460
const RAILS = 420
const NEAR = 110
/** To'sin va arqon bo'laklari uzunligi. */
const PIECE = 2.4

type Height = (x: number, z: number) => number

/** Oqim: cho'zilgan yaltiroq to'lqinlar, qirg'oqqa yaqin sayozlashib yo'qoladi. */
function ripples(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#b9c4c8'
  x.fillRect(0, 0, 128, 256)
  for (let i = 0; i < 150; i++) {
    const [a, b, d, e] = [0, 1, 2, 3].map((k) => hash(i, 40 + k))
    x.strokeStyle = d > 0.55 ? `rgba(255,255,255,${0.12 + e * 0.4})` : `rgba(70,90,100,${0.1 + e * 0.2})`
    x.lineWidth = 0.8 + e * 1.6
    for (const up of [0, -256]) {
      x.beginPath()
      x.moveTo(a * 128, b * 256 + up)
      x.bezierCurveTo(a * 128 + 8 * (d - 0.5), b * 256 + 12 + up, a * 128 + 10 * (e - 0.5), b * 256 + 24 + up, a * 128 + 6 * (d - 0.5), b * 256 + 30 + 20 * d + up)
      x.stroke()
    }
  }
  const image = x.getImageData(0, 0, 128, 256)
  for (let i = 0; i < 128 * 256; i++) {
    // Qirg'oq chizig'i mayin to'lqinli: tasodifiy qatorlar kunduzi taroq tishidek ko'rinardi.
    const row = ((i >> 7) / 256) * 6.2832
    const edge = Math.min(i % 128, 127 - (i % 128)) / 13 - 0.12 + 0.1 * Math.sin(row * 3) + 0.07 * Math.sin(row * 7 + 1)
    image.data[i * 4 + 3] = 255 * Math.min(1, Math.max(0, edge))
  }
  x.putImageData(image, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapT = THREE.RepeatWrapping
  return t
}
const g = 9.8
/** Erkin tushish: t soniyada necha metr. */
const fall = (t: number) => (t > 0 ? 0.5 * g * t * t : 0)

/**
 * Jarlik ustidagi eski ko'priklar. Har taxta alohida bo'lak: mashina ostida egiladi, yuk oshsa titraydi va bittalab tushadi,
 * ko'prik singanda esa singan joydan ikki chetga qarab qulab, jar tubida yotib qoladi.
 * Hammasi holat va vaqtdan hisoblanadi, shuning uchun takrorni orqaga sursa ko'prik ham qaytadi.
 */
export class Spans {
  readonly group = new THREE.Group()
  private readonly planks: THREE.InstancedMesh
  private readonly rails: THREE.InstancedMesh
  private readonly posts: { span: Span; mesh: THREE.Object3D }[] = []
  private readonly m = new THREE.Matrix4()
  private readonly q = new THREE.Quaternion()
  private readonly e = new THREE.Euler()
  private readonly v = new THREE.Vector3()
  private readonly s = new THREE.Vector3()
  private count = 0
  private bars = 0
  private readonly flow: THREE.Texture | null
  private readonly drift: number

  constructor(private readonly track: Track, private readonly height: Height, stream: Stream | null, private readonly along = false) {
    const wood = weathered(new THREE.MeshStandardMaterial({ roughness: 0.9 }), { snow: 0.75 })
    this.planks = new THREE.InstancedMesh(new THREE.BoxGeometry(PITCH - 0.05, 0.09, HALF * 2), wood, PLANKS)
    this.rails = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), weathered(new THREE.MeshStandardMaterial({ roughness: 0.95 })), RAILS)
    for (const mesh of [this.planks, this.rails]) {
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      mesh.setColorAt(0, new THREE.Color())
      mesh.frustumCulled = false
      mesh.castShadow = mesh.receiveShadow = true
      this.group.add(mesh)
    }
    const timber = weathered(new THREE.MeshStandardMaterial({ color: 0x4c3520, roughness: 0.95 }))
    this.flow = stream && ripples()
    const water = stream && new THREE.MeshStandardMaterial({ color: stream.color, map: this.flow, roughness: stream.rough, metalness: 0.15, transparent: true, opacity: stream.opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
    this.drift = stream?.flow ?? 0
    for (const span of track.spans) {
      const holder = new THREE.Group()
      const parts: THREE.BufferGeometry[] = []
      for (const [x, y, side] of [[span.x0, span.y0, -1], [span.x1, span.y1, 1]] as const) {
        // Qirg'oqdagi ustunlar, ostona va jar devoriga tiralgan tirgaklar: ko'prik singanda ham qoladi.
        for (const z of [-HALF - 0.12, HALF + 0.12]) {
          const up = z < 0 || along ? 1.25 : 0.32 // old tomondagi ustun past: mashinani to'smaydi
          parts.push(beam([x + side * 0.25, y - 1, z], [x + side * 0.25, y + up, z], 0.2))
          parts.push(beam([x - side * 2.6, height(x - side * 2.6, z) - 0.2, z], [x - side * 0.1, y - 0.3, z], 0.15))
        }
        parts.push(beam([x + side * 0.12, y - 0.13, -HALF - 0.1], [x + side * 0.12, y - 0.13, HALF + 0.1], 0.2))
      }
      const mesh = new THREE.Mesh(mergeGeometries(parts)!, timber)
      mesh.castShadow = mesh.receiveShadow = true
      for (const p of parts) p.dispose()
      holder.add(mesh, this.sign(span))
      if (water) holder.add(new THREE.Mesh(this.ribbon(span), water))
      this.posts.push({ span, mesh: holder })
      this.group.add(holder)
    }
  }

  /** Jar tubidagi suv: yo'lni ko'ndalang kesib oqadi. */
  private ribbon(span: Span): THREE.BufferGeometry {
    const rows = [21, 16, 12, 9.4, 7.2, 3.6, 0, -3.6, -7.2, -9, -10, -13, -17, -22, -28, -36, -46]
    const [a, b] = span.low
    const pos: number[] = []
    const nor: number[] = []
    const uv: number[] = []
    const index: number[] = []
    rows.forEach((z, j) => {
      // Uzoqlashgan sari soy torayadi va buriladi.
      const away = Math.min(1, Math.max(0, -z - 8) / 34)
      const mid = (a + b) / 2 + Math.sin(z * 0.13 + span.x0) * (0.6 + away * 5)
      const half = ((b - a) / 2 + 0.7) * (1 - 0.72 * away)
      const across = 5
      for (let i = 0; i < across; i++) {
        const u = i / (across - 1)
        const x = mid + (u * 2 - 1) * half
        pos.push(x, this.height(mid, z) * (1 - away) + this.height(x, z) * away + 0.12, z)
        nor.push(0, 1, 0)
        uv.push(u, z / 9)
        if (j && i) {
          const k = j * across + i
          index.push(k - across - 1, k - across, k - 1, k - across, k, k - 1)
        }
      }
    })
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    out.setIndex(index)
    return out
  }

  /** Ko'prik oldidagi belgi: sariq uchburchak, singan taxta va bitta so'z. */
  private sign(span: Span): THREE.Object3D {
    const c = document.createElement('canvas')
    c.width = 512
    c.height = 200
    const x = c.getContext('2d')!
    x.fillStyle = '#e9b414'
    x.fillRect(0, 0, 512, 200)
    x.strokeStyle = x.fillStyle = '#17120a'
    x.lineWidth = 9
    x.strokeRect(10, 10, 492, 180)
    // Cho'kayotgan ko'prik: ikki qirg'oq va o'rtasidan singan taxta.
    x.lineWidth = 15
    x.beginPath(); x.moveTo(34, 88); x.lineTo(64, 88); x.lineTo(102, 116); x.moveTo(170, 88); x.lineTo(140, 88); x.lineTo(114, 126); x.stroke()
    x.lineWidth = 9
    x.beginPath(); x.moveTo(48, 92); x.lineTo(48, 158); x.moveTo(156, 92); x.lineTo(156, 158); x.stroke()
    x.font = '700 62px Bahnschrift, "Roboto Condensed", "Arial Narrow", sans-serif'
    x.textAlign = 'center'
    x.textBaseline = 'middle'
    x.fillText(t('Toʻxtamang'), 340, 104, 300)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 4
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.9), new THREE.MeshStandardMaterial({ map, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.28 }))
    const at = span.x0 - 8
    const off = -ROAD - 1.3
    const y = this.height(at, off)
    plate.position.set(at, y + 1.55, off + 0.04)
    if (this.along) { plate.position.set(at - 0.08, y + 1.55, off); plate.rotation.y = -Math.PI / 2 }
    const pole = new THREE.Mesh(beam([at, y - 0.4, off - 0.04], [at, y + 1.95, off - 0.04], 0.1), new THREE.MeshStandardMaterial({ color: 0x4c3520, roughness: 0.95 }))
    return new THREE.Group().add(plate, pole)
  }

  private put(mesh: THREE.InstancedMesh, i: number, x: number, y: number, z: number, roll: number, yaw: number, tone: THREE.Color): void {
    this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(0, yaw, roll, 'YZX')), this.s)
    mesh.setMatrixAt(i, this.m)
    mesh.setColorAt(i, tone)
  }
  private readonly tone = new THREE.Color()

  /** wheels — g'ildiraklar joyi (x): ular ostidagi taxtalar bosiladi. tick — holat vaqti, clock — titrash uchun ekran soati. */
  update(bridges: readonly BridgeState[], x: number, tick: number, wheels: { x: number; contact: boolean }[], clock: number): void {
    this.count = this.bars = 0
    if (this.flow) this.flow.offset.y = clock * this.drift
    const { decks, spans } = this.track
    spans.forEach((span, n) => {
      const close = span.x1 > x - NEAR && span.x0 < x + NEAR
      this.posts[n].mesh.visible = close
      if (close) this.draw(span, n, bridges[decks.length + n], tick, wheels, clock)
    })
    for (const [mesh, count] of [[this.planks, this.count], [this.rails, this.bars]] as const) {
      mesh.count = count
      mesh.visible = count > 0
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
    }
  }

  private draw(span: Span, n: number, b: BridgeState, tick: number, wheels: { x: number; contact: boolean }[], clock: number): void {
    const { height } = this
    const long = span.x1 - span.x0
    const age = b.broke ? (tick - b.broke) * DT : -1
    const strain = b.broke ? 1 : b.strain
    const total = Math.floor(long / PITCH)
    const step = long / total
    const near = (px: number) => (b.broke ? 0 : wheels.reduce((sum, w) => sum + (w.contact ? Math.exp(-(((px - w.x) / 0.75) ** 2)) : 0), 0))
    /** Bo'lak qancha vaqtdan beri tushyapti: singanda — singan joydan boshlab, undan oldin — bo'shagan yakka taxtalar. */
    const since = (px: number, loose: number) => {
      if (b.broke) return age - Math.abs(px - b.at) * 0.028 - loose * 0.12
      return (strain - 0.3 - loose * 2.6) * 1.6
    }
    for (let i = 0; i < total && this.count < PLANKS; i++) {
      const px = span.x0 + (i + 0.5) * step
      const [a, c, d] = [hash(i, n * 7 + 1), hash(i, n * 7 + 2), hash(i, n * 7 + 3)]
      const t = since(px, a)
      const line = deckLine(span, px) - 0.05
      const shake = strain > 0 && !b.broke ? strain * 0.022 * Math.sin(clock * (34 + a * 16) + i * 1.7) : 0
      const soil = height(px, 0) + 0.06 + c * 0.05
      const y = Math.max(soil, line - near(px) * 0.035 + shake - fall(t))
      // Tushgan taxta jar yon bag'riga yotadi.
      const down = t > 0 ? Math.min(1, (line - y) / Math.max(0.4, line - soil)) : 0
      const slope = Math.atan((height(px + 0.4, 0) - height(px - 0.4, 0)) / 0.8)
      this.tone.set(0x86603a).multiplyScalar(0.62 + d * 0.62)
      this.s.set(1, 1, 0.97 + a * 0.08)
      this.put(this.planks, this.count++, px + (c - 0.5) * 0.7 * down, y, (d - 0.5) * (0.12 + down * 1.3), (c - 0.5) * 0.02 + shake * 0.8 + slope * down + (a - 0.5) * 0.5 * down, (c - 0.5) * (0.03 + 1.5 * down), this.tone)
    }
    // Bo'ylama to'sinlar va arqon panjara: bo'lak-bo'lak, birga qulaydi.
    const pieces = Math.max(3, Math.round(long / PIECE))
    const w = long / pieces
    for (let i = 0; i < pieces; i++) {
      const [x0, x1] = [span.x0 + i * w, span.x0 + (i + 1) * w]
      const px = (x0 + x1) / 2
      const t = b.broke ? since(px, hash(i, n + 50) * 0.8) : -1
      const drop = fall(t)
      const base = deckLine(span, px)
      const slope = Math.atan((height(x1, 0) - height(x0, 0)) / w)
      const bar = (z: number, up: number, thick: number, tone: number, sag = 0) => {
        if (this.bars >= RAILS) return
        const soil = height(px, z) + thick / 2
        // Arqon ikki ustun orasida osilib turadi.
        const dip = (at: number) => -sag * 4 * ((at - span.x0) / long) * (1 - (at - span.x0) / long)
        const y = Math.max(soil, base + up + dip(px) - drop)
        const down = Math.min(1, drop / Math.max(0.5, base + up - soil))
        this.s.set(w * 1.02, thick, thick)
        this.put(this.rails, this.bars++, px, y, z, Math.atan((dip(x1) - dip(x0)) / w) * (1 - down) + (slope + (hash(i, n + 60) - 0.5) * 0.3) * down, (hash(i, n + 70) - 0.5) * 0.7 * down, this.tone.set(tone))
      }
      for (const z of [-HALF + 0.35, -HALF / 3, HALF / 3, HALF - 0.35]) bar(z, -0.2, 0.2, 0x5a4026)
      for (const up of [0.98, 0.52]) for (const z of this.along ? [-HALF - 0.1, HALF + 0.1] : [-HALF - 0.1]) bar(z, up, 0.055, 0xa98d5f, 0.3)
      // Tik arqonlar.
      if (this.bars < RAILS) {
        const dip = 0.3 * 4 * ((x1 - span.x0) / long) * (1 - (x1 - span.x0) / long)
        const y = Math.max(height(x1, -HALF) + 0.05, base + 0.48 - dip / 2 - drop)
        this.s.set(0.045, 1.02 - dip * 0.9, 0.045)
        this.put(this.rails, this.bars++, x1, y, -HALF - 0.1, t > 0 ? Math.min(1.4, drop) : 0, 0, this.tone.set(0xa98d5f))
      }
    }
  }
}
