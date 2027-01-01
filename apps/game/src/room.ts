import { GLOW } from './world/glow.ts'
import { CARS, type CarKey } from '@sr/content'
import * as THREE from 'three'
import { built, type Built } from './world/blender.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Garaj olti xil: 'tog' — orqasi ochiq yog'och bino, tashqarida tanlangan xarita; 'neon' — oyna polli salon; 'angar' — og'ir mashinalar uchun temir angar;
 * 'usta' — g'ishtli ustaxona; 'tom' — tungi shahar tomi; 'hovli' — o'zbek hovlisi.
 */
export type Hall = 'tog' | 'neon' | 'angar' | 'usta' | 'tom' | 'hovli'
/** Qaysi mashina qayerda turadi. Ro'yxatda yo'qlari: giperkarlar neon salonda, boshqalari (yangi mashina qo'shilsa) tog' garajida. */
const PLACES: Partial<Record<Hall, CarKey[]>> = {
  neon: ['m8', 'vetta', 'palladio', 'serenat', 'sado', 'aventador', 'zarba', 'trassa'],
  angar: ['offroad', 'cruiser', 'escalade', 'karvon', 'monolit'],
  usta: ['sedan', 'camaro', 'supra'],
  tom: ['malibu', 'gentra', 'regent', 'solenne'],
  hovli: ['cityCoupe', 'nexia', 'cobalt'],
}
export const hallOf = (key: CarKey): Hall => (Object.keys(PLACES) as Hall[]).find((h) => PLACES[h]!.includes(key)) ?? (CARS[key].kind === 'Giperkar' ? 'neon' : 'tog')
/** Ichida mashinasi bor binolar: faqat shular oldindan tayyorlanadi. */
export const HALLS = [...new Set((Object.keys(CARS) as CarKey[]).map(hallOf))]
/** Aylanadigan supaning radiusi: eng uzun mashina ham ustiga sig'adi. */
const DISC = 3.05
/** Har binodagi chiroqlar soni. */
const LAMPS = 6
/** Bino egallagan joy, mashinaga nisbatan: ichida o't-daraxt o'smaydi, yog'in yog'maydi. */
export const INDOOR = { x0: -9, x1: 8, z0: -6.6, z1: 26, eaves: -5.7 }

/** Terrain bilan bitta: mashina aksi, ekran o'lchami va aks yoqilganmi. */
export interface Mirror { carReflection: { value: THREE.Texture | null }; resolution: { value: THREE.Vector2 }; mirrorOn: { value: number } }

type Point = [x: number, y: number, z: number]
type Paint = (g: CanvasRenderingContext2D, w: number, h: number) => void
interface Look { rough?: number; metal?: number; map?: THREE.Texture; two?: boolean; /** Rangi va soyasi uchlarida. */ baked?: boolean }
/** Sayqal pol: shine — mashina aksining kuchi, sky — osmon yoki studiyaning, lamp — xona chiroqlarining poldagi aksi. */
interface Polish { shine: number; sky: number; lamp: number }

const random = (seed: number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647 }

function picture(w: number, h: number, repeat: [number, number], paint: Paint): THREE.CanvasTexture {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  paint(c.getContext('2d')!, w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(...repeat)
  return t
}
const grain = (g: CanvasRenderingContext2D, w: number, h: number, count: number, power: number) => {
  const r = random(7)
  for (let i = 0; i < count; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${power * r()})` : `rgba(255,255,255,${power * 0.7 * r()})`
    const s = 1 + r() * 2
    g.fillRect(r() * w, r() * h, s, s)
  }
}
const blots = (g: CanvasRenderingContext2D, w: number, h: number, count: number, color: string, power: number, seed: number) => {
  const r = random(seed)
  for (let i = 0; i < count; i++) {
    const [x, y, q] = [r() * w, r() * h, w * (0.02 + r() * 0.15)]
    const f = g.createRadialGradient(x, y, 0, x, y, q)
    f.addColorStop(0, `rgba(${color},${power * r()})`)
    f.addColorStop(1, `rgba(${color},0)`)
    g.fillStyle = f
    g.fillRect(x - q, y - q, q * 2, q * 2)
  }
}
const planks = (hue: number, light: number, rows: number): Paint => (g, w, h) => {
  const r = random(5)
  for (let i = 0; i < rows; i++) {
    const y = (i * h) / rows
    g.fillStyle = `hsl(${hue + r() * 6} ${31 + r() * 8}% ${light + r() * 9}%)`
    g.fillRect(0, y, w, h / rows)
    for (let k = 0; k < 40; k++) {
      const q = y + r() * (h / rows)
      g.strokeStyle = `rgba(20,10,4,${0.05 + r() * 0.13})`
      g.lineWidth = (0.6 + r() * 1.6) * (w / 1024)
      g.beginPath()
      g.moveTo(0, q)
      g.bezierCurveTo(w * 0.3, q + (r() - 0.5) * 9, w * 0.6, q + (r() - 0.5) * 9, w, q)
      g.stroke()
    }
    g.fillStyle = 'rgba(8,4,2,.75)'
    g.fillRect(0, y, w, h * 0.003)
    g.fillRect(r() * w, y, w * 0.003, h / rows)
  }
}
const concrete: Paint = (g, w, h) => {
  g.fillStyle = 'hsl(32 4% 33%)'
  g.fillRect(0, 0, w, h)
  blots(g, w, h, 80, '0,0,0', 0.17, 3)
  blots(g, w, h, 60, '255,250,240', 0.07, 9)
  grain(g, w, h, (w * h) / 70, 0.12)
}
const stones: Paint = (g, w, h) => {
  const r = random(17)
  g.fillStyle = '#2f2d2b'
  g.fillRect(0, 0, w, h)
  for (let y = 0; y < 4; y++)
    for (let x = -r() * w * 0.06, q = 0; x < w; x += q) {
      q = w * (0.06 + r() * 0.09)
      g.fillStyle = `hsl(${25 + r() * 20} ${4 + r() * 6}% ${34 + r() * 17}%)`
      g.beginPath()
      g.roundRect(x + 2, (y * h) / 4 + 2, q - 4, h / 4 - 4, h * 0.05)
      g.fill()
    }
  grain(g, w, h, (w * h) / 45, 0.25)
}
const slats: Paint = (g, w, h) => {
  for (let y = 0; y < h; y += h / 16) {
    const f = g.createLinearGradient(0, y, 0, y + h / 16)
    f.addColorStop(0, '#5a6066')
    f.addColorStop(0.5, '#a4abb1')
    f.addColorStop(1, '#3b4045')
    g.fillStyle = f
    g.fillRect(0, y, w, h / 16)
  }
}
const stripes: Paint = (g, w, h) => {
  g.fillStyle = '#e2ab18'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#141414'
  for (let x = -h; x < w; x += h) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + h / 2, h); g.lineTo(x + h * 1.5, 0); g.lineTo(x + h, 0); g.fill() }
}
/** Supaning temir usti: bo'laklar chokida murvatlar, o'rtada sirpanmaydigan naqsh, qirrada sariq chiziq. */
const plate: Paint = (g, w) => {
  const R = w / 2
  const r = random(31)
  g.fillStyle = '#6f757b'
  g.fillRect(0, 0, w, w)
  g.translate(R, R)
  // Dumaloq silliqlash izlari.
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = r() < 0.5 ? `rgba(0,0,0,${0.05 * r()})` : `rgba(255,255,255,${0.06 * r()})`
    g.lineWidth = 1 + r() * 2
    g.beginPath()
    g.arc(0, 0, r() * R, 0, 7)
    g.stroke()
  }
  // Rombsimon bo'rtmalar.
  const step = w / 46
  for (let y = -23; y <= 23; y++)
    for (let x = -23; x <= 23; x++) {
      const [px, py] = [(x + (y % 2 ? 0.5 : 0)) * step, y * step]
      const far = Math.hypot(px, py)
      if (far > R * 0.87 || (far > R * 0.5 && far < R * 0.53)) continue
      g.save()
      g.translate(px, py)
      g.rotate((x + y) % 2 ? 0.785 : -0.785)
      g.fillStyle = 'rgba(20,22,25,.5)'
      g.fillRect(-step * 0.3 + 1, -step * 0.07 + 1.5, step * 0.6, step * 0.14)
      g.fillStyle = '#8f969c'
      g.fillRect(-step * 0.3, -step * 0.07, step * 0.6, step * 0.14)
      g.restore()
    }
  g.strokeStyle = '#24272a'
  g.lineWidth = w * 0.004
  for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 4); g.beginPath(); g.moveTo(-R, 0); g.lineTo(R, 0); g.stroke(); g.restore() }
  g.beginPath()
  g.arc(0, 0, R * 0.515, 0, 7)
  g.stroke()
  for (let i = 0; i < 8; i++)
    for (const at of [0.6, 0.72, 0.84]) for (const s of [-1, 1]) {
      const a = (i * Math.PI) / 4 + (s * 0.022) / at
      g.fillStyle = '#2b2e31'
      g.beginPath()
      g.arc(Math.cos(a) * R * at, Math.sin(a) * R * at, w * 0.0045, 0, 7)
      g.fill()
    }
  g.strokeStyle = '#e0a81c'
  g.lineWidth = w * 0.016
  g.beginPath()
  g.arc(0, 0, R * 0.945, 0, 7)
  g.stroke()
}
/** Neon halqa atrofidagi yumshoq nur. */
const aura: Paint = (g, w) => {
  const R = w / 2
  const at = 1 / 1.3 // halqa rasmning shu ulushida
  const f = g.createRadialGradient(R, R, 0, R, R, R)
  f.addColorStop(0, 'rgba(0,0,0,1)')
  f.addColorStop(at * 0.62, 'rgb(0,0,0)')
  f.addColorStop(at * 0.93, 'rgb(70,70,70)')
  f.addColorStop(at, 'rgb(190,190,190)')
  f.addColorStop(at * 1.07, 'rgb(60,60,60)')
  f.addColorStop(1, 'rgb(0,0,0)')
  g.fillStyle = f
  g.fillRect(0, 0, w, w)
}
const halo = (): THREE.CanvasTexture => picture(64, 64, [1, 1], (g) => {
  const f = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  f.addColorStop(0, 'rgba(255,255,255,1)')
  f.addColorStop(0.25, 'rgba(255,255,255,.32)')
  f.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = f
  g.fillRect(0, 0, 64, 64)
})

/** Neon salonning rangi: main — chiroqlar va halqa, accent — bir nechta uya, power — devorga tushadigan nur. */
export interface Tint { main: THREE.Color; accent: THREE.Color; power: number }

/**
 * Salon mashina bilan bir xil rangda yonadi. Kulrang, oq va qora mashinada nur ham oq-kumush, qorasida xiraroq.
 * trims — tormoz tutqichi va disk: qaysi biri rangli bo'lib, kuzovdan farq qilsa, bir nechta uya shu rangda yonadi.
 */
export function neonTint(paint: THREE.Color, trims: THREE.Color[]): Tint {
  const read = (c: THREE.Color) => {
    const { r, g, b } = c.clone().convertLinearToSRGB()
    const [top, low] = [Math.max(r, g, b), Math.min(r, g, b)]
    return { hue: c.clone().getHSL({ h: 0, s: 0, l: 0 }, THREE.SRGBColorSpace).h, chroma: top < 0.02 ? 0 : (top - low) / top, top }
  }
  const body = read(paint)
  const clip = trims.map(read).find((c) => c.chroma > 0.5 && (body.chroma < 0.3 || Math.abs(((c.hue - body.hue + 1.5) % 1) - 0.5) > 0.05))
  // Bo'yoqning o'zi emas, shu rangdagi chiroq: eng yorqin kanali to'la, tusi kuchaytirilgan.
  const lamp = ({ hue, chroma }: { hue: number; chroma: number }) => {
    const s = chroma < 0.08 ? 0.03 : Math.min(0.96, chroma ** 0.6)
    const l = 1 - s / 2
    return new THREE.Color().setHSL(hue, l === 1 ? 0 : s / 2 / Math.min(l, 1 - l), l, THREE.SRGBColorSpace)
  }
  const main = lamp(body)
  const accent = clip ? lamp(clip) : main.clone().lerp(new THREE.Color(1, 1, 1), 0.55)
  return { main, accent, power: 0.5 + 0.5 * Math.min(1, body.top * 1.35) }
}

/**
 * Xona bir marta quriladi va xaritaga bog'liq emas. Chiroqlari Three.js chiroqlari emas: ularning soni o'zgarsa,
 * mashinaning hamma shaderlari qaytadan yig'ilardi. Nur faqat xona materiallarining o'zida hisoblanadi.
 */
export class Room {
  readonly group = new THREE.Group()
  /** Yuqoriga ko'tariladigan darvoza: mashina chiqqanda ochiladi. */
  private readonly door = new THREE.Group()
  /** Ko'tarilmaydigan darvozalar: tavaqa yoki shlagbaumning burilishi. */
  private readonly gates: ((k: number) => void)[] = []
  /** Mashina turgan supa: u bilan birga aylanadi. */
  private readonly disc = new THREE.Group()
  private readonly solids = new Map<string, THREE.MeshStandardMaterial>()
  private readonly parts = new Map<THREE.Material, THREE.BufferGeometry[]>()
  private readonly lamps: { at: THREE.Vector3; color: THREE.Color; main: boolean; power: number }[] = []
  private readonly light = { lampAt: { value: [] as THREE.Vector3[] }, lampColor: { value: [] as THREE.Color[] } }
  private readonly tinted: [THREE.MeshBasicMaterial | THREE.SpriteMaterial, power: number, role: 'main' | 'accent'][] = []
  private readonly spot = halo()
  private readonly maps: THREE.Texture[] = [this.spot]

  /** px — rasmlar tomoni: telefonda yarmi. */
  constructor(readonly hall: Hall, readonly mirror: Mirror, private readonly px: number) {
    ;({ tog: () => this.barn(), neon: () => this.salon(), angar: () => this.hangar(), usta: () => this.workshop(), tom: () => this.rooftop(), hovli: () => this.courtyard() })[hall]()
    // Hamma binoda chiroqlar soni bir xil: shader bitta, bino almashganda qayta yig'ilmaydi.
    if (this.lamps.length > LAMPS) throw new Error(`${hall}: chiroq ${LAMPS} tadan ko'p`)
    while (this.lamps.length < LAMPS) this.lamp(0x000000, 0, [0, 60, 0])
    this.light.lampAt.value = this.lamps.map((l) => l.at.clone())
    this.light.lampColor.value = this.lamps.map((l) => l.color.clone().multiplyScalar(l.power))
    this.group.add(this.door, this.disc)
  }

  place(x: number, y: number): void {
    this.group.position.set(x, y, 0)
    this.lamps.forEach((l, i) => this.light.lampAt.value[i].copy(l.at).add(this.group.position))
  }

  tint(tint: Tint): void {
    for (const [m, power, role] of this.tinted) m.color.copy(tint[role]).multiplyScalar(power)
    this.lamps.forEach((l, i) => { if (l.main) this.light.lampColor.value[i].copy(tint.main).multiplyScalar(l.power * tint.power) })
  }

  /** Rasmlarni videokartaga oldindan yuklaydi: binoga birinchi kirganda ekran qotmaydi. */
  warm(renderer: THREE.WebGLRenderer): void {
    for (const m of this.maps) renderer.initTexture(m)
  }

  /** Supaning burchagi, rad. */
  turn(angle: number): void {
    this.disc.rotation.y = angle
  }

  /** 0 — yopiq, 1 — ochiq. */
  open(k: number): void {
    this.door.position.y = k * 2.9
    for (const move of this.gates) move(k)
  }

  dispose(): void {
    this.group.traverse((o) => {
      if (o instanceof THREE.Mesh) o.geometry.dispose()
      if (o instanceof THREE.Mesh || o instanceof THREE.Sprite) o.material.dispose()
    })
    for (const m of this.maps) m.dispose()
  }

  // ---- Ashyolar ----

  private image(w: number, h: number, repeat: [number, number], paint: Paint): THREE.Texture {
    const t = picture(w, h, repeat, paint)
    this.maps.push(t)
    return t
  }

  private solid(color: number, look: Look = {}): THREE.MeshStandardMaterial {
    const { rough = 0.6, metal = 0, map = null, two = false, baked = false } = look
    const id = [color, rough, metal, map?.id, two, baked].join()
    let m = this.solids.get(id)
    if (!m) this.solids.set(id, (m = this.lit(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, map, vertexColors: baked, side: two ? THREE.DoubleSide : THREE.FrontSide }))))
    return m
  }

  /** Xona chiroqlarini va (polda) mashina aksini qo'shadi. */
  private lit(m: THREE.MeshStandardMaterial, polish: Polish | null = null): THREE.MeshStandardMaterial {
    const { carReflection, resolution, mirrorOn } = this.mirror
    const gloss = polish && { value: new THREE.Vector3(polish.shine, polish.sky, polish.lamp) }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.light, { carReflection, screen: resolution, mirrorOn }, gloss && { gloss })
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', `#include <common>
          uniform vec3 lampAt[${LAMPS}], lampColor[${LAMPS}];${polish ? ' uniform vec3 gloss; uniform sampler2D carReflection; uniform vec2 screen; uniform float mirrorOn;' : ''}`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          for (int i = 0; i < ${LAMPS}; i++) {
            vec3 way = (viewMatrix * vec4(lampAt[i], 1.)).xyz - geometryPosition;
            float far = length(way);
            if (far > 11.) continue;
            IncidentLight lamp;
            lamp.direction = way / far;
            lamp.color = lampColor[i] * ${polish ? 'gloss.z * ' : ''}pow2(saturate(1. - pow4(far / 11.))) / pow(max(far, .2), 1.6);
            lamp.visible = true;
            RE_Direct(lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
          }`)
      if (!polish) return
      s.fragmentShader = s.fragmentShader
        .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nradiance *= gloss.y;')
        .replace('#include <opaque_fragment>', `if (mirrorOn > 0.) {
            vec4 back = vec4(0.);
            float spin = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584)))) * 6.283;
            for (int i = 0; i < 10; i++) {
              float a = spin + float(i) * 2.39996;
              float r = (.022 - gloss.x * .02) * sqrt((float(i) + .5) / 10.);
              back += textureLod(carReflection, gl_FragCoord.xy / screen + vec2(cos(a) * screen.y / screen.x, sin(a)) * r, 2.4 - gloss.x * 2.) / 10.;
            }
            outgoingLight = mix(outgoingLight, min(back.rgb, vec3(.8)), back.a * gloss.x);
            diffuseColor.a = max(diffuseColor.a, back.a * .9);
          }
          #include <opaque_fragment>`)
    }
    m.customProgramCacheKey = () => (polish ? 'room-floor' : 'room')
    return m
  }

  /** Yonib turgan ashyo. role berilsa, rangi mashinadan olinadi (tint). */
  private glow(color: number, power: number, role: 'main' | 'accent' | null = null): THREE.MeshBasicMaterial {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), fog: false })
    if (role) this.tinted.push([m, power, role])
    return m
  }

  // ---- Shakllar: bir xil ashyodagi hammasi oxirida bitta bo'lakka birlashadi ----

  private put(g: THREE.BufferGeometry, m: THREE.Material, [x, y, z]: Point): void {
    const flat = g.index ? g.toNonIndexed() : g
    flat.translate(x, y, z)
    const list = this.parts.get(m)
    if (list) list.push(flat)
    else this.parts.set(m, [flat])
  }

  /** at — tagining o'rtasi. */
  private box(w: number, h: number, d: number, m: THREE.Material, [x, y, z]: Point, turn: { y?: number; z?: number } = {}): void {
    const g = new THREE.BoxGeometry(w, h, d)
    if (turn.z) g.rotateZ(turn.z)
    if (turn.y) g.rotateY(turn.y)
    this.put(g, m, [x, y + h / 2, z])
  }

  /** Blender'da yasalgan buyum: soyasi uchlariga pishirilgan. Fayl kelmagan bo'lsa false. */
  private model(name: Built, [x, y, z]: Point, { turn = 0, tip = 0, scale = 1, tint }: { turn?: number; /** Yonboshga turg'izish. */ tip?: number; scale?: number; tint?: number } = {}): boolean {
    for (const finish of ['mat', 'metal'] as const) {
      const g = built(name, finish, finish === 'metal' && name === 'sandiq' ? undefined : tint)
      if (g) this.put(g.scale(scale, scale, scale).rotateX(tip).rotateY(turn), this.solid(0xffffff, finish === 'metal' ? { rough: 0.24, metal: 0.85, baked: true } : { rough: 0.5, metal: 0.1, baked: true }), [x, y, z])
      else if (finish === 'mat') return false
    }
    return true
  }

  private rod(r: number, h: number, m: THREE.Material, [x, y, z]: Point): void {
    this.put(new THREE.CylinderGeometry(r, r, h, 18), m, [x, y + h / 2, z])
  }

  private weld(into: THREE.Group): void {
    for (const [m, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list)!, m)
      for (const g of list) g.dispose()
      mesh.receiveShadow = m instanceof THREE.MeshStandardMaterial
      into.add(mesh)
    }
    this.parts.clear()
  }

  private lamp(color: number, power: number, at: Point, main = false): void {
    this.lamps.push({ at: new THREE.Vector3(...at), color: new THREE.Color(color), main, power })
  }

  private flare(color: number, size: number, opacity: number, [x, y, z]: Point, main = false): void {
    const m = new THREE.SpriteMaterial({ map: this.spot, color, transparent: true, opacity, ...GLOW, depthWrite: false, fog: false })
    if (main) this.tinted.push([m, 1, 'main'])
    const s = new THREE.Sprite(m)
    s.scale.setScalar(size)
    s.position.set(x, y, z)
    this.group.add(s)
  }

  private floor(w: number, z0: number, z1: number, y: number, m: THREE.MeshStandardMaterial): void {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, z1 - z0).rotateX(-Math.PI / 2), m)
    o.position.set(0, y, (z0 + z1) / 2)
    o.receiveShadow = true
    o.renderOrder = -2
    this.group.add(o)
  }

  /** Poldagi yassi halqa. */
  private hoop(into: THREE.Group, inner: number, outer: number, y: number, m: THREE.Material, order = -1): void {
    const o = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 128, 1).rotateX(-Math.PI / 2), m)
    o.position.y = y
    o.renderOrder = order
    o.receiveShadow = m instanceof THREE.MeshStandardMaterial
    into.add(o)
  }

  /** Polga botirilgan temir supa: usti rasm, atrofida tirqish va halqa. */
  private stand(paint: Paint, polish: Polish): void {
    const { px } = this
    const map = this.image(px, px, [1, 1], paint)
    map.wrapS = map.wrapT = THREE.ClampToEdgeWrapping
    this.hoop(this.group, DISC, DISC + 0.035, 0.0135, new THREE.MeshBasicMaterial({ color: 0x050505 }), -2)
    this.hoop(this.group, DISC + 0.035, DISC + 0.15, 0.0135, this.lit(new THREE.MeshStandardMaterial({ color: 0x7b8187, roughness: 0.4, metalness: 0.8 })), -2)
    const top = new THREE.Mesh(new THREE.CircleGeometry(DISC, 128).rotateX(-Math.PI / 2), this.lit(new THREE.MeshStandardMaterial({ map, roughness: 0.45, metalness: 0.55 }), polish))
    top.position.y = 0.014
    top.renderOrder = -2
    top.receiveShadow = true
    this.disc.add(top)
  }

  private tyres(x: number, z: number, count: number): void {
    const [rubber, rim] = [this.solid(0x15171a, { rough: 0.9 }), this.solid(0x8a8f95, { rough: 0.35, metal: 0.8 })]
    for (let i = 0; i < count; i++) {
      if (this.model('shina', [x + (i % 2) * 0.012, 0.012 + i * 0.224, z], { turn: i * 1.7 })) continue
      const at: Point = [x, 0.12 + i * 0.225, z]
      this.put(new THREE.TorusGeometry(0.27, 0.1, 10, 26).scale(1, 1, 1.15).rotateX(Math.PI / 2), rubber, at)
      this.put(new THREE.CylinderGeometry(0.2, 0.2, 0.14, 20), rim, at)
    }
  }

  private barrel(x: number, z: number, color: number): void {
    if (this.model('bochka', [x, 0.012, z], { turn: x * 3, tint: color })) return
    const m = this.solid(color, { rough: 0.45, metal: 0.3 })
    this.rod(0.29, 0.86, m, [x, 0, z])
    for (const y of [0.28, 0.57, 0.85]) this.put(new THREE.TorusGeometry(0.292, 0.014, 6, 24).rotateX(Math.PI / 2), m, [x, y, z])
  }

  private chest(x: number, z: number, color: number): void {
    if (this.model('sandiq', [x, 0.012, z], { tint: color })) return
    const [m, grip, dark] = [this.solid(color, { rough: 0.35, metal: 0.35 }), this.solid(0xc4c8cc, { rough: 0.3, metal: 0.9 }), this.solid(0x0c0d0e)]
    this.box(0.95, 0.92, 0.5, m, [x, 0.1, z])
    this.box(0.99, 0.04, 0.54, dark, [x, 1.02, z])
    for (let i = 0; i < 5; i++) {
      this.box(0.87, 0.012, 0.01, dark, [x, 0.24 + i * 0.165, z + 0.252])
      this.box(0.66, 0.022, 0.03, grip, [x, 0.29 + i * 0.165, z + 0.262])
    }
  }

  // ---- Xonalar ----

  /** Tog'dagi garaj: yog'och ustunlar, orqasi ochiq, tashqarida haqiqiy xarita. */
  private barn(): void {
    const { px } = this
    const timber = this.solid(0xffffff, { rough: 0.75, map: this.image(px, px / 4, [1, 1], planks(24, 24, 2)) })
    const wall = this.solid(0xffffff, { rough: 0.85, map: this.image(px, px, [1, 1], planks(22, 15, 9)) })
    const stone = this.solid(0xffffff, { rough: 0.95, map: this.image(px, px / 4, [3, 1], stones) })
    const iron = this.solid(0x1d2023, { rough: 0.5, metal: 0.7 })
    const warning = this.solid(0xffffff, { rough: 0.6, map: this.image(256, 64, [6, 1], stripes) })
    this.floor(15.2, -5.4, 24, 0.012, this.lit(new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.05, map: this.image(px, px, [2.4, 4.6], concrete) }), { shine: 0.4, sky: 1, lamp: 1 }))
    this.stand(plate, { shine: 0.42, sky: 1, lamp: 1 })

    // Orqa tomon: tosh poydevor va ustunlar orasi ochiq.
    this.box(15.2, 0.62, 0.34, stone, [0, 0, -5.3])
    this.box(15.4, 0.08, 0.46, timber, [0, 0.62, -5.3])
    for (const x of [-7.4, -2.55, 2.55, 7.4]) {
      this.box(0.3, 2.75, 0.3, timber, [x, 0.7, -5.3])
      for (const s of [-1, 1]) if (Math.abs(x + s) < 7.4) this.box(0.16, 1.15, 0.16, timber, [x + s * 0.42, 2.4, -5.3], { z: s * -0.78 })
    }
    this.box(15.6, 0.36, 0.36, timber, [0, 3.42, -5.3])
    for (let i = 0; i < 7; i++) this.box(0.22, 0.3, 11.5, timber, [-7.2 + i * 2.4, 3.78, 0.4])
    this.box(15.8, 0.08, 11.8, wall, [0, 4.08, 0.4])
    // Chap devor yozuvlar ostida turadi, shuning uchun bo'sh.
    this.box(0.2, 3.8, 11.6, wall, [-7.6, 0, 0.4])

    this.tyres(-5.9, -4.5, 4)
    this.tyres(-5.05, -4.62, 2)
    this.chest(-3.6, -4.65, 0xa8241b)
    this.barrel(4.2, -4.7, 0x2c5d86)
    this.barrel(4.85, -4.55, 0xb0451c)
    for (const [x, z, y] of [[5.75, -4.6, 0.2], [6.25, -4.4, -0.3]]) {
      this.box(0.36, 0.46, 0.2, this.solid(0xb3211b, { rough: 0.45, metal: 0.2 }), [x, 0, z], { y })
      this.rod(0.035, 0.09, iron, [x + 0.09, 0.46, z])
    }
    // Osma chiroqlar.
    const bulb = this.glow(0xffc27a, 2.6)
    for (const x of [-4.7, 0, 4.7]) {
      this.put(new THREE.CylinderGeometry(0.05, 0.3, 0.24, 26, 1, true), this.solid(0x23282c, { rough: 0.45, metal: 0.6, two: true }), [x, 2.96, -3.3])
      this.rod(0.012, 1, iron, [x, 3.06, -3.3])
      this.put(new THREE.SphereGeometry(0.085, 16, 10), bulb, [x, 2.89, -3.3])
      this.flare(0xffc27a, 1.5, 0.55, [x, 2.86, -3.3])
      this.lamp(0xffc27a, 13, [x, 2.7, -3.3])
    }
    this.lamp(0xffd9ad, 9, [1.5, 2.9, 3.4])

    // O'ng tomon: yo'lga chiqadigan darvoza.
    for (const z of [-5, 4.6]) {
      this.box(0.3, 3.5, 0.3, iron, [7.5, 0, z])
      this.box(0.32, 0.9, 0.32, warning, [7.5, 0.1, z])
    }
    this.box(0.34, 0.5, 9.9, iron, [7.5, 3.3, -0.2])
    const shutter = this.solid(0xffffff, { rough: 0.45, metal: 0.6, map: this.image(32, px / 2, [1, 1], slats) })
    this.weld(this.group)
    this.box(0.08, 3.3, 9.3, shutter, [7.5, 0, -0.2])
    this.box(0.12, 0.14, 9.3, warning, [7.5, 0, -0.2])
    this.weld(this.door)
  }

  /** Neon salon: qora oyna pol, chiroqlar rangi mashina bo'yog'idan. */
  private salon(): void {
    const dark = this.solid(0x0b0d10, { rough: 0.7, metal: 0.1 })
    const panel = this.solid(0x15181d, { rough: 0.62, metal: 0.2 })
    const [main, white, other] = [this.glow(0x35c8ff, 1.35, 'main'), this.glow(0xf3f7ff, 1.9), this.glow(0x35c8ff, 1.4, 'accent')]
    const back = -5.4
    const bar = (x0: number, y0: number, x1: number, y1: number, z: number, m: THREE.Material, t = 0.045) => {
      const g = new THREE.BoxGeometry(Math.hypot(x1 - x0, y1 - y0), t, t).rotateZ(Math.atan2(y1 - y0, x1 - x0))
      this.put(g, m, [(x0 + x1) / 2, (y0 + y1) / 2, z])
    }
    this.box(18, 4.8, 0.2, dark, [0, 0, back - 0.12])
    this.box(0.2, 4.8, 28, dark, [-8.6, 0, 8])
    this.box(18, 0.1, 28, this.solid(0x060708), [0, 4.4, 8])
    // O'ng devorda mashina chiqadigan ochiq joy: chetlari yonib turadi.
    this.box(0.2, 4.8, 3.2, dark, [8.6, 0, -3.8])
    this.box(0.2, 4.8, 4, dark, [8.6, 0, 4.4])
    this.box(0.2, 1.7, 4.6, dark, [8.6, 3.1, 0.1])
    for (const z of [-2.2, 2.4]) this.box(0.06, 3.1, 0.06, main, [8.47, 0, z])
    this.box(0.06, 0.06, 4.6, main, [8.47, 3.07, 0.1])
    // Devor panellari va ular orasidagi yorug' tirqishlar.
    for (let i = 0; i < 8; i++) {
      const x = -7.35 + i * 2.1
      if (Math.abs(x) < 3.2) continue
      this.box(1.96, 3.9, 0.12, panel, [x, 0.16, back + 0.04])
      bar(x - 1.05, 0.2, x - 1.05, 4, back + 0.06, Math.abs(x) > 5.3 ? white : main, 0.03)
    }
    // O'rtada chiroqli uyalar. O'ng yuqorida tanga soni turadi, u yer bo'sh qoladi.
    const R = 0.62
    const cell = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.13, fog: false })
    this.tinted.push([cell, 1, 'main'])
    for (let q = -3; q <= 3; q++)
      for (let r = -1; r <= 1; r++) {
        const [x, y] = [q * R * 1.5, 2.05 + (r + (Math.abs(q) % 2) * 0.5) * R * Math.sqrt(3)]
        if (y > (q >= 0 ? 3 : 3.7) || y < 0.7) continue
        const kind = (q * 7 + r * 3 + 30) % 5
        const p = Array.from({ length: 7 }, (_, i) => [x + Math.cos((i * Math.PI) / 3) * R * 0.93, y + Math.sin((i * Math.PI) / 3) * R * 0.93])
        for (let i = 0; i < 6; i++) bar(p[i][0], p[i][1], p[i + 1][0], p[i + 1][1], back + 0.08, kind === 0 ? other : kind < 3 ? main : white, 0.034)
        if (kind === 1) this.put(new THREE.CircleGeometry(R * 0.86, 6), cell, [x, y, back + 0.05])
      }
    // Ikki ichma-ich ramka va pol chetidagi chiziqlar.
    for (const [z, h, x, m] of [[-4.6, 4, 4.35, white], [-3.5, 4.2, 5.7, main]] as const) {
      bar(-x, 0.03, -x, h - 0.6, z, m)
      bar(x, 0.03, x, h - 0.6, z, m)
      bar(-x, h - 0.6, -x + 0.9, h, z, m)
      bar(x, h - 0.6, x - 0.9, h, z, m)
      bar(-x + 0.9, h, x - 0.9, h, z, m)
    }
    bar(-8.4, 0.05, 8.4, 0.05, back + 0.12, main, 0.05)
    this.weld(this.group)
    // Xona pastga ham bir marta ag'darib chiziladi va yarim shaffof pol ostidan aks bo'lib ko'rinadi.
    const below = new THREE.Group()
    for (const o of this.group.children) below.add(o.clone())
    below.scale.y = -1
    this.group.add(below)
    this.floor(18, -5.6, 22, 0, this.lit(new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.14, metalness: 0.2, transparent: true, opacity: 0.8 }), { shine: 0.62, sky: 0.1, lamp: 0.3 }))

    // Qora shisha supa: chetida mashina rangidagi halqa, ichida supa bilan aylanadigan belgilar.
    this.hoop(this.group, DISC - 0.03, DISC + 0.03, 0.006, this.glow(0x35c8ff, 1.5, 'main'))
    const haze = new THREE.MeshBasicMaterial({ map: this.image(256, 256, [1, 1], aura), transparent: true, opacity: 0.55, ...GLOW, depthWrite: false, fog: false })
    this.tinted.push([haze, 1, 'main'])
    const soft = new THREE.Mesh(new THREE.PlaneGeometry(DISC * 2.6, DISC * 2.6).rotateX(-Math.PI / 2), haze)
    soft.position.y = 0.004
    soft.renderOrder = -1
    this.group.add(soft)
    const pale = this.glow(0xf3f7ff, 0.75)
    this.hoop(this.disc, DISC - 0.3, DISC - 0.288, 0.006, pale)
    for (let i = 0; i < 72; i++) {
      const long = i % 6 === 0
      const g = new THREE.PlaneGeometry(long ? 0.2 : 0.1, long ? 0.022 : 0.01).rotateX(-Math.PI / 2).translate(DISC - (long ? 0.18 : 0.13), 0, 0).rotateY((i * Math.PI) / 36)
      this.put(g, long ? main : pale, [0, 0.006, 0])
    }
    this.weld(this.disc)

    for (const [x, z, power] of [[-4.4, -4, 16], [4.4, -4, 16], [0, -4.6, 9], [-6, 1, 5], [6, 1, 5]]) this.lamp(0x35c8ff, power, [x, 2.6, z], true)
    for (const x of [-5.7, 5.7]) this.flare(0x35c8ff, 5, 0.12, [x, 2.2, -3.5], true)
    this.flare(0x35c8ff, 7, 0.14, [0, 2.1, -5], true)
  }

  /** Temir angar: tunuka devorlar, zanjirli kran, sariq-qora chiziqlar. */
  private hangar(): void {
    const { px } = this
    const sheet: Paint = (g, w, h) => {
      for (let i = 0; i < 24; i++) {
        const f = g.createLinearGradient((i * w) / 24, 0, ((i + 1) * w) / 24, 0)
        for (const [k, c] of [[0, '#3c464e'], [0.2, '#7c8890'], [0.45, '#5d6870'], [0.55, '#333c43'], [0.8, '#2b3339'], [1, '#3c464e']] as const) f.addColorStop(k, c)
        g.fillStyle = f
        g.fillRect((i * w) / 24, 0, w / 24 + 1, h)
      }
      const r = random(41)
      for (let i = 0; i < 26; i++) { const x = r() * w; const y = r() * h * 0.5; const f = g.createLinearGradient(0, y, 0, y + h * 0.4); f.addColorStop(0, `rgba(120,62,26,${0.1 + r() * 0.3})`); f.addColorStop(1, 'rgba(120,62,26,0)'); g.fillStyle = f; g.fillRect(x, y, 2 + r() * w * 0.012, h * 0.4) }
      g.fillStyle = 'rgba(0,0,0,.35)'
      for (const y of [0.33, 0.66]) g.fillRect(0, h * y, w, h * 0.008)
      grain(g, w, h, (w * h) / 60, 0.16)
    }
    const wall = this.solid(0xffffff, { rough: 0.55, metal: 0.45, map: this.image(px, px, [2.4, 1], sheet) })
    const beam = this.solid(0x2a3036, { rough: 0.5, metal: 0.6 })
    const yellow = this.solid(0xe0a01a, { rough: 0.42, metal: 0.2 })
    const warning = this.solid(0xffffff, { rough: 0.55, map: this.image(256, 64, [5, 1], stripes) })
    const chain = this.solid(0x9aa1a8, { rough: 0.3, metal: 0.9 })
    this.box(20, 7, 0.2, wall, [0, 0, -5.6])
    this.box(0.2, 7, 30, wall, [-8.2, 0, 9])
    // Tunuka parda ko'tariladi, ortida kunduz.
    this.exit(8.6, 7, wall, warning, ['#8fb9e0', '#dcecf7', '#a9b49b', '#6f7467'])
    this.box(20, 0.1, 30, this.solid(0x15181b), [0, 7, 9])
    for (const x of [-8, -4.7, 4.9, 8.4]) { this.box(0.34, 7, 0.06, beam, [x, 0, -5.12]); this.box(0.06, 7, 0.34, beam, [x, 0, -5.3]); this.box(0.34, 7, 0.06, beam, [x, 0, -5.48]) }
    // Orqadagi katta darvoza.
    const roll = this.solid(0xffffff, { rough: 0.45, metal: 0.5, map: this.image(32, px / 2, [1, 1.3], slats) })
    this.box(8.6, 4.1, 0.1, roll, [0.1, 0, -5.42])
    this.box(9.2, 0.42, 0.3, warning, [0.1, 4.1, -5.3])
    for (const x of [-4.42, 4.62]) this.box(0.24, 4.1, 0.3, warning, [x, 0, -5.3])
    this.put(new THREE.PlaneGeometry(1.5, 0.94), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.75, map: this.image(512, 320, [1, 1], (g, w, h) => { g.clearRect(0, 0, w, h); g.font = `800 ${h}px "Sofia Sans Extra Condensed", "Arial Narrow", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e9a51c'; g.fillText('07', w / 2, h * 0.55); g.globalCompositeOperation = 'destination-out'; const r = random(8); for (let i = 0; i < 700; i++) g.fillRect(r() * w, r() * h, 1 + r() * 7, 1 + r() * 2) }) }), [3.1, 1.95, -5.35])
    // Ko'prik kran: sariq to'sin, aravacha, zanjir va ilgak.
    this.box(17.6, 0.34, 0.2, yellow, [0.7, 2.8, -4.4])
    for (const y of [2.78, 3.12]) this.box(17.6, 0.05, 0.4, yellow, [0.7, y, -4.4])
    for (let i = 0; i < 22; i++) this.box(0.03, 0.34, 0.34, yellow, [-8 + i * 0.8, 2.8, -4.4])
    this.box(0.8, 0.26, 0.56, beam, [1.75, 2.56, -4.4])
    this.box(0.42, 0.24, 0.4, this.solid(0xb3261c, { rough: 0.4, metal: 0.3 }), [1.75, 2.34, -4.4])
    for (let i = 0; i < 7; i++) this.put(new THREE.TorusGeometry(0.042, 0.013, 6, 12).scale(0.75, 1.25, 1).rotateY(i % 2 ? Math.PI / 2 : 0), chain, [1.75, 2.32 - i * 0.08, -4.4])
    this.box(0.24, 0.24, 0.14, yellow, [1.75, 1.6, -4.4])
    this.put(new THREE.TorusGeometry(0.15, 0.036, 8, 20, 4.4).rotateZ(-2.6), chain, [1.75, 1.42, -4.4])
    // Chapda yuk konteynerining eshik tomoni: orqasi devordan narida, shuning uchun mashina yukiga o'xshab qolmaydi. O'ngda bochkalar.
    if (!this.model('konteyner', [-6.72, 0, -7.35], { turn: -Math.PI / 2, tint: 0x4d6f80 })) {
      const crate = this.solid(0xffffff, { rough: 0.55, metal: 0.3, map: this.image(px / 2, px / 2, [1, 1], (g, w, h) => { for (let i = 0; i < 14; i++) { const f = g.createLinearGradient((i * w) / 14, 0, ((i + 1) * w) / 14, 0); f.addColorStop(0, '#6d2418'); f.addColorStop(0.3, '#b8452f'); f.addColorStop(0.6, '#8f3322'); f.addColorStop(1, '#5a1d13'); g.fillStyle = f; g.fillRect((i * w) / 14, 0, w / 14 + 1, h) } grain(g, w, h, (w * h) / 60, 0.2) }) })
      this.box(2.4, 2.4, 1.1, crate, [-6.72, 0, -4.9])
    }
    this.tyres(-4.35, -4.3, 5)
    this.barrel(5.5, -4.7, 0x2c5d86)
    this.barrel(6.15, -4.55, 0xe0a01a)
    this.barrel(5.85, -4.05, 0xb0451c)
    // Yuqoridagi sanoat chiroqlari va aylanma mayoqlar.
    const cold = this.glow(0xeaf3ff, 2.3)
    for (const x of [-5.2, -1.2, 5.6]) {
      this.put(new THREE.CylinderGeometry(0.12, 0.46, 0.34, 26, 1, true), this.solid(0x23282c, { rough: 0.45, metal: 0.6, two: true }), [x, 4.15, -3.9])
      this.put(new THREE.CircleGeometry(0.4, 24).rotateX(Math.PI / 2), cold, [x, 4.02, -3.9])
      this.rod(0.015, 2.7, beam, [x, 4.3, -3.9])
      this.flare(0xdcebff, 2.6, 0.45, [x, 3.95, -3.9])
      this.lamp(0xe2eeff, 21, [x, 3.7, -3.6])
    }
    const amber = this.glow(0xff8a12, 2.4)
    for (const x of [-4.42, 4.62]) { this.put(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 16), amber, [x, 4.63, -5.2]); this.flare(0xff8a12, 2.2, 0.6, [x, 4.63, -5]); this.lamp(0xff8a12, 7, [x, 4.4, -4.6]) }
    this.lamp(0xf0f5ff, 12, [0.5, 4.6, 3.2])
    this.floor(19, -5.6, 24, 0.012, this.lit(new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.05, map: this.image(px, px, [2.6, 4.2], concrete) }), { shine: 0.42, sky: 0.5, lamp: 1 }))
    const line = this.solid(0xffffff, { rough: 0.6, map: this.image(256, 64, [22, 1], stripes) })
    this.box(16, 0.006, 0.2, line, [0.6, 0.012, -4.0])
    // Qalin temir supa: qirrasi sariq-qora.
    this.stand((g, w) => {
      plate(g, w, w)
      const R = w / 2
      for (let i = 0; i < 72; i++) { g.fillStyle = i % 2 ? '#15171a' : '#e6a91b'; g.beginPath(); const a = (i * Math.PI) / 36; g.arc(0, 0, R * 0.995, a, a + Math.PI / 36); g.arc(0, 0, R * 0.9, a + Math.PI / 36 + 0.05, a + 0.05, true); g.fill() }
    }, { shine: 0.42, sky: 0.6, lamp: 1 })
    this.weld(this.group)
    this.box(0.08, 3.3, 5.2, roll, [8.56, 0, 0.2])
    this.box(0.12, 0.16, 5.2, warning, [8.54, 0, 0.2])
    this.weld(this.door)
  }

  /** Ikki nuqta orasidagi yumaloq to'sin. */
  private pole(a: number[], b: number[], r: number, m: THREE.Material): void {
    const [p, q] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
    const d = q.clone().sub(p)
    this.put(new THREE.CylinderGeometry(r, r, d.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), m, p.add(q).multiplyScalar(0.5).toArray() as Point)
  }

  /** Uzoq manzara: xonani o'rab turgan aylana devordagi rasm. */
  private horizon(radius: number, high: number, y: number, times: number, paint: Paint): void {
    const { px } = this
    const map = this.image(px * 2, Math.round((px * 2) / 3), [times, 1], (g) => { g.scale(px / 1024, px / 1024); paint(g, 2048, 683) })
    const o = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, high, 64, 1, true), new THREE.MeshBasicMaterial({ map, fog: false, side: THREE.BackSide }))
    o.position.y = y
    o.renderOrder = -4
    this.group.add(o)
  }

  /** O'ng devor va undagi chiqish joyi: ro'parasi ochiq, tik ekranda kamera shu yerdan nariga chiqib turadi. */
  private exit(x: number, high: number, wall: THREE.Material, frame: THREE.Material, beyond: [string, string, string, string] | null): void {
    this.box(0.2, high, 3.1, wall, [x, 0, -4.05])
    this.box(0.2, high, 3.4, wall, [x, 0, 4.6])
    this.box(0.2, high - 3.3, 5.4, wall, [x, 3.3, 0.2])
    for (const z of [-2.4, 2.8]) this.box(0.34, 3.3, 0.24, frame, [x - 0.1, 0, z])
    this.box(0.34, 0.4, 5.44, frame, [x - 0.1, 3.3, 0.2])
    if (!beyond) return
    const [top, low, far, near] = beyond
    const view = new THREE.Mesh(new THREE.PlaneGeometry(16, 7).rotateY(-Math.PI / 2), new THREE.MeshBasicMaterial({ fog: false, map: this.image(16, 256, [1, 1], (g, w, h) => { const f = g.createLinearGradient(0, 0, 0, h); f.addColorStop(0, top); f.addColorStop(0.5, low); f.addColorStop(0.56, far); f.addColorStop(1, near); g.fillStyle = f; g.fillRect(0, 0, w, h) }) }))
    view.position.set(x + 1.8, 1.7, -2)
    this.group.add(view)
  }

  /** Yozuv: nuri atrofga yoyilgan harflar. Shrift hali yuklanmagan bo'lsa, kelgach qayta yoziladi. */
  private sign(text: string, w: number, h: number, color: string, at: Point): void {
    const face = '"Sofia Sans Extra Condensed", "Arial Narrow", sans-serif'
    const write: Paint = (g, W, H) => {
      g.clearRect(0, 0, W, H)
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      let size = 200
      do g.font = `800 ${size}px ${face}`
      while (g.measureText(text).width > W * 0.88 && (size -= 6) > 40)
      g.shadowColor = g.fillStyle = color
      for (const b of [60, 26, 10]) { g.shadowBlur = b; g.fillText(text, W / 2, H / 2) }
      g.shadowBlur = 0
      g.fillStyle = 'rgba(255,255,255,.85)'
      g.fillText(text, W / 2, H / 2)
    }
    const map = this.image(1024, Math.round((1024 * h) / w), [1, 1], write)
    void document.fonts.load(`800 200px ${face}`, text).then(() => {
      const c = map.image as HTMLCanvasElement
      write(c.getContext('2d')!, c.width, c.height)
      map.needsUpdate = true
    }).catch(() => {})
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, fog: false, depthWrite: false }))
    o.position.set(...at)
    o.renderOrder = 3
    this.group.add(o)
  }

  /** Barglar to'dasi: mayda qayrilgan bargchalar. */
  private leaves(at: Point, size: [number, number, number], count: number, leaf: number, colors: number[], seed: number): void {
    const r = random(seed)
    const mats = colors.map((c) => this.solid(c, { rough: 0.8, two: true }))
    for (let i = 0; i < count; i++) {
      const g = new THREE.BufferGeometry()
      const s = leaf * (0.65 + r() * 0.7)
      g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, s * 0.42, s * 0.5, s * 0.12, 0, s * 1.15, 0, 0, 0, 0, 0, s * 1.15, 0, -s * 0.42, s * 0.5, s * 0.12], 3))
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2))
      g.rotateX(r() * 2.4 - 0.4).rotateZ(r() * 3 - 1.5).rotateY(r() * 6.28)
      g.computeVertexNormals()
      const a = r() * 6.28
      const k = Math.sqrt(r())
      this.put(g, mats[Math.floor(r() * mats.length)], [at[0] + Math.cos(a) * k * size[0], at[1] + (r() - 0.5) * size[1], at[2] + Math.sin(a) * k * size[2]])
    }
  }

  private ring(paint: Paint, polish: Polish, glow: number): void {
    this.stand(paint, polish)
    if (glow) this.hoop(this.group, DISC - 0.02, DISC + 0.05, 0.018, this.glow(0x35c8ff, glow, 'main'))
  }

  /** Gʻishtli ustaxona: ko'targich, osilgan dvigatel, balonlar javoni. */
  private workshop(): void {
    const { px } = this
    const brick: Paint = (g, w, h) => {
      const r = random(11)
      g.fillStyle = '#4b443f'
      g.fillRect(0, 0, w, h)
      for (let y = 0; y < 16; y++) for (let x = -1; x < 9; x++) {
        const [a, b, bw, bh] = [(x + (y % 2 ? 0.5 : 0)) * (w / 8) + 3, (y * h) / 16 + 3, w / 8 - 6, h / 16 - 6]
        g.fillStyle = `hsl(${10 + r() * 12} ${26 + r() * 16}% ${22 + r() * 13}%)`
        g.beginPath(); g.roundRect(a, b, bw, bh, 4); g.fill()
        g.fillStyle = 'rgba(255,220,190,.13)'; g.fillRect(a + 2, b, bw - 4, 2.5)
        g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(a + 2, b + bh - 3, bw - 4, 3)
      }
      grain(g, w, h, 9000, 0.22)
      blots(g, w, h, 40, '10,8,7', 0.22, 3)
    }
    const back = this.solid(0xffffff, { rough: 0.92, map: this.image(px, px, [6.5, 3], brick) })
    const side = this.solid(0xffffff, { rough: 0.92, map: this.image(px, px, [7, 3], brick) })
    const [steel, blue, chrome, yellow, red] = [this.solid(0x2b3036, { rough: 0.5, metal: 0.65 }), this.solid(0x1c4f8a, { rough: 0.4, metal: 0.35 }), this.solid(0xb9bec4, { rough: 0.25, metal: 0.95 }), this.solid(0xd9a51d, { rough: 0.45, metal: 0.2 }), this.solid(0xa8241b, { rough: 0.35, metal: 0.4 })]
    this.floor(17, -5.6, 24, 0.012, this.lit(new THREE.MeshStandardMaterial({ roughness: 0.38, metalness: 0.05, map: this.image(px, px, [2.4, 4.4], concrete) }), { shine: 0.4, sky: 0.6, lamp: 1 }))
    this.box(16.6, 4.6, 0.3, back, [0, 0, -5.4])
    this.box(16.6, 0.95, 0.04, this.solid(0x243038, { rough: 0.55 }), [0, 0, -5.23])
    this.box(16.6, 0.05, 0.06, yellow, [0, 0.95, -5.22])
    this.box(0.3, 4.6, 14, side, [-8.2, 0, 1.5])
    const slat = this.solid(0xffffff, { rough: 0.45, metal: 0.5, map: this.image(32, px / 2, [1, 1], slats) })
    this.exit(8.4, 4.6, side, blue, ['#31507e', '#e8b98c', '#6a6157', '#4a453f'])
    this.box(17, 0.1, 14, this.solid(0x15110f), [0, 4.6, 1.5])
    for (const x of [-7.7, -3.9, 3.9, 7.7]) { this.box(0.26, 4.6, 0.05, steel, [x, 0, -5]); this.box(0.05, 4.6, 0.24, steel, [x, 0, -5.12]) }
    this.box(16.4, 0.3, 0.3, steel, [0, 3.75, -4.9])
    // Deraza: tashqarida oqshom.
    const dusk = new THREE.MeshBasicMaterial({ fog: false, map: this.image(256, 256, [1, 1], (g) => { const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#26466f'); f.addColorStop(0.6, '#7d92ae'); f.addColorStop(1, '#e0a878'); g.fillStyle = f; g.fillRect(0, 0, 256, 256); g.fillStyle = '#1f2c3d'; g.beginPath(); g.moveTo(0, 256); for (const [x, y] of [[0, 190], [40, 150], [70, 178], [120, 118], [165, 172], [205, 140], [256, 186], [256, 256]]) g.lineTo(x, y); g.fill() }) })
    this.put(new THREE.PlaneGeometry(2.5, 1.35), dusk, [-5.8, 2.85, -5.2])
    for (let i = 0; i <= 4; i++) this.box(0.05, 1.4, 0.06, steel, [-7.05 + i * 0.625, 2.15, -5.17])
    for (let i = 0; i <= 2; i++) this.box(2.55, 0.05, 0.06, steel, [-5.8, 2.15 + i * 0.675, -5.17])
    // Ikki ustunli ko'targich va dvigatel.
    for (const s of [-1, 1]) {
      const x = s * 2.75
      this.box(0.42, 3.3, 0.36, blue, [x, 0, -3.7])
      this.box(0.6, 0.05, 0.62, steel, [x, 0, -3.7])
      this.box(0.06, 3, 0.38, this.solid(0x0e1012), [x - s * 0.19, 0.15, -3.7])
      this.box(0.5, 0.36, 0.44, yellow, [x, 1.75, -3.7])
      for (const k of [-1, 1]) { this.box(1.15, 0.1, 0.12, yellow, [x - s * 0.62, 1.78, -3.55 + k * 0.28], { y: s * k * 0.32 }); this.put(new THREE.CylinderGeometry(0.09, 0.09, 0.07, 18), this.solid(0x111214), [x - s * 1.12, 1.91, -3.55 + k * 0.46]) }
    }
    this.box(5.9, 0.22, 0.3, blue, [0, 3.3, -3.7])
    const [ex, ey, ez] = [0.86, 1.62, -3.5]
    this.box(1.5, 0.06, 0.8, steel, [ex, ey - 0.06, ez])
    if (!this.model('dvigatel', [ex, ey + 0.015, ez], { scale: 0.95 })) {
      this.box(1, 0.42, 0.62, this.solid(0x565c63, { rough: 0.45, metal: 0.7 }), [ex, ey, ez])
      for (const s of [-1, 1]) {
        this.put(new THREE.BoxGeometry(0.92, 0.2, 0.26).rotateX(s * 0.4), red, [ex, ey + 0.52, ez + s * 0.2])
        for (let i = 0; i < 4; i++) this.put(new THREE.CylinderGeometry(0.035, 0.035, 0.36, 10).rotateX(1.1 * s), chrome, [ex - 0.33 + i * 0.22, ey + 0.24, ez + s * 0.42])
      }
      this.put(new THREE.CylinderGeometry(0.16, 0.16, 0.08, 22).rotateZ(Math.PI / 2), this.solid(0x15171a), [ex + 0.56, ey + 0.2, ez])
    }
    // Balonlar javoni, sandiq, bochkalar.
    const [rubber, rim] = [this.solid(0x15171a, { rough: 0.9 }), this.solid(0x8a8f95, { rough: 0.35, metal: 0.8 })]
    for (const y of [0.35, 1.2, 2.05]) {
      this.box(2.6, 0.05, 0.62, steel, [-5.8, y, -4.7])
      if (y < 2) for (let i = 0; i < 5; i++) {
        if (this.model('shina', [-6.92 + i * 0.5, y + 0.4, -4.68], { tip: Math.PI / 2, turn: 1.45 })) continue
        this.put(new THREE.TorusGeometry(0.26, 0.09, 10, 26).scale(1, 1, 1.15).rotateY(1.45), rubber, [-6.8 + i * 0.5, y + 0.39, -4.68])
        this.put(new THREE.CylinderGeometry(0.19, 0.19, 0.13, 20).rotateX(Math.PI / 2).rotateY(1.45), rim, [-6.8 + i * 0.5, y + 0.39, -4.68])
      }
    }
    for (const x of [-7.1, -4.5]) for (const z of [-4.42, -4.98]) this.box(0.05, 2.1, 0.05, steel, [x, 0, z])
    this.chest(-3.35, -4.75, 0xa8241b)
    this.barrel(3.45, -4.65, 0x2f6b46)
    this.sign('SUMMIT RUSH', 2.15, 0.58, '#ff7a2a', [-2.02, 2.46, -5.17])
    this.lamp(0xff7a2a, 7, [-1, 2.6, -4.6])
    const tube = this.glow(0xf4f8ff, 2.4)
    for (const x of [-3.2, 3.2]) {
      this.box(2.1, 0.07, 0.24, steel, [x, 3.42, -1.6])
      this.box(2, 0.035, 0.07, tube, [x, 3.385, -1.6])
      this.flare(0xdfeaff, 2.1, 0.3, [x, 3.38, -1.6])
      this.lamp(0xe6efff, 11, [x, 3.2, -1.6])
    }
    this.lamp(0x8fb4ff, 5, [-5.8, 2.6, -4.3])
    this.lamp(0xffd9ad, 8, [1, 3, 3.6])
    // Supa: temir, chetida to'q sariq chiziq.
    this.stand((g, w) => {
      plate(g, w, w)
      g.lineWidth = w * 0.02
      g.strokeStyle = '#d4551c'
      g.beginPath(); g.arc(0, 0, w * 0.4725, 0, 7); g.stroke()
    }, { shine: 0.4, sky: 0.6, lamp: 1 })
    this.weld(this.group)
    this.box(0.08, 3.3, 5.2, slat, [8.36, 0, 0.2])
    this.box(0.12, 0.14, 5.2, yellow, [8.34, 0, 0.2])
    this.weld(this.door)
  }

  /** Tungi shahar tomi: orqada minglab deraza chirog'i. */
  private rooftop(): void {
    const { px } = this
    this.horizon(30, 22, 5.4, 3, (g, w, h) => {
      const f = g.createLinearGradient(0, 0, 0, h * 0.72)
      for (const [k, c] of [[0, '#070d22'], [0.45, '#182a55'], [0.75, '#4a3a72'], [0.92, '#a4566a'], [1, '#e08a55']] as const) f.addColorStop(k, c)
      g.fillStyle = f
      g.fillRect(0, 0, w, h)
      const r = random(33)
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.8})`; g.fillRect(r() * w, r() * h * 0.4, 1.6, 1.6) }
      const moon = g.createRadialGradient(w * 0.6, h * 0.2, 0, w * 0.6, h * 0.2, 90)
      moon.addColorStop(0, '#fff6dc'); moon.addColorStop(0.24, '#fff3d0'); moon.addColorStop(0.27, 'rgba(255,240,200,.25)'); moon.addColorStop(1, 'rgba(255,240,200,0)')
      g.fillStyle = moon
      g.fillRect(w * 0.6 - 90, h * 0.2 - 90, 180, 180)
      for (let layer = 0; layer < 4; layer++) {
        let x = -20
        while (x < w) {
          const bw = 34 + r() * 78
          const top = h * (0.4 + layer * 0.085 + r() * 0.24)
          g.fillStyle = ['#3a3560', '#262a4c', '#181d38', '#0d1226'][layer]
          g.fillRect(x, top, bw, h)
          if (r() < 0.25) { g.fillRect(x + bw / 2 - 1.5, top - 34, 3, 34); g.fillStyle = '#ff4a3c'; g.fillRect(x + bw / 2 - 2, top - 36, 4, 4) }
          const lit = 0.3 + r() * 0.35
          const tone = r() < 0.7 ? [38, 95] : [205, 70]
          for (let yy = top + 8; yy < h; yy += 11) for (let xx = x + 5; xx < x + bw - 6; xx += 9) if (r() < lit) { g.fillStyle = `hsla(${tone[0] + r() * 12} ${tone[1]}% ${58 + r() * 24}% / ${0.35 + layer * 0.16})`; g.fillRect(xx, yy, 5, 6) }
          x += bw + r() * 12
        }
      }
    })
    const [stone, cap, metal, dark] = [this.solid(0x5b5f68, { rough: 0.9 }), this.solid(0x3a3e46, { rough: 0.7 }), this.solid(0x8d939b, { rough: 0.45, metal: 0.6 }), this.solid(0x15181d, { rough: 0.6, metal: 0.3 })]
    this.floor(30, -5.6, 24, 0.012, this.lit(new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05, map: this.image(px, px, [4, 4.2], (g, w, h) => { g.fillStyle = '#34373d'; g.fillRect(0, 0, w, h); blots(g, w, h, 90, '0,0,0', 0.3, 3); blots(g, w, h, 60, '190,200,220', 0.1, 9); grain(g, w, h, (w * h) / 40, 0.18) }) }), { shine: 0.5, sky: 0.5, lamp: 1 }))
    // Tom chetidagi devorcha, ostida iliq chiziq.
    this.box(30, 0.85, 0.3, stone, [0, 0, -5.5])
    this.box(30, 0.09, 0.46, cap, [0, 0.85, -5.5])
    this.box(30, 0.035, 0.04, this.glow(0xffb765, 2), [0, 0.8, -5.31])
    // O'ngda pastga tushadigan yo'l: yo'l-yo'l shlagbaum ko'tariladi.
    const warning = this.solid(0xffffff, { rough: 0.55, map: this.image(256, 64, [5, 1], stripes) })
    for (const [z, d] of [[-4.1, 2.5], [4.7, 3.2]]) { this.box(0.3, 0.85, d, stone, [8.8, 0, z]); this.box(0.46, 0.09, d, cap, [8.8, 0.85, z]); this.box(0.04, 0.035, d, this.glow(0xffb765, 2), [8.62, 0.8, z]) }
    this.box(0.42, 1.12, 0.36, this.solid(0xe0a01a, { rough: 0.42, metal: 0.2 }), [7.2, 0, -2.75])
    this.box(0.12, 0.62, 0.12, warning, [7.2, 0, 2.95])
    const arm = new THREE.Group()
    arm.position.set(7.2, 0.94, -2.6)
    this.group.add(arm)
    this.gates.push((k) => { arm.rotation.x = -1.42 * k })
    // Chapda zina xonasi, yozuvlar shu devor ustida o'qiladi.
    this.box(0.3, 3.6, 12, this.solid(0x2b2f37, { rough: 0.85 }), [-7.9, 0, 0.4])
    for (let i = 0; i < 9; i++) this.box(0.04, 0.03, 12, dark, [-7.73, 0.35 + i * 0.4, 0.4])
    this.box(0.5, 0.12, 12.2, cap, [-7.9, 3.6, 0.4])
    // Konditsionerlar va suv baki.
    for (const [x, z] of [[-6.4, -4.6], [5.6, -4.7]]) {
      if (this.model('ventil', [x, 0.012, z], { scale: 0.95 })) continue
      this.box(0.95, 0.72, 0.6, metal, [x, 0.08, z])
      this.put(new THREE.CircleGeometry(0.27, 24), dark, [x - 0.12, 0.45, z + 0.302])
      for (let i = 0; i < 5; i++) this.box(0.52, 0.012, 0.012, metal, [x - 0.12, 0.27 + i * 0.09, z + 0.31])
    }
    this.put(new THREE.CylinderGeometry(0.62, 0.62, 1.05, 24), metal, [3.3, 2.0, -6.6])
    this.put(new THREE.ConeGeometry(0.7, 0.36, 24), dark, [3.3, 2.7, -6.6])
    for (const [a, b] of [[-0.45, -0.3], [0.45, -0.3], [-0.45, 0.3], [0.45, 0.3]]) this.rod(0.035, 1.5, dark, [3.3 + a, 0, -6.6 + b])
    // Reklama taxtasi va chiroq ustunlari.
    this.box(3.3, 1.0, 0.12, dark, [-2.9, 2.0, -6.4])
    for (const x of [-4.1, -1.7]) this.rod(0.05, 2.05, dark, [x, 0, -6.45])
    for (const [w, h, x, y] of [[3.3, 0.04, -2.9, 1.98], [3.3, 0.04, -2.9, 2.98]]) this.box(w, h, 0.05, this.glow(0x35c8ff, 1.5, 'main'), [x, y, -6.33])
    this.sign('SUMMIT RUSH', 2.9, 0.78, '#ff5a8a', [-2.9, 2.49, -6.3])
    this.lamp(0xff6a95, 8, [-2.6, 2.3, -5])
    const bulb = this.glow(0xffe0b0, 2.6)
    for (const x of [-4.9, 3.1]) {
      this.rod(0.045, 3.05, dark, [x, 0, -5.0])
      this.pole([x, 3.02, -5], [x + (x < 0 ? 0.65 : -0.65), 3.2, -4.6], 0.03, dark)
      this.put(new THREE.SphereGeometry(0.12, 16, 12), bulb, [x + (x < 0 ? 0.65 : -0.65), 3.1, -4.6])
      this.flare(0xffd9a0, 2.4, 0.55, [x + (x < 0 ? 0.65 : -0.65), 3.1, -4.6])
      this.lamp(0xffd9a0, 19, [x + (x < 0 ? 0.7 : -0.7), 2.9, -4.2])
    }
    this.lamp(0xbfd2ff, 11, [1, 4.2, 3.6])
    this.lamp(0xffc88a, 6, [-6.6, 2.4, 1])
    this.ring((g, w) => {
      const R = w / 2
      g.fillStyle = '#2c2f35'
      g.fillRect(0, 0, w, w)
      blots(g, w, w, 60, '0,0,0', 0.3, 3)
      grain(g, w, w, (w * w) / 40, 0.2)
      g.translate(R, R)
      g.strokeStyle = '#e8e6df'
      g.lineWidth = w * 0.012
      g.beginPath(); g.arc(0, 0, R * 0.9, 0, 7); g.stroke()
      g.setLineDash([w * 0.035, w * 0.03])
      g.beginPath(); g.arc(0, 0, R * 0.62, 0, 7); g.stroke()
      g.setLineDash([])
      for (let i = 0; i < 4; i++) { g.save(); g.rotate((i * Math.PI) / 2); g.fillStyle = '#f0b429'; g.beginPath(); g.moveTo(R * 0.84, 0); g.lineTo(R * 0.72, R * 0.06); g.lineTo(R * 0.72, -R * 0.06); g.fill(); g.restore() }
    }, { shine: 0.46, sky: 0.5, lamp: 1 }, 1.5)
    this.weld(this.group)
    this.box(0.07, 0.14, 5.5, this.solid(0xe9e6df, { rough: 0.5 }), [0, 0, 2.75])
    for (let i = 0; i < 5; i++) this.box(0.076, 0.146, 0.5, this.solid(0xc92a1e, { rough: 0.5 }), [0, -0.003, 0.7 + i * 1.02])
    this.weld(arm)
  }

  /** O'zbek hovlisi: naqshli ustunlar, uzum so'risi, tapchan, koshinli supa. */
  private courtyard(): void {
    const { px } = this
    this.horizon(26, 20, 6.6, 3, (g, w, h) => {
      const f = g.createLinearGradient(0, 0, 0, h * 0.8)
      for (const [k, c] of [[0, '#27406f'], [0.45, '#5d6f9e'], [0.72, '#c58f86'], [0.9, '#f0b070'], [1, '#f6cc8a']] as const) f.addColorStop(k, c)
      g.fillStyle = f
      g.fillRect(0, 0, w, h)
      const r = random(5)
      for (let layer = 0; layer < 2; layer++) { g.fillStyle = ['#8a7a94', '#5f5876'][layer]; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 14) g.lineTo(x, h * (0.5 + layer * 0.08) - h * 0.1 * Math.abs(Math.sin(x * 0.004 + layer * 2) + 0.5 * Math.sin(x * 0.011 + layer)) + r() * 5); g.lineTo(w, h); g.fill() }
      // Terak va gumbazlar soyasi.
      for (let i = 0; i < 34; i++) { const [x, s] = [r() * w, 0.7 + r() * 0.6]; g.fillStyle = `hsl(${100 + r() * 30} 22% ${15 + r() * 8}%)`; g.beginPath(); g.ellipse(x, h * 0.68, 12 * s, 105 * s, 0, 0, 7); g.fill() }
      for (const [x, s] of [[w * 0.36, 1], [w * 0.63, 0.8]]) {
        g.fillStyle = '#8a6d5a'; g.fillRect(x - 62 * s, h * 0.6, 124 * s, h)
        const d = g.createLinearGradient(x - 55 * s, 0, x + 55 * s, 0); d.addColorStop(0, '#2f8f99'); d.addColorStop(0.35, '#6fd0cf'); d.addColorStop(1, '#1d5f70'); g.fillStyle = d
        g.beginPath(); g.moveTo(x - 54 * s, h * 0.6); g.bezierCurveTo(x - 66 * s, h * 0.6 - 62 * s, x - 22 * s, h * 0.6 - 98 * s, x, h * 0.6 - 120 * s); g.bezierCurveTo(x + 22 * s, h * 0.6 - 98 * s, x + 66 * s, h * 0.6 - 62 * s, x + 54 * s, h * 0.6); g.fill()
      }
    })
    /** Sakkiz qirrali yulduzlardan naqsh. */
    const girih = (g: CanvasRenderingContext2D, x: number, y: number, s: number, a: string, b: string, c: string) => {
      g.fillStyle = a; g.fillRect(x, y, s, s)
      g.save(); g.translate(x + s / 2, y + s / 2)
      g.fillStyle = b; for (const t of [0, Math.PI / 4]) { g.save(); g.rotate(t); g.fillRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64); g.restore() }
      g.fillStyle = c; for (const t of [0, Math.PI / 4]) { g.save(); g.rotate(t); g.fillRect(-s * 0.18, -s * 0.18, s * 0.36, s * 0.36); g.restore() }
      g.fillStyle = b; g.beginPath(); g.arc(0, 0, s * 0.09, 0, 7); g.fill()
      g.restore()
      g.fillStyle = c; for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { g.save(); g.translate(x + u * s, y + v * s); g.rotate(Math.PI / 4); g.fillRect(-s * 0.09, -s * 0.09, s * 0.18, s * 0.18); g.restore() }
    }
    const clay: Paint = (g, w, h) => { g.fillStyle = '#c9a57c'; g.fillRect(0, 0, w, h); blots(g, w, h, 90, '90,58,32', 0.2, 5); blots(g, w, h, 60, '255,236,206', 0.2, 12); grain(g, w, h, (w * h) / 50, 0.14) }
    const wall = this.solid(0xffffff, { rough: 0.95, map: this.image(px * 2, px / 2, [1, 1], (g, w, h) => {
      clay(g, w, h)
      const n = 11
      for (let i = 0; i < n; i++) {
        const [x, bw] = [((i + 0.5) * w) / n, w / n * 0.62]
        const [bottom, spring, top] = [h * 0.86, h * 0.5, h * 0.24]
        const arch = (k: number) => { const q = (bw / 2) * k; g.beginPath(); g.moveTo(x - q, bottom); g.lineTo(x - q, spring); g.quadraticCurveTo(x - q, h * 0.33, x, top - (k - 1) * 40); g.quadraticCurveTo(x + q, h * 0.33, x + q, spring); g.lineTo(x + q, bottom); g.closePath() }
        g.fillStyle = '#1f7f8c'; arch(1.16); g.fill()
        g.strokeStyle = '#f0d9a8'; g.lineWidth = 3; arch(1.16); g.stroke()
        const f = g.createLinearGradient(x - bw / 2, 0, x + bw / 2, 0); f.addColorStop(0, '#6f4f33'); f.addColorStop(0.3, '#a27c55'); f.addColorStop(1, '#b98f63'); g.fillStyle = f; arch(1); g.fill()
      }
      const s = h * 0.13
      for (let x = 0; x < w; x += s) girih(g, x, h * 0.03, s, '#164f86', '#2aa3ac', '#f2e4c0')
      g.fillStyle = '#f0d9a8'; g.fillRect(0, h * 0.018, w, 5); g.fillRect(0, h * 0.165, w, 5)
    }) })
    this.box(17.5, 2.75, 0.3, wall, [0.2, 0, -5.6])
    const tile = this.solid(0x1c6f86, { rough: 0.35, metal: 0.1 })
    this.box(17.7, 0.14, 0.5, tile, [0.2, 2.75, -5.6])
    // Chap devor: yozuvlar ostida, to'qroq loy suvoq.
    this.box(0.3, 3.4, 13, this.solid(0x8f6a49, { rough: 0.95, map: this.image(px / 2, px / 2, [5, 1.3], clay) }), [-7.9, 0, 0.7])
    this.box(0.5, 0.14, 13.2, tile, [-7.9, 3.4, 0.7])
    this.floor(24, -5.8, 24, 0.012, this.lit(new THREE.MeshStandardMaterial({ roughness: 0.6, map: this.image(px, px, [7, 8.6], (g, w, h) => {
      const r = random(2)
      g.fillStyle = '#6d5138'; g.fillRect(0, 0, w, h)
      const s = w / 8
      for (let y = -1; y < 9; y++) for (let x = -1; x < 9; x++) {
        const flat = (x + y) % 2 === 0
        g.fillStyle = `hsl(${22 + r() * 9} ${30 + r() * 12}% ${40 + r() * 11}%)`
        if (flat) for (const k of [0, 0.5]) g.fillRect(x * s + 2, (y + k) * s + 2, s - 4, s / 2 - 4)
        else for (const k of [0, 0.5]) g.fillRect((x + k) * s + 2, y * s + 2, s / 2 - 4, s - 4)
      }
      blots(g, w, h, 50, '40,24,12', 0.18, 7)
      grain(g, w, h, (w * h) / 60, 0.14)
    }) }), { shine: 0.2, sky: 0.5, lamp: 1 }))
    // O'ngda ikki tavaqali naqshli darvoza: ko'chaga ochiladi.
    this.exit(8.6, 4, this.solid(0xc09a70, { rough: 0.95, map: this.image(px / 2, px / 2, [2, 1.3], clay) }), tile, null)
    this.box(0.5, 0.14, 12, tile, [8.6, 4, 0.3])
    // Ayvon: naqshli yog'och ustunlar va to'sin.
    const wood = this.solid(0xffffff, { rough: 0.7, map: this.image(px / 2, px / 2, [1, 1], planks(22, 22, 3)) })
    const carved = this.solid(0xffffff, { rough: 0.7, map: this.image(px, px / 8, [6, 1], (g, w, h) => { planks(22, 24, 2)(g, w, h); for (let x = 0; x < w; x += h) { g.strokeStyle = '#2d1808'; g.lineWidth = 3; g.beginPath(); g.arc(x + h / 2, h / 2, h * 0.33, 0, 7); g.stroke(); for (let k = 0; k < 8; k++) { g.beginPath(); g.ellipse(x + h / 2 + Math.cos(k * 0.785) * h * 0.17, h / 2 + Math.sin(k * 0.785) * h * 0.17, h * 0.13, h * 0.05, k * 0.785, 0, 7); g.stroke() } } }) })
    const column = [[0.2, 0], [0.2, 0.18], [0.13, 0.22], [0.1, 0.34], [0.17, 0.52], [0.18, 0.66], [0.12, 0.86], [0.1, 1], [0.095, 1.9], [0.085, 2.35], [0.12, 2.42], [0.09, 2.5], [0.2, 2.72], [0.22, 2.85]].map(([x, y]) => new THREE.Vector2(x, y))
    for (const x of [-5.6, -2.45, 0.75, 3.95]) this.put(new THREE.LatheGeometry(column, 20), wood, [x, 0, -4.2])
    this.box(13.5, 0.3, 0.34, carved, [-0.8, 2.85, -4.2])
    // Uzum so'risi: to'sinlar, barglar va g'ujumlar.
    for (let i = 0; i < 6; i++) this.box(0.1, 0.12, 3.4, wood, [-5.8 + i * 2.05, 3.16, -2.7])
    for (let i = 0; i < 4; i++) this.box(13, 0.06, 0.08, wood, [-0.8, 3.28, -4 + i * 0.85])
    const r = random(19)
    for (let i = 0; i < 15; i++) this.leaves([-6.2 + i * 0.78, 3.12 + r() * 0.16, -4.3 + r() * 1.6], [0.62, 0.5, 0.6], 62, 0.24, [0x3c6b26, 0x55852f, 0x2c5220, 0x6d9436], 100 + i * 7)
    const grape = [this.solid(0x4a2457, { rough: 0.35 }), this.solid(0x6d3a74, { rough: 0.35 }), this.solid(0x9fb348, { rough: 0.35 })]
    for (let i = 0; i < 11; i++) { const [x, z, m] = [-5.6 + i * 0.95 + r() * 0.3, -4 + r() * 0.9, grape[i % 3]]; for (let k = 0; k < 20; k++) { const d = (k / 20) * 0.3; const a = k * 2.4; const q = 0.085 * (1 - k / 24); this.put(new THREE.SphereGeometry(0.034, 7, 6), m, [x + Math.cos(a) * q, 2.86 - d, z + Math.sin(a) * q]) } }
    // Tapchan: ko'rpacha, xontaxta, choynak.
    const [tx, tz] = [2.55, -4.75]
    if (!this.model('tapchan', [tx, 0.012, tz])) {
      const quilt = this.solid(0xffffff, { rough: 0.9, map: this.image(512, 256, [1, 1], (g, w, h) => { const c = ['#a3182c', '#e2a72c', '#1d6f7c', '#f2e6cf', '#5a2070']; for (let x = 0; x < w; x += 8) { const k = Math.floor(x / 64) % c.length; for (let y = 0; y < h; y += 8) { const z = Math.abs(((y + Math.abs((x % 64) - 32) * 1.6) % 96) - 48) / 48; g.fillStyle = z < 0.4 ? c[k] : z < 0.62 ? c[(k + 3) % 5] : c[(k + 1) % 5]; g.fillRect(x, y, 8, 8) } } }) })
      this.box(2.3, 0.12, 1.35, carved, [tx, 0.42, tz])
      for (const x of [-1.08, 1.08]) for (const z of [-0.6, 0.6]) this.box(0.1, 0.44, 0.1, wood, [tx + x, 0, tz + z])
      this.box(2.16, 0.09, 1.22, quilt, [tx, 0.54, tz])
      this.box(2.3, 0.07, 0.06, wood, [tx, 1.02, tz - 0.64])
      for (let i = 0; i < 9; i++) this.box(0.045, 0.44, 0.045, wood, [tx - 1.08 + i * 0.27, 0.58, tz - 0.64])
      for (const [x, c] of [[-0.66, 0xa3182c], [0.06, 0x1d6f7c], [0.72, 0xe2a72c]]) this.put(new THREE.SphereGeometry(0.24, 14, 10).scale(1.15, 0.75, 0.5), this.solid(c, { rough: 0.9 }), [tx + x, 0.84, tz - 0.48])
      this.box(0.62, 0.05, 0.44, wood, [tx - 0.1, 0.82, tz + 0.14])
      const china = this.solid(0x1d4fa0, { rough: 0.2 })
      this.put(new THREE.SphereGeometry(0.095, 16, 12), china, [tx - 0.18, 0.96, tz + 0.12])
      this.put(new THREE.ConeGeometry(0.03, 0.1, 10).rotateZ(-0.9), china, [tx - 0.07, 0.98, tz + 0.12])
      for (const x of [0.06, 0.18]) this.put(new THREE.CylinderGeometry(0.05, 0.03, 0.045, 14), this.solid(0xf2efe6, { rough: 0.25 }), [tx + x, 0.89, tz + 0.2])
    }
    // Xumcha va gullar.
    for (const [x, z, s] of [[-6.5, -4.3, 1.1], [-5.95, -3.9, 0.75], [1.05, -5.0, 0.8]]) {
      if (!this.model('koza', [x, 0.012, z], { scale: 0.84 * s, turn: x }))
        this.put(new THREE.LatheGeometry([[0.14, 0], [0.26, 0.16], [0.3, 0.34], [0.22, 0.54], [0.16, 0.6], [0.2, 0.68]].map(([a, b]) => new THREE.Vector2(a * s, b * s)), 20), this.solid(0xa2582f, { rough: 0.85, two: true }), [x, 0, z])
      this.leaves([x, 0.92 * s, z], [0.3 * s, 0.4 * s, 0.3 * s], 80, 0.2 * s, [0x3c7a34, 0x57964a, 0xd8324a, 0xe85b77], 60 + Math.round(x * 4))
    }
    // Osma fonuslar.
    const flame = this.glow(0xffc56e, 2.5)
    for (const x of [-4.1, -0.85, 2.35]) {
      this.rod(0.008, 0.62, this.solid(0x15100c), [x, 2.55, -3.6])
      this.put(new THREE.CylinderGeometry(0.1, 0.07, 0.2, 8), flame, [x, 2.44, -3.6])
      this.put(new THREE.ConeGeometry(0.15, 0.12, 8), tile, [x, 2.6, -3.6])
      this.put(new THREE.CylinderGeometry(0.11, 0.11, 0.025, 8), tile, [x, 2.33, -3.6])
      this.flare(0xffb964, 1.7, 0.6, [x, 2.44, -3.6])
      this.lamp(0xffb964, 14, [x, 2.3, -3.3])
    }
    this.lamp(0xffd2a0, 16, [0.5, 3.6, 3.4])
    this.lamp(0xffb070, 6, [-6.4, 2.4, 0.6])
    // Koshinli supa.
    this.ring((g, w) => {
      const R = w / 2
      g.fillStyle = '#17608f'
      g.fillRect(0, 0, w, w)
      g.translate(R, R)
      const star = (n: number, a: number, b: number, c: string, turn = 0) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < n * 2; i++) { const [t, q] = [turn + (i * Math.PI) / n, i % 2 ? b : a]; g.lineTo(Math.cos(t) * q * R, Math.sin(t) * q * R) } g.closePath(); g.fill(); g.strokeStyle = '#f2e4c0'; g.lineWidth = w * 0.003; g.stroke() }
      star(24, 0.86, 0.72, '#2aa3ac')
      star(12, 0.76, 0.5, '#0f3f6e', 0.13)
      star(12, 0.62, 0.42, '#3fbdbb')
      star(8, 0.46, 0.3, '#f0cf7e', 0.2)
      star(8, 0.36, 0.2, '#17608f')
      star(8, 0.18, 0.09, '#f2e4c0', 0.2)
      for (const [at, t, c] of [[0.99, 0.022, '#c79a45'], [0.93, 0.05, '#0f3f6e'], [0.88, 0.008, '#f2e4c0']] as const) { g.strokeStyle = c; g.lineWidth = w * t; g.beginPath(); g.arc(0, 0, R * at, 0, 7); g.stroke() }
      for (let i = 0; i < 60; i++) { const a = (i * Math.PI) / 30; g.save(); g.rotate(a); g.translate(R * 0.93, 0); g.rotate(Math.PI / 4); g.fillStyle = i % 2 ? '#f0cf7e' : '#3fbdbb'; g.fillRect(-w * 0.009, -w * 0.009, w * 0.018, w * 0.018); g.restore() }
      g.setTransform(1, 0, 0, 1, 0, 0)
      blots(g, w, w, 40, '10,16,24', 0.16, 5)
    }, { shine: 0.34, sky: 0.5, lamp: 1 }, 0)
    this.weld(this.group)
    const brass = this.solid(0xc79a45, { rough: 0.3, metal: 0.85 })
    for (const s of [1, -1]) {
      const leaf = new THREE.Group()
      leaf.position.set(8.5, 0, 0.2 - s * 2.6)
      this.box(0.1, 3.24, 2.58, wood, [0, 0, s * 1.3])
      for (const y of [0.12, 1.5, 2.86]) this.box(0.15, 0.24, 2.58, carved, [0, y, s * 1.3])
      for (const z of [0.14, 1.3, 2.46]) this.box(0.14, 3.24, 0.18, wood, [0, 0, s * z])
      for (const y of [0.24, 1.62, 2.98]) for (let i = 0; i < 7; i++) this.put(new THREE.SphereGeometry(0.035, 8, 6), brass, [-0.08, y, s * (0.3 + i * 0.33)])
      this.put(new THREE.TorusGeometry(0.11, 0.018, 8, 20).rotateY(Math.PI / 2), brass, [-0.12, 1.28, s * 2.3])
      this.weld(leaf)
      this.group.add(leaf)
      this.gates.push((k) => { leaf.rotation.y = s * 1.35 * k })
    }
  }
}
