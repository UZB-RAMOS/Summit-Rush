import { CARS, inkOf, neonOf, paintOf, plateOf, rimOf, sizeOf, stanceOf, upgraded } from '@sr/content'
import { SLOT_COLORS } from '@sr/net'
import * as THREE from 'three'
import type { Footprint } from '../car/contact.ts'
import { applyDecal, decalTexture } from '../car/decal.ts'
import { picture } from '../car/pictures.ts'
import { modelOf } from '../car/model.ts'
import { fitParts, type Stuff } from '../car/tuning.ts'
import { merge, mirrored } from '../carModel.ts'
import type { Rival } from './race.ts'

/** O'yinchi yo'lning oldingi qatorida, raqiblar uning ortida: hech kim uni to'smaydi. */
const LANE = -1.65
/** Yonma-yon kelgan mashinalar orqaroq qatorga o'tadi. Kuzov eni qisqartirilgan: yondan bilinmaydi, lekin bir-biriga kirib ketmaydi. */
const STEP = 1.3
const THIN = 0.62

/** Raqib mashina: o'yinchinikidan sodda, lekin o'z rangida, oynasi, chirog'i va g'ildiragi bilan. */
export class RivalCar {
  readonly root = new THREE.Group()
  readonly tag: THREE.Sprite
  readonly radius: number
  readonly foot: Footprint
  private readonly body = new THREE.Group()
  private readonly wheels = [new THREE.Group(), new THREE.Group()]
  private readonly owned: { dispose(): void }[] = []
  private readonly lift: number
  /** Qator: 0 — eng oldingisi. `level` — boriladigan qator, `row` — hozirgi, silliq o'zgaradi. Ism yozuvi ham shunga qarab ko'tariladi. */
  level = 0
  row = 0

  constructor(readonly rival: Rival, same: boolean) {
    const { car: key, levels, style, slot } = rival.entry
    const { parts, fit } = modelOf(key)!
    const lod = (...names: string[]) => parts.filter((p) => p.group === 'lod' && names.includes(p.material))
    const spec = upgraded(CARS[key], levels)
    this.lift = stanceOf(style)?.lift ?? 0
    this.radius = spec.wheel.radius
    this.foot = { tail: fit.tail, nose: fit.nose, wide: fit.wide, axles: [spec.axle.front, spec.axle.rear], track: fit.meta.track[0] }
    const own = <T extends { dispose(): void }>(o: T): T => { this.owned.push(o); return o }
    const chosen = paintOf(style)
    const color = chosen ? new THREE.Color(chosen.color) : same ? new THREE.Color(SLOT_COLORS[slot]) : new THREE.Color().setRGB(...fit.meta.paint.color, THREE.LinearSRGBColorSpace)
    const paint = own(new THREE.MeshStandardMaterial({ color, metalness: chosen?.finish === 'chrome' ? 0.85 : 0.25, roughness: chosen?.finish === 'matte' ? 0.75 : chosen?.finish === 'chrome' ? 0.16 : 0.32, side: THREE.DoubleSide }))
    // Naqshi ham ko'rinadi: do'st o'z mashinasini tanisin.
    const naqsh = decalTexture(fit, style, inkOf(style)?.color ?? null, color.r * 0.2126 + color.g * 0.7152 + color.b * 0.0722 > 0.3, 512)
    if (naqsh) applyDecal(paint, own(naqsh))
    const black = own(new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.55, side: THREE.DoubleSide }))
    const glass = own(new THREE.MeshStandardMaterial({ color: 0x05070a, roughness: 0.08, metalness: 0.3 }))
    const head = own(new THREE.MeshStandardMaterial({ color: 0x3a3d40, emissive: 0xfff2dc, emissiveIntensity: 1.6 }))
    const tail = own(new THREE.MeshStandardMaterial({ color: 0x3a0204, emissive: 0xff1410, emissiveIntensity: 1.6 }))
    const rubber = own(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.9 }))
    const metal = own(new THREE.MeshStandardMaterial({ color: rimOf(style)?.color ?? 0x9ea3a8, roughness: 0.35, metalness: 0.8 }))
    const chrome = own(new THREE.MeshStandardMaterial({ color: 0x9ea3a8, roughness: 0.25, metalness: 0.8 }))
    const plain = (hex: number) => () => own(new THREE.MeshStandardMaterial({ color: hex, roughness: 0.6 }))
    const pictured = (map: THREE.Texture) => own(new THREE.MeshStandardMaterial({ map, roughness: 0.6, side: THREE.DoubleSide }))
    const add = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, shadow = false) => {
      const o = new THREE.Mesh(own(g), m)
      o.castShadow = shadow
      to.add(o)
      return o
    }
    const second = fit.meta.paint2
    const paint2 = second ? own(new THREE.MeshStandardMaterial({ color: new THREE.Color().setRGB(...second.color, THREE.LinearSRGBColorSpace), metalness: 0.25, roughness: 0.32 })) : paint
    for (const [name, m, shadow] of [['paint', paint, true], ['paint2', paint2, true], ['black', black, true], ['glass', glass, false], ['head', head, false], ['tail', tail, false]] as const) {
      const list = lod(name)
      if (list.length) add(this.body, mirrored(list), m, shadow)
    }
    if (!style.spoiler) {
      const wing = parts.filter((p) => p.group === 'spoiler')
      if (wing.length) add(this.body, mirrored(wing), wing[0].material === 'paint' ? paint : black, true)
    }
    // Kuzov detallari: bir xil materialdagilari bitta bo'lakka yig'iladi.
    const bits = new Map<Stuff, THREE.BufferGeometry[]>()
    fitParts({ fit, add: (g, m) => { bits.set(m, [...(bits.get(m) ?? []), g]) } }, style)
    const stuff: Record<Stuff, () => THREE.Material> = {
      paint: () => paint, black: () => black, matte: () => black, chrome: () => chrome, headLamp: () => head, tailLamp: () => tail,
      red: plain(0xb81420), bag: plain(0x7a4a26), green: plain(0x3d4a2c),
      taxi: () => pictured(picture('taxi')), flag: () => pictured(picture('flag')), plate: () => pictured(picture('plate', plateOf(style)?.name)),
    }
    for (const [m, list] of bits) add(this.body, merge(list), stuff[m]())
    const neon = neonOf(style)
    if (neon) {
      const glow = own(new THREE.MeshBasicMaterial({ color: neon.color, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
      add(this.body, new THREE.PlaneGeometry(fit.nose - fit.tail - 0.5, 0.1).translate(0, fit.under(0) - 0.06, fit.wide * 0.8), glow)
    }
    // G'ildirak uyalarining ichi: teshikdan narigi tomon ko'rinmasin.
    const [front, rear] = fit.axles
    const arch = Math.max(...fit.arch)
    const tub = add(this.body, new THREE.BoxGeometry(front - rear + arch * 1.7, arch * 0.7, 1.1), black)
    tub.position.set((front + rear) / 2, arch * 0.3, 0)

    const r = this.radius
    const rim = Math.min(r - 0.045, fit.meta.wheels.rim * (sizeOf(style)?.k ?? 1))
    const wide = Math.max(...fit.meta.track)
    const profile = [[rim, -0.11], [r - 0.02, -0.11], [r, -0.08], [r, 0.08], [r - 0.02, 0.11], [rim, 0.11]].map(([x, y]) => new THREE.Vector2(x, y))
    const sides = [-wide, wide]
    const tyre = own(merge(sides.map((z) => new THREE.LatheGeometry(profile, 26).rotateX(Math.PI / 2).translate(0, 0, z))))
    const spokes = own(merge(sides.flatMap((z) => Array.from({ length: 5 }, (_, i) => new THREE.BoxGeometry(rim, 0.06, 0.05).translate(rim / 2, 0, z + Math.sign(z) * 0.05).rotateZ((i * TAU) / 5)))))
    const disc = own(merge(sides.map((z) => new THREE.CylinderGeometry(rim, rim, 0.02, 24).rotateX(Math.PI / 2).translate(0, 0, z - Math.sign(z) * 0.02))))
    for (const w of this.wheels) { add(w, tyre, rubber, true); add(w, spokes, metal); add(w, disc, black) }

    this.tag = this.label(rival.short, SLOT_COLORS[slot])
    for (const g of [this.body, ...this.wheels]) g.scale.z = THIN
    this.root.add(this.body, ...this.wheels, this.tag)
    this.root.visible = false
  }

  get lane(): number {
    return LANE - this.row * STEP
  }

  private label(text: string, color: number): THREE.Sprite {
    const c = document.createElement('canvas')
    const g = c.getContext('2d')!
    const font = '700 44px "Sofia Sans", system-ui, sans-serif'
    g.font = font
    const width = Math.ceil(g.measureText(text).width) + 76
    c.width = width
    c.height = 64
    g.fillStyle = 'rgb(12 13 15 / 0.72)'
    g.beginPath()
    g.roundRect(0, 0, width, 64, 16)
    g.fill()
    g.fillStyle = `#${color.toString(16).padStart(6, '0')}`
    g.beginPath()
    g.arc(32, 32, 12, 0, TAU)
    g.fill()
    g.fillStyle = '#f2f4f6'
    g.font = font
    g.textBaseline = 'middle'
    g.fillText(text, 56, 35)
    const map = new THREE.CanvasTexture(c)
    map.colorSpace = THREE.SRGBColorSpace
    const m = new THREE.SpriteMaterial({ map, sizeAttenuation: false, depthTest: false, depthWrite: false, toneMapped: false, fog: false })
    this.owned.push(map, m)
    const sprite = new THREE.Sprite(m)
    sprite.renderOrder = 10
    const h = 0.021
    sprite.scale.set((h * width) / 64, h, 1)
    sprite.center.set(0.5, 0)
    return sprite
  }

  /** `near` — kameradan juda uzoqda bo'lsa chizilmaydi. */
  move(near: boolean, height: number): void {
    const { at, seen } = this.rival
    this.root.visible = seen && near
    if (!this.root.visible) return
    this.body.position.set(at[0] - Math.sin(at[2]) * this.lift, at[1] + Math.cos(at[2]) * this.lift, this.lane)
    this.body.rotation.z = at[2]
    this.wheels.forEach((w, i) => {
      w.position.set(at[3 + i * 2], at[4 + i * 2], this.lane)
      w.rotation.z = -at[3 + i * 2] / this.radius // g'ildirak burchagi yuborilmaydi: yo'l bo'yicha aylanadi
    })
    this.tag.position.set(at[0], at[1] + height, this.lane)
    this.tag.center.y = -this.row * 1.1
  }

  dispose(): void {
    for (const o of this.owned) o.dispose()
  }
}
const TAU = Math.PI * 2
