import { caliperOf, FACTORY, helmetOf, inkOf, lampsOf, neonOf, paintOf, plateOf, rimOf, sizeOf, smokeOf, stanceOf, tintOf, wheelsOf, type CarKey, type CarSpec, type Paint, type Style, type Tone } from '@sr/content'
import * as THREE from 'three'
import { badges, badgeTexture, capDisc, scriptTexture } from './car/badge.ts'
import { decalTexture } from './car/decal.ts'
import type { Footprint } from './car/contact.ts'
import type { Part } from './car/decode.ts'
import type { Fit } from './car/fit.ts'
import { modelOf } from './car/model.ts'
import { panelMap } from './car/panels.ts'
import { applyStrips, decorate, refinish, type StripLights } from './car/strips.ts'
import { fitParts, nozzle, REPLACED, shapeKey, type Stuff } from './car/tuning.ts'
import { doppiTexture, letterRing, picture } from './car/pictures.ts'
import { takeWipers, Wipers } from './car/wipers.ts'
import { rotorTexture, wheelParts } from './car/wheels.ts'

const TAU = Math.PI * 2
const { lerp } = THREE.MathUtils

/** Shu qatlam faqat asosiy kamerada chiziladi. */
export const INSIDE = 1

export interface CarModel {
  root: THREE.Group
  body: THREE.Group
  front: THREE.Group
  rear: THREE.Group
  /** G'ildirak bilan yurib, aylanmaydigan qism (tormoz tutqichi). */
  frontHub: THREE.Group
  rearHub: THREE.Group
  /** Old g'ildiraklar: rul burchagi va aylanishi, rad. */
  steer(turn: number, spin: number): void
  head: THREE.Object3D
  /** Haydovchi gavdasi va boshi: garajdagi mashina bo'sh turadi, dubulg'a tanlansa haydovchi o'tiradi. */
  crew: THREE.Object3D[]
  capped: boolean
  /** Aks chiziqlarining garajdagi tezligi. */
  strip: number
  /** Yarim uzunlik: garaj kamerasi shunga moslanadi. */
  half: number
  /** Tagidagi soya shakli. */
  foot: Footprint
  /** Egzoz og'zi, kuzov koordinatasida: turbo olovi shu yerdan chiqadi. z = 0 — bitta, manfiy — faqat chapda. */
  pipe: [x: number, y: number, z: number]
  /** Bo'yoq rangi: neon salonning chiroqlari shunga moslanadi. */
  tone: THREE.Color
  /** Tormoz tutqichi va diskning rangi: salondagi bir nechta chiroq shu rangda yonadi. */
  trims: THREE.Color[]
  headLamp: THREE.MeshStandardMaterial
  /** O'ng (kameraga yaqin) faraning o'rtasi, kuzov koordinatasida. Chapdagisi — ko'zgu aksi. */
  lamp: THREE.Vector3
  /** Haydovchi ko'zidan qaralganda ko'rinmaydigan qismlar (oyna, o'rindiq, ichki devorlar). */
  shell: THREE.Object3D[]
  /** Butun kuzovning yaxlit shakli: tomchi qayerga urilishi shundan topiladi. */
  shape: THREE.BufferGeometry
  /** Salondan qaralganda kuzovning oyna ramkalari olib turiladi: aks holda tashqi hoshiyalar ko'z oldida osilib qoladi. */
  hollow(on: boolean): void
  fit: Fit
  /** Old oyna supurgilari. */
  wipers: Wipers
  tailLamp: THREE.MeshStandardMaterial
  /** Neon rangi; null — neonsiz. Kamalak neon rangini View har kadrda almashtiradi. */
  neon: THREE.Color | null
  rainbow: boolean
  /** Noyob neon: rangi shu ikkalasi orasida sekin almashadi. */
  wave: [THREE.Color, THREE.Color] | null
  /** Kuzov o'qlarga nisbatan shuncha metr baland yoki past ko'rinadi. */
  lift: number
  /** G'ildirak tutuni rangi; null — oddiy chang. */
  smoke: THREE.Color | [THREE.Color, THREE.Color] | 'rainbow' | null
  /** Rang, naqsh, oyna, chiroq va neonni almashtiradi. Kuzov detali yoki disk o'zgarsa, mashina qayta quriladi (buildKey). */
  dress(style: Style): void
  /** Poldagi aks uchun materiallarni almashtiradi: true — aks, false — mashinaning o'zi. */
  reflect(on: boolean): void
  dispose(): void
}

/**
 * Har materialning aks uchun nusxasi. Bitta material ikki xil yorug'likdagi sahnada chizilsa,
 * Three.js uning dasturini kadrda ikki marta qayta tanlaydi — telefonda vaqtning uchdan biri shunga ketardi.
 */
function twins(root: THREE.Object3D): { reflect(on: boolean): void; dispose(): void } {
  const pairs = new Map<THREE.Material, THREE.Material>()
  const meshes: { mesh: THREE.Mesh; own: THREE.Material; twin: THREE.Material }[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh) || Array.isArray(o.material)) return
    const own = o.material as THREE.Material
    let twin = pairs.get(own)
    if (!twin) {
      twin = own.clone()
      twin.onBeforeCompile = own.onBeforeCompile
      twin.customProgramCacheKey = own.customProgramCacheKey
      // Rang bitta: tuningda almashsa, aksda ham almashadi.
      if (own instanceof THREE.MeshStandardMaterial) Object.assign(twin, { color: own.color, emissive: own.emissive })
      else if (own instanceof THREE.MeshBasicMaterial) Object.assign(twin, { color: own.color })
      pairs.set(own, twin)
    }
    meshes.push({ mesh: o, own, twin })
  })
  return {
    reflect(on) {
      for (const m of meshes) m.mesh.material = on ? m.twin : m.own
      // Tormoz chirog'i va faralar yorqinligi yurish paytida o'zgaradi.
      if (on) for (const [own, twin] of pairs) {
        twin.visible = own.visible
        twin.opacity = own.opacity
        if (own instanceof THREE.MeshStandardMaterial) Object.assign(twin, { emissiveIntensity: own.emissiveIntensity, roughness: own.roughness, metalness: own.metalness })
      }
    },
    dispose() { for (const m of pairs.values()) m.dispose() },
  }
}

/** Yarim bo'laklarni ko'zgu nusxasi bilan bitta geometriyaga birlashtiradi. */
export function mirrored(parts: Part[]): THREE.BufferGeometry {
  const sum = (f: (p: Part) => number) => parts.reduce((n, p) => n + f(p) * (p.only ? 1 : 2), 0)
  const pos = new Float32Array(sum((p) => p.pos.length))
  const nor = new Float32Array(pos.length)
  const index = new Uint32Array(sum((p) => p.index.length))
  let base = 0
  let at = 0
  for (const side of [1, -1])
    for (const p of parts) {
      if (p.only && p.only !== side) continue
      pos.set(p.pos, base * 3)
      nor.set(p.nor, base * 3)
      if (side < 0) for (let i = base * 3 + 2; i < base * 3 + p.pos.length; i += 3) { pos[i] = -pos[i]; nor[i] = -nor[i] }
      for (let i = 0; i < p.index.length; i += 3) {
        index[at++] = base + p.index[i]
        index[at++] = base + p.index[i + (side > 0 ? 1 : 2)]
        index[at++] = base + p.index[i + (side > 0 ? 2 : 1)]
      }
      base += p.pos.length / 3
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

export function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const sum = (f: (g: THREE.BufferGeometry) => number) => list.reduce((n, g) => n + f(g), 0)
  const count = sum((g) => g.attributes.position.count)
  const pos = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const uv = list.every((g) => g.attributes.uv) ? new Float32Array(count * 2) : null
  const index = new Uint32Array(sum((g) => g.index?.count ?? g.attributes.position.count))
  let base = 0
  let at = 0
  for (const g of list) {
    pos.set(g.attributes.position.array, base * 3)
    nor.set(g.attributes.normal.array, base * 3)
    uv?.set(g.attributes.uv.array, base * 2)
    const n = g.index?.count ?? g.attributes.position.count
    for (let i = 0; i < n; i++) index[at++] = base + (g.index ? g.index.array[i] : i)
    base += g.attributes.position.count
    g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Bir materialdagi qo'zg'almas bo'laklarni bitta chizishga birlashtiradi (telefon uchun muhim). */
function bake(group: THREE.Group, material: { hidden: Set<THREE.Material> }): void {
  group.updateMatrixWorld(true)
  const sets = new Map<THREE.Material, THREE.Mesh[]>()
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) sets.set(o.material, [...(sets.get(o.material) ?? []), o])
  })
  const toGroup = group.matrixWorld.clone().invert()
  group.clear()
  for (const [m, parts] of sets) {
    const one = new THREE.Mesh(merge(parts.map((o) => o.geometry.clone().applyMatrix4(toGroup.clone().multiply(o.matrixWorld)))), m)
    one.castShadow = parts.some((o) => o.castShadow)
    one.renderOrder = parts[0].renderOrder
    // Pol aksida ko'rinmaydigan ichki qismlar ikkinchi kameraga chizilmaydi.
    if (material.hidden.has(m)) one.layers.set(INSIDE)
    group.add(one)
  }
}

/** Panjara naqshi: takrorlanadigan kichik rasm. */
type Weave = 'hex' | 'slat' | 'bar'
const patterns = new Map<Weave, THREE.Texture>()
function pattern(fill: Weave): THREE.Texture {
  let t = patterns.get(fill)
  if (t) return t
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = '#050506'
  g.fillRect(0, 0, 128, 128)
  if (fill === 'hex') {
    g.strokeStyle = '#4b5056'
    g.lineWidth = 9
    // Bitta takrorda ikki ustun asalari uyasi.
    for (const [x, y] of [[0, 0], [128, 0], [0, 128], [128, 128], [64, 64], [0, 64], [128, 64], [64, 0], [64, 128]].filter(([x, y]) => (x / 64 + y / 64) % 2 === 0)) {
      g.beginPath()
      for (let i = 0; i <= 6; i++) g.lineTo(x + Math.cos((i * Math.PI) / 3) * 43, y + Math.sin((i * Math.PI) / 3) * 37)
      g.stroke()
    }
  } else {
    const across = fill === 'slat'
    for (let i = 0; i < 128; i++) {
      const v = Math.max(0, Math.sin((i / 128) * Math.PI * 2)) ** 0.6
      g.fillStyle = `rgb(${10 + v * 165},${11 + v * 168},${12 + v * 172})`
      across ? g.fillRect(0, i, 128, 1) : g.fillRect(i, 0, 1, 128)
    }
  }
  t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  patterns.set(fill, t)
  return t
}

function planar(g: THREE.BufferGeometry, view: string, size: number): THREE.BufferGeometry {
  const p = g.attributes.position
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (view === 'front' || view === 'rear' ? p.getZ(i) : p.getX(i)) / size
    uv[i * 2 + 1] = (view === 'top' ? p.getZ(i) : p.getY(i)) / size
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/** Gardish radiusi tuningda o'zgaradi, lekin shinadan chiqib ketmaydi. */
export const rimRadius = (tyre: number, fit: Fit, k = 1) => Math.min(tyre - 0.045, fit.meta.wheels.rim * k)

/** Zavod tonirovkasi. Aks yumshoq: tiniq chiziq oyna ustunlarida uzilib, oynada oq yamoq bo'lib ko'rinardi. */
const TINT = { opacity: 0.91, look: { coat: 0.7, base: 0, sharp: 0.11, broad: 0.1, sky: 0.3 } }

/** Shakli bir xil mashinalar bitta modelni ishlatadi: rang almashganda qayta qurilmaydi. */
export const buildKey = (key: CarKey, style: Style) => `${key}/${shapeKey(style)}`

/** Bo'yoq turlari: rang ustidagi lak qanday yaltiraydi. */
const FINISH: Record<Paint['finish'], { metal: number; rough: number; coat: number; base: number; sharp: number; flake: number; sky: number; clear: number }> = {
  gloss: { metal: 0.05, rough: 0.42, coat: 2.3, base: 0.75, sharp: 0.02, flake: 0, sky: 1, clear: 0.04 },
  metal: { metal: 0.55, rough: 0.42, coat: 2.3, base: 0.75, sharp: 0.022, flake: 0.5, sky: 1, clear: 0.04 },
  matte: { metal: 0.1, rough: 0.78, coat: 0.75, base: 2.1, sharp: 0.5, flake: 0, sky: 0.22, clear: 0.7 },
  pearl: { metal: 0.45, rough: 0.4, coat: 2.4, base: 0.8, sharp: 0.02, flake: 0.35, sky: 1, clear: 0.04 },
  chrome: { metal: 0.62, rough: 0.2, coat: 2.9, base: 0.3, sharp: 0.007, flake: 0, sky: 1.7, clear: 0.02 },
  stars: { metal: 0.5, rough: 0.4, coat: 2.5, base: 1.15, sharp: 0.018, flake: 1.3, sky: 1, clear: 0.03 },
}

const pair = (t: Tone | null): [THREE.Color, THREE.Color] | null => (t?.to === undefined ? null : [new THREE.Color(t.color), new THREE.Color(t.to)])

/** Asosiy faraning o'rtasi: soddalashtirilgan kuzovda u alohida bo'lak, past chiroq chiziqlari unga kirmaydi. */
function lampCentre(parts: Part[], fit: Fit): THREE.Vector3 {
  const sum = new THREE.Vector3()
  const [a, b, c, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  let all = 0
  for (const p of parts) if (p.group === 'lod' && p.material === 'head') for (let i = 0; i < p.index.length; i += 3) {
    a.fromArray(p.pos, p.index[i] * 3); b.fromArray(p.pos, p.index[i + 1] * 3); c.fromArray(p.pos, p.index[i + 2] * 3)
    const area = n.subVectors(b, a).cross(c.clone().sub(a)).length()
    sum.addScaledVector(a.add(b).add(c), area / 3)
    all += area
  }
  return all ? sum.divideScalar(all) : new THREE.Vector3(fit.nose - 0.15, 0.35, 0.6)
}

/** Blender modelidan mashina yig'adi: o'qlar va g'ildirak fizikadan, bezagi — tuningdan. Model avval yuklangan bo'lishi kerak. */
export function createCar(key: CarKey, car: CarSpec, lights: StripLights, detail: number, style: Style = FACTORY): CarModel {
  const model3 = modelOf(key)
  if (!model3) throw new Error(`Model hali yuklanmagan: ${key}`)
  const { fit } = model3
  const { parts: pieces, line: screenLine } = takeWipers(model3.parts, fit)
  const { meta, axles } = fit
  const look = { flake: 0, sharp: 0.02, ...meta.paint }
  const picked = wheelsOf(style)
  const wheels = { rim: rimRadius(car.wheel.radius, fit, sizeOf(style)?.k), width: meta.wheels.width, dark: meta.wheels.dark }
  const { tyre: sort } = style
  if (sort === 'silliq' || sort === 'dala') wheels.width += 0.026
  if (Math.abs(car.axle.front - axles[0]) + Math.abs(car.axle.rear - axles[1]) > 1e-6) throw new Error(`Kuzov va fizika oʻqlari mos emas: ${key}`)
  const owned: { dispose(): void }[] = []
  const own = <T extends THREE.Material>(m: T): T => { owned.push(m); return m }
  const gaps = panelMap(meta)
  owned.push(gaps)
  const linear = (c: readonly [number, number, number]) => new THREE.Color().setRGB(...c, THREE.LinearSRGBColorSpace)
  const color = linear(look.color)
  const lacquer = (c: THREE.Color, l: { metal: number; sharp: number; flake: number }) => own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: c, metalness: l.metal, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.035, envMapIntensity: 0.9,
  }), lights, { coat: 2.3, base: 0.75, sharp: l.sharp, broad: 0.5, flake: l.flake || 0.001, gaps, sky: 1 }))
  const paint = lacquer(color, look)
  // Kamar labi ingichka: donador bo'yoq unda miltillaydi, shuning uchun sokinroq pardoz.
  const lip = own(applyStrips(new THREE.MeshStandardMaterial({ color: color.clone().multiplyScalar(0.42), roughness: 0.5, metalness: 0.3 }), lights, { coat: 0.6, base: 0.5, sharp: 0.08, broad: 0.5, sky: 0.4 }))
  const trim = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x0b0c0d, roughness: 0.8 }), lights, { coat: 0.12, base: 0.7, sharp: 0.3, broad: 0.6, sky: 0.15 }))
  const black = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.4, metalness: 0.1 }), lights, { coat: 0.22, base: 0.25, sharp: 0.08, broad: 0.4, sky: 0.35 }))
  const matte = own(new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.95, side: THREE.DoubleSide }))
  const glass = own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x050608, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.6, envMapIntensity: 0.4, depthWrite: false,
  }), lights, { coat: 0.8, base: 0, sharp: 0.09, broad: 0.1, sky: 0.3, glass: true }))
  // Tonirovka: yon va orqa oynalar to'q, haydovchining faqat soyasi ko'rinadi. Old oyna va chiroqlar shaffofroq qoladi.
  const tint = own(applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x030405, roughness: 0.03, metalness: 0, transparent: true, opacity: TINT.opacity, envMapIntensity: 0.4, depthWrite: false,
  }), lights, { ...TINT.look, glass: true }))
  // Fara qopqog'i tiniq, orqa chiroqniki to'q qizil: chiroq o'chiq bo'lsa ham rangi ko'rinib turadi.
  const clear = own(applyStrips(new THREE.MeshPhysicalMaterial({ color: 0x0a0c0e, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.1, envMapIntensity: 0.9, depthWrite: false }), lights, { coat: 1.5, base: 0, sharp: 0.006, broad: 0.1, glass: true }))
  const ruby = own(applyStrips(new THREE.MeshPhysicalMaterial({ color: 0x8c0709, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.66, envMapIntensity: 0.9, depthWrite: false }), lights, { coat: 1.5, base: 0.4, sharp: 0.006, broad: 0.4, glass: true }))
  const cell = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x2b2f34, metalness: 0.75, roughness: 0.34, envMapIntensity: 1.1 }), lights, { coat: 0.7, base: 0.6, sharp: 0.06, broad: 0.4 }))
  // Faraning yaltiroq kosasi: ichidagi lampa uni doim ozgina yoritib turadi.
  const bowl = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0xc6ccd1, metalness: 0.62, roughness: 0.2, envMapIntensity: 1.25, emissive: 0xfff2dc, emissiveIntensity: 0.16 }), lights, { coat: 1.6, base: 0.7, sharp: 0.03, broad: 0.5, sky: 0.8 }))
  const chrome = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0xb9bec3, metalness: 0.9, roughness: 0.16, envMapIntensity: 0.7 }), lights, { coat: 1.8, base: 0.5, sharp: 0.02, broad: 0.3, sky: 0.8 }))
  // Ikkinchi bo'yoq (tom, yo'l-yo'l yoki pastki qism): tuningda rang almashganda ham o'zida qoladi.
  const second = meta.paint2 && { flake: 0, sharp: 0.02, ...meta.paint2 }
  const paint2 = second ? lacquer(linear(second.color), second) : paint
  const headLamp = own(new THREE.MeshStandardMaterial({ color: 0xc9d0d6, emissive: 0xfff6e6, emissiveIntensity: 0, roughness: 0.25 }))
  const tailLamp = own(new THREE.MeshStandardMaterial({ color: 0x7a0a0c, emissive: 0xff1410, emissiveIntensity: 0, roughness: 0.3 }))

  const lens = own(new THREE.MeshStandardMaterial({ color: 0x1d242b, metalness: 0.4, roughness: 0.06, envMapIntensity: 1.6 }))

  const root = new THREE.Group()
  const body = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = body, shadow = false) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = shadow
    parent.add(o)
    return o
  }

  // Model bo'laklari: guruhi tuningda almashtirilgan bo'lsa, tushirib qoldiriladi.
  const seat = own(new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.8 }))
  const extra: Record<string, () => THREE.Material> = {
    carbon: () => own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x101215, roughness: 0.36, metalness: 0.25 }), lights, { coat: 1.1, base: 0.5, sharp: 0.03, broad: 0.4, sky: 0.5 })),
    bezel: () => own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x0e1012, metalness: 0.5, roughness: 0.38, envMapIntensity: 0.55 }), lights, { coat: 0.6, base: 0.4, sharp: 0.05, broad: 0.4, sky: 0.25 })),
    silver: () => own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x8f949a, metalness: 0.75, roughness: 0.32 }), lights, { coat: 1.3, base: 0.7, sharp: 0.03, broad: 0.4, sky: 0.6 })),
    amber: () => own(new THREE.MeshStandardMaterial({ color: 0xc85a10, roughness: 0.3 })),
    red: () => own(new THREE.MeshStandardMaterial({ color: 0xb30d0f, roughness: 0.26, metalness: 0.15, envMapIntensity: 1.2, emissive: 0xff160f, emissiveIntensity: 0.14 })),
  }
  const stuff: Record<string, THREE.Material> = { paint, paint2, lip, trim, black, matte, glass, tint, clear, ruby, cell, bowl, chrome, head: headLamp, tail: tailLamp, lens, seat }
  const seen = new Map<string, Part[]>()
  for (const p of pieces) {
    if (p.group === 'lod' || p.group === 'wheel' || REPLACED[p.group]?.(style)) continue
    seen.set(p.material, [...(seen.get(p.material) ?? []), p])
  }
  for (const [name, list] of seen) {
    const [kind, view] = name.split('.')
    if (view) mesh(planar(mirrored(list), view, kind === 'hex' ? 0.062 : 0.05), own(new THREE.MeshStandardMaterial({ map: pattern(kind as Weave), roughness: 0.45, metalness: 0.5 })))
    else {
      const o = mesh(mirrored(list), (stuff[kind] ??= extra[kind]()))
      if (kind === 'glass' || kind === 'tint' || kind === 'clear' || kind === 'ruby') o.renderOrder = 2
    }
  }

  // Nishon va nom yozuvi: old, orqa va g'ildirak qalpog'ida.
  const enamel = own(applyStrips(new THREE.MeshStandardMaterial({ map: badgeTexture(key), roughness: 0.3, metalness: 0.25, envMapIntensity: 0.8 }), lights, { coat: 1.1, base: 0.75, sharp: 0.02, broad: 0.4, sky: 0.5 }))
  const sign = badges(key, fit)
  for (const g of sign.chrome) mesh(g, chrome)
  for (const g of sign.enamel) mesh(g, enamel)
  if (sign.script) mesh(sign.script, own(new THREE.MeshStandardMaterial({ map: scriptTexture(car.name), transparent: true, roughness: 0.3, metalness: 0.45, envMapIntensity: 1.2, depthWrite: false }))).renderOrder = 1

  // Ichki qism: pol va g'ildirak uyalari.
  const half = Math.max(-fit.tail, fit.nose)
  // Shina qanot bilan bir tekis turadi, kengaytirilgan qanotda tashqariga chiqadi.
  const hw = wheels.width / 2
  const push = (stanceOf(style)?.track ?? 0) + (style.arches === 'keng' || style.arches === 'rangli' ? 0.042 : style.arches === 'himoya' ? 0.012 : 0)
  const tracks = meta.track.map((z) => z + push - (wheels.width - meta.wheels.width) / 2)
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m)
    o.position.set(x, y, z)
    o.rotation.z = rot
    return o
  }
  const [xa, xb] = [axles[1] + fit.arch[1] + 0.03, axles[0] - fit.arch[0] - 0.03]
  const low = fit.under((xa + xb) / 2) + 0.02
  const deck = Math.min(meta.seat[1] - 0.02, fit.belt((xa + xb) / 2) - 0.12)
  // Eshik botig'idan ichki pol ko'rinib qolmasin.
  const waist = Math.min(...[xa, (xa + xb) / 2, xb].flatMap((x) => [low + 0.06, (deck + low) / 2].map((y) => fit.find('side', x, y)?.p[2] ?? fit.width(x) * 0.8))) - 0.07
  box(xb - xa, deck - low, waist * 2, (xa + xb) / 2, (deck + low) / 2, 0, matte)
  // Rama: tumshug'i past mashinada kapotdan chiqib qolmasin.
  for (const way of [1, -1]) {
    const at = way > 0 ? axles[0] : axles[1]
    const end = (way > 0 ? fit.nose : fit.tail) - way * 0.22
    const top = Math.min(0.21, fit.deck(end) - 0.12, fit.deck(at) - 0.12)
    if (top > low) box(Math.abs(end - (way > 0 ? xb : xa)), top - low, 0.62, (end + (way > 0 ? xb : xa)) / 2, (top + low) / 2, 0, matte)
  }
  axles.forEach((x, i) => {
    const out = tracks[i] + hw - 0.02
    const arch = fit.arch[i]
    for (const z of [-1, 1]) {
      // Yuqori yarim silindr: pastki qismi yo'q, aks holda polga tegib turadi.
      const liner = mesh(new THREE.CylinderGeometry(arch + 0.008, arch + 0.008, 0.46, 28, 1, true, -0.2 - Math.PI / 2, Math.PI + 0.4).rotateX(-Math.PI / 2), matte)
      liner.position.set(x, 0, z * (out - 0.23))
      // Past kapotda uya tepasi kuzovdan chiqib qolmasin.
      const at = liner.geometry.attributes.position
      for (let k = 0; k < at.count; k++) {
        const roof = fit.find('top', x + at.getX(k), Math.abs(liner.position.z + at.getZ(k)))
        if (roof) at.setY(k, Math.min(at.getY(k), roof.p[1] - 0.025))
        // Bamper torayib ketgan joyda uya devori kuzovdan tashqariga qora qanot bo'lib chiqib turmasin.
        const skin = fit.find('side', x + at.getX(k) * 1.04, at.getY(k))?.p[2] ?? out - 0.4
        const reach = Math.abs(liner.position.z + at.getZ(k))
        if (reach > skin - 0.012) at.setZ(k, z * Math.max(skin - 0.012, out - 0.44) - liner.position.z)
      }
      liner.geometry.computeVertexNormals()
      const cap = mesh(new THREE.CircleGeometry(arch + 0.006, 28, -0.2, Math.PI + 0.4), matte)
      cap.position.set(x, 0, z * (out - 0.45))
      const edge = cap.geometry.attributes.position
      for (let k = 0; k < edge.count; k++) edge.setY(k, Math.min(edge.getY(k), (fit.find('top', x + edge.getX(k), out - 0.45)?.p[1] ?? 1) - 0.025))
    }
  })
  // Neon naychasi ostona ostida: yoqilmaguncha chizilmaydi.
  const tube = own(new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }))
  for (const z of [-1, 1]) box(xb - xa - 0.04, 0.018, 0.018, (xa + xb) / 2, low - 0.032, z * fit.wide * 0.82, tube)
  // Haydovchi: poyga dubulg'asi va bo'yin himoyasi; o'rindiqlar modelning o'zida.
  const [sx, sy] = meta.seat
  // Tor kabinada bosh yon oynadan chiqib turmasin.
  const sz = -Math.min(0.36, (fit.find('side', sx - 0.2, sy + 0.7)?.p[2] ?? 1) - 0.15) // rul chapda
  const folk = style.helmet === 'doppi'
  const helmet = own(new THREE.MeshStandardMaterial(folk ? { color: 0xb87a50, roughness: 0.7 } : { color: 0xd9dcdf, roughness: 0.28 }))
  const scarf = own(new THREE.MeshStandardMaterial({ color: 0x17191c, roughness: 0.75 }))
  const visor = own(new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.15, metalness: 0.5 }))
  const trunk = new THREE.Group()
  const torso = mesh(new THREE.CapsuleGeometry(0.13, 0.14, 4, 10), seat, trunk)
  torso.position.set(sx - 0.24, sy + 0.4, sz)
  const head = new THREE.Group()
  head.position.set(sx - 0.2, sy + 0.52, sz)
  mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 14), scarf, head).rotation.x = Math.PI / 2
  mesh(new THREE.SphereGeometry(0.115, 18, 14), helmet, head).position.y = 0.105
  if (folk) {
    // Do'ppi: qora kvadratga yaqin qalpoq, oq qalampir gullari bilan; ko'zoynak dubulg'a oynasi o'rnida.
    const cap = new THREE.CylinderGeometry(0.098, 0.113, 0.088, 28, 1, true)
    const roof = new THREE.CircleGeometry(0.098, 28).rotateX(-Math.PI / 2).translate(0, 0.044, 0)
    const cloth = own(new THREE.MeshStandardMaterial({ map: doppiTexture(), roughness: 0.85 }))
    mesh(cap, cloth, head).position.y = 0.17
    mesh(roof, own(new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.85 })), head).position.y = 0.17
  }
  const v = mesh(new THREE.SphereGeometry(0.1175, 18, 10, -0.75, 1.5, folk ? 1.36 : 1.15, folk ? 0.26 : 0.62), visor, head)
  v.position.y = 0.105
  v.rotation.y = Math.PI
  body.add(head)
  const wheelRing = mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 24), seat)
  wheelRing.position.set(sx + 0.12, sy + 0.5, sz)
  wheelRing.rotation.set(0, Math.PI / 2 - 0.35, 0)

  const plain = (color: number, roughness = 0.6) => () => own(applyStrips(new THREE.MeshStandardMaterial({ color, roughness }), lights, { coat: 0.7, base: 0.5, sharp: 0.08, broad: 0.4 }))
  // Qanot va tom panjarasi kuzov hoshiyasidan ochroq: qorong'i fonda ham shakli ko'rinib turadi.
  const gear = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x24282d, roughness: 0.36, metalness: 0.45, envMapIntensity: 1.5 }), lights, { coat: 1.3, base: 0.8, sharp: 0.04, broad: 0.5, sky: 1.1 }))
  const special: Partial<Record<Stuff, THREE.Material>> = { paint, black: gear, matte, chrome, headLamp, tailLamp }
  const make: Partial<Record<Stuff, () => THREE.Material>> = {
    red: plain(0xb81420, 0.5), bag: plain(0x7a4a26, 0.8), green: plain(0x3d4a2c, 0.85),
    taxi: () => own(new THREE.MeshStandardMaterial({ map: picture('taxi'), emissiveMap: picture('taxi'), emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.5 })),
    flag: () => own(new THREE.MeshStandardMaterial({ map: picture('flag'), roughness: 0.8, side: THREE.DoubleSide })),
    plate: () => own(new THREE.MeshStandardMaterial({ map: picture('plate', plateOf(style)?.name), roughness: 0.4 })),
  }
  // Soyani soddalashtirilgan kuzov tashlaydi: asl qobiq ochiq va bir tomonlama, nur undan o'tib ketadi.
  const cast = [mirrored(pieces.filter((p) => p.group === 'lod' || (p.group === 'spoiler' && !REPLACED.spoiler?.(style))))]
  fitParts({ fit, add: (g, m) => { cast.push(g.clone()); mesh(g, (special[m] ??= make[m]!())) } }, style)

  // G'ildirak: rezina, yaltiroq gardish, kegaylar, charxlangan disk — alohida materiallar.
  const r = car.wheel.radius - (sort === 'dala' ? 0.014 : 0)
  const R = wheels.rim
  const seg = detail < 1 ? 36 : 56
  const rubber = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x111315, roughness: 0.86 }), lights, { coat: 0.06, base: 1, sharp: 0.3, broad: 0.7 }))
  const metal = picked ? undefined : meta.wheels.color
  const bright = own(applyStrips(new THREE.MeshStandardMaterial({ color: metal ? linear(metal) : wheels.dark ? 0x4a4e54 : 0xb4b9be, metalness: 0.85, roughness: wheels.dark ? 0.32 : 0.24, envMapIntensity: 0.75 }), lights, { coat: wheels.dark ? 1.5 : 2.6, base: 0.5, sharp: 0.02, broad: 0.3 }))
  const satin = own(applyStrips(new THREE.MeshStandardMaterial({ color: 0x1b1e21, metalness: 0.8, roughness: 0.42 }), lights, { coat: 0.6, base: 0.6, sharp: 0.08, broad: 0.4 }))
  const rotorFace = own(applyStrips(new THREE.MeshStandardMaterial({ map: rotorTexture(), color: 0x6d7175, metalness: 0.8, roughness: 0.4 }), lights, { coat: 0.35, base: 0.4, sharp: 0.12, broad: 0.6 }))
  const side = R + (r - R) * 0.62
  const parts = wheelParts(picked ?? pieces.filter((p) => p.group === 'wheel'), r, R, hw, seg, merge)
  // Balon turlari: yon devordagi halqa yoki yozuv, yirik tishlar.
  const [wallIn, wallOut] = [R + (r - R) * 0.3, side]
  const wall = sort === 'oq' ? [wallIn, wallOut] : sort === 'qizil' ? [lerp(wallIn, wallOut, 0.42), lerp(wallIn, wallOut, 0.42) + 0.012] : sort === 'silliq' ? [lerp(wallIn, wallOut, 0.7), lerp(wallIn, wallOut, 0.7) + 0.014] : sort === 'yozuv' ? [wallIn, wallOut] : null
  const band = wall && new THREE.RingGeometry(wall[0], wall[1], seg)
  const bandLook = band && own(sort === 'yozuv' ? new THREE.MeshStandardMaterial({ map: letterRing(wallIn / wallOut), transparent: true, roughness: 0.8, depthWrite: false })
    : new THREE.MeshStandardMaterial({ color: sort === 'oq' ? 0xe9e6de : sort === 'qizil' ? 0xc81820 : 0xf0c018, roughness: 0.8 }))
  const cap = { [-1]: capDisc(parts.face[-1], R, -1), 1: capDisc(parts.face[1], R, 1) }
  const knobs = sort === 'dala' ? merge(Array.from({ length: 26 }, (_, i) => i).flatMap((i) => [-1, 0, 1].map((k) =>
    new THREE.BoxGeometry(k ? 0.03 : 0.024, k ? 0.046 : 0.038, hw * (k ? 0.62 : 0.52)).translate(r + 0.003, 0, k * hw * 0.68).rotateZ(((i + (k ? 0 : 0.5)) * TAU) / 26)))) : null
  const wheel = (track: number) => {
    const g = new THREE.Group()
    for (const at of [-1, 1] as const) {
      const w = new THREE.Group()
      w.position.z = at * track
      mesh(parts.tyre, rubber, w, true)
      if (knobs) mesh(knobs, rubber, w)
      if (band) {
        const ring = mesh(band, bandLook!, w)
        ring.position.z = at * (hw + 0.0055)
        if (at < 0) ring.rotation.y = Math.PI
      }
      mesh(parts.barrel, satin, w)
      mesh(parts.lip, bright, w).position.z = at * (hw - 0.015)
      mesh(parts.face[at], bright, w)
      mesh(parts.flank[at], wheels.dark ? bright : satin, w)
      mesh(parts.rotor, rotorFace, w).position.z = at * 0.02
      if (cap[at]) mesh(cap[at], enamel, w)
      g.add(w)
    }
    return g
  }
  const caliper = own(applyStrips(new THREE.MeshStandardMaterial({ color: meta.caliper, roughness: 0.4 }), lights, { coat: 0.6, base: 0.3, sharp: 0.05, broad: 0.4 }))
  const hub = (track: number) => {
    const g = new THREE.Group()
    for (const at of [-1, 1]) {
      const w = new THREE.Group()
      w.position.z = at * track
      const c = mesh(parts.caliper, caliper, w)
      c.position.z = at * 0.026
      c.rotation.z = Math.PI - 0.1
      g.add(w)
    }
    return g
  }
  const hidden = { hidden: new Set<THREE.Material>([matte, seat, glass, tint, satin]) }
  const [front, rear, frontHub, rearHub] = [wheel(tracks[0]), wheel(tracks[1]), hub(tracks[0]), hub(tracks[1])]
  body.remove(head)
  // Old g'ildiraklar rul bilan buriladi, shuning uchun har biri alohida yig'iladi.
  const [turning, clamps] = [[...front.children], [...frontHub.children]] as THREE.Group[][]
  for (const g of [body, trunk, head, rear, rearHub, ...turning, ...clamps]) bake(g, hidden)
  const steer = (turn: number, spin: number) => {
    for (const w of turning) w.rotation.set(0, turn, spin, 'YXZ')
    for (const w of clamps) w.rotation.y = turn
  }
  for (const g of [parts.tyre, parts.barrel, parts.lip, parts.rotor, parts.caliper, ...Object.values(parts.face), ...Object.values(parts.flank), band, knobs, ...Object.values(cap)]) g?.dispose()
  const wipers = new Wipers(fit, trim, screenLine)
  // Salon bo'shlig'iga tushgan uchburchaklarsiz ro'yxat bir marta tuziladi, keyin faqat almashtiriladi.
  let cut: { g: THREE.BufferGeometry; whole: THREE.BufferAttribute; open: THREE.BufferAttribute }[] | null = null
  let open = false
  const solids = body.children.filter((o): o is THREE.Mesh => o instanceof THREE.Mesh)
  const hollow = (on: boolean) => {
    if (on === open) return
    open = on
    const [x0, y0] = meta.screen
    cut ??= solids.map(({ geometry: g }) => {
      const whole = g.index!
      const p = g.attributes.position
      const inner = (i: number) => {
        const [x, y, z] = [p.getX(i), p.getY(i), Math.abs(p.getZ(i))]
        const up = Math.min(1, Math.max(0, (y - y0) / (fit.roof.y - y0)))
        return x < x0 + 0.01 && y > y0 - 0.06 && z < lerp(Math.min(fit.wide - 0.02, fit.roof.half + 0.32), fit.roof.half + 0.12, up)
      }
      const kept: number[] = []
      for (let i = 0; i < whole.count; i += 3) { const t = [whole.getX(i), whole.getX(i + 1), whole.getX(i + 2)]; if (!t.some(inner)) kept.push(...t) }
      return { g, whole, open: new THREE.BufferAttribute(new Uint32Array(kept), 1) }
    })
    for (const c of cut) c.g.setIndex(on ? c.open : c.whole)
  }
  const veiled = new Set<THREE.Material>([matte, seat, glass, tint, clear, ruby])
  const shell = body.children.filter((o) => o instanceof THREE.Mesh && veiled.has(o.material as THREE.Material))
  body.add(trunk, head, wipers.mesh)
  root.add(body, front, rear, frontHub, rearHub)
  const mirror = twins(root)
  const caster = new THREE.Mesh(merge(cast), own(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, shadowSide: THREE.DoubleSide })))
  caster.castShadow = true
  caster.layers.set(INSIDE)
  body.add(caster)
  const stock = { paint: paint.color.clone(), lip: lip.color.clone(), rim: bright.color.clone(), caliper: caliper.color.clone(), lamp: headLamp.emissive.clone(), tint: tint.color.clone(), helmet: helmet.color.clone() }
  let decal: { id: string; map: THREE.Texture | null } = { id: '', map: null }
  const model: CarModel = {
    reflect: mirror.reflect, neon: null, rainbow: false, wave: null, lift: 0, smoke: null,
    dress(next) {
      const p = paintOf(next)
      const f = p && FINISH[p.finish]
      paint.color.copy(stock.paint)
      if (p) paint.color.set(p.color)
      paint.metalness = f?.metal ?? look.metal
      paint.roughness = f?.rough ?? 0.42
      paint.clearcoatRoughness = f?.clear ?? 0.04
      refinish(paint, { coat: f?.coat ?? 2.3, base: f?.base ?? 0.75, sharp: f?.sharp ?? look.sharp, broad: 0.5, flake: f?.flake ?? look.flake, sky: f?.sky ?? 1, shift: p?.shift === undefined ? null : new THREE.Color(p.shift) })
      lip.color.copy(stock.lip)
      if (p) lip.color.copy(paint.color).multiplyScalar(0.42)

      const g = tintOf(next)
      tint.color.copy(stock.tint)
      if (g) tint.color.set(g.color)
      tint.opacity = g?.opacity ?? TINT.opacity
      refinish(tint, g?.mirror ? { coat: 3, base: 0, sharp: 0.006, broad: 0.1, sky: 0.55 } : TINT.look)

      const rim = rimOf(next)
      bright.color.copy(stock.rim)
      if (rim) bright.color.set(rim.color)
      const c = caliperOf(next)
      caliper.color.copy(stock.caliper)
      if (c) caliper.color.set(c.color)
      const l = lampsOf(next)
      headLamp.emissive.copy(stock.lamp)
      if (l) headLamp.emissive.set(l.color)
      const n = neonOf(next)
      model.neon = n ? tube.color.set(n.color) : null
      model.rainbow = n?.id === 'kamalak'
      model.wave = pair(n)
      tube.visible = !!n

      // Naqsh: rang tanlanmagan bo'lsa, och bo'yoqda qora, to'q bo'yoqda oq chiqadi.
      const { r: pr, g: pg, b: pb } = paint.color
      const light = pr * 0.2126 + pg * 0.7152 + pb * 0.0722 > 0.3
      const id = [next.stripe, next.ink, next.hood, light].join('/')
      if (id !== decal.id) {
        decal.map?.dispose()
        decal = { id, map: decalTexture(fit, next, inkOf(next)?.color ?? null, light, detail < 1 ? 1024 : 2048) }
        decorate(paint, decal.map)
        if (paint2 !== paint) decorate(paint2, decal.map)
      }
      const cap = helmetOf(next)
      model.capped = folk || !!cap
      if (!folk) {
        helmet.color.copy(stock.helmet)
        if (cap) helmet.color.set(cap.color)
        helmet.emissive.copy(helmet.color)
      }
      model.lift = stanceOf(next)?.lift ?? 0
      const s = smokeOf(next)
      model.smoke = !s ? null : s.id === 'kamalak' ? 'rainbow' : pair(s) ?? new THREE.Color(s.color)
    },
    root, body, front, rear, frontHub, rearHub, steer, head, crew: [trunk, head], capped: false, tone: paint.color, trims: [caliper.color, bright.color], headLamp, lamp: lampCentre(pieces, fit), wipers, shell, shape: caster.geometry, hollow, fit, tailLamp, strip: meta.strip, half, foot: { tail: fit.tail, nose: fit.nose, wide: fit.wide, axles, track: tracks[0] }, pipe: nozzle(fit, style),
    dispose() {
      root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
      for (const m of owned) m.dispose()
      decal.map?.dispose()
      mirror.dispose()
    },
  }
  model.dress(style)
  return model
}
