import { GLOW } from './world/glow.ts'
import { t } from './lang/index.ts'
import { SURFACES } from '@sr/content'
import { TRACK_AFTER, TRACK_BEFORE, type Track } from '@sr/sim'
import * as THREE from 'three'
import type { StripLights } from './car/strips.ts'
import { Backdrop } from './world/backdrop.ts'
import { createBridge } from './world/bridge.ts'
import type { Look } from './world/climate.ts'
import { ASIDE, EDGE, groundMaterial, lightGround, ROAD, type GroundUniforms, type Tier } from './world/ground.ts'
import { Spans } from './world/span.ts'
import { Landmarks } from './world/landmarks.ts'
import { hash } from './world/noise.ts'
import { foliageMaterial } from './world/foliage.ts'
import { PLAIN, SMALL } from './world/plain.ts'
import { backlit, Turf } from './world/turf.ts'
import { Range } from './world/range.ts'
import { ghostMaterial } from './world/ghost.ts'
import { Orchard } from './world/orchard.ts'
import { reflective, Street } from './world/street.ts'
import type { Style } from './world/styles.ts'
import { grounded } from './world/relief.ts'
import { weathered, type Rough } from './world/skin.ts'
import { PROPS, type PropShape } from './world/props.ts'
import { PATTERN, type Prop, type Scatter, type SurfaceLook, type Theme } from './world/theme.ts'

const CHUNK = 100
/** Ko'ndalang qatorlar (z). */
const ROWS = [21, 16, 12, 9.4, 8.1, EDGE + 0.1, ROAD, 3.6, 0, -3.6, -ROAD, -EDGE - 0.1, -8.4, -10.2, -14, -21, -32, -50]

const C = { floor: new THREE.Color(0x0b0b0c), cut: new THREE.Color(0x070707) }
const STUDIO: SurfaceLook = { color: 0x15171a, gloss: 1, pattern: 'plain', edge: [1.9, 1.86, 1.78], dust: 0x5b6066 }

/** Ko'prikka olib chiqadigan taxta tramplin: har xaritada bor. */
const PLANKS: SurfaceLook = { color: 0x7d5730, gloss: 0.05, pattern: 'boards', edge: [0.9, 0.62, 0.08], dust: 0x8a765c }

const TUBE = new THREE.Color(1.6, 1.57, 1.5)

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

export function groundHeight(track: Track, x: number, z: number, wild: boolean, round = false): number {
  const road = track.heightAt(x)
  const a = Math.abs(z)
  if (a <= ROAD) return road
  const d = a - ROAD
  const bump = wild ? swell(x, z) * Math.min(1, Math.max(0, d - 1.4) / 11) : 0
  if (z > 0 && !round) return road - 0.05 - d * 0.16 - d * d * 0.035 + bump * 0.5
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

const HALO = new THREE.Color()
/** Shamolda egiladigan mayda narsalar: balandligiga nisbatan qanchalik. */
const SWAY: Partial<Record<Prop, number>> = { tuft: 0.62, flower: 0.7, reed: 0.42, flag: 0.06 }

/** Toshi, devori va yog'ochi g'adir-budur narsalar. */
const ROUGH: Partial<Record<Prop, Rough>> = {
  rock: { size: 1.5, deep: 0.85 }, spire: { size: 2.4, deep: 0.9 }, redRock: { size: 1.9, deep: 0.85 }, snowRock: { size: 1.6, deep: 0.55 }, saltHeap: { size: 1.4, deep: 0.45 },
  deadTree: { size: 0.9, deep: 0.8, long: 3.2 }, fence: { size: 0.8, deep: 0.5, long: 0.4 }, clayWall: { size: 1.3, deep: 0.42 }, archGate: { size: 1.7, deep: 0.26 }, barrier: { size: 0.9, deep: 0.24 },
}
/** Yerga tegib turgan qismining qorayishi: balandligi (m) va kuchi. */
const FOOT: Partial<Record<Prop, [height: number, amount: number]>> = {
  broadleaf: [0.9, 0.5], bayou: [1.4, 0.55], poplar: [0.9, 0.5], pine: [0.9, 0.5], snowPine: [0.8, 0.4], cypress: [0.7, 0.45], litTree: [0.9, 0.4], deadTree: [1.2, 0.5], bush: [0.4, 0.4], saxaul: [0.5, 0.45],
  rock: [0.42, 0.5], spire: [1.6, 0.45], pebble: [0.42, 0.5], redRock: [0.42, 0.5], snowRock: [0.42, 0.45], saltHeap: [0.2, 0.3], fence: [0.32, 0.45], rail: [0.35, 0.45], clayWall: [0.5, 0.4], archGate: [1, 0.4], stall: [0.7, 0.4], jars: [0.25, 0.45],
  haystack: [0.7, 0.45], hive: [0.3, 0.4], sheep: [0.3, 0.35], tapchan: [0.4, 0.5], kiosk: [0.7, 0.4], barrier: [0.3, 0.4], container: [0.6, 0.45], tank: [1.4, 0.45], pipe: [0.5, 0.4], streetLamp: [0.4, 0.4], neonLamp: [0.4, 0.4],
}

interface PropKit { shape: PropShape; solid: THREE.Material; glow: THREE.MeshBasicMaterial }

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

/** Bir-birining ichiga kirib qolmasligi kerak bo'lgan narsalarning yarim eni, metr. */
const WIDTH: Partial<Record<Prop, number>> = { stall: 2.2, cypress: 1.2, poplar: 1.2, blossom: 2.2, jars: 0.7, tapchan: 1.6 }

export class Terrain {
  readonly group = new THREE.Group()
  readonly uniforms: GroundUniforms = {
    carReflection: { value: null }, resolution: { value: new THREE.Vector2(1, 1) }, mirrorOn: { value: 0 }, car: { value: new THREE.Vector3() }, heading: { value: new THREE.Vector3(1, 0, 0) }, glow: { value: 1 }, time: { value: 0 },
    beam: { value: 0 }, farMap: { value: null }, farFrame: { value: new THREE.Vector4(300, 600, 0, 60) }, farHaze: { value: new THREE.Vector4() }, skyTop: { value: new THREE.Color(0) }, skyHorizon: { value: new THREE.Color(0) }, sunColor: { value: new THREE.Color(0) }, sunDir: { value: new THREE.Vector3(0, 1, 0) },
  }
  /** SURFACES tartibida. */
  readonly looks: SurfaceLook[]
  private readonly backdrop: Backdrop | null = null
  readonly spans: Spans | null = null
  private readonly range: Range | null = null
  private readonly street: Street | null = null
  private readonly orchard: Orchard | null = null
  private readonly landmarks: Landmarks | null = null
  /** Ko'zgudek ko'lda narsalarning aksi: yer ostida teskari turadi, faqat suv va yo'l ko'ringan joyda chiziladi. */
  private readonly ghost: THREE.MeshBasicMaterial | null = null
  private readonly props = new Map<Prop, PropKit>()
  private leaves: THREE.MeshStandardMaterial | null = null
  private flat: THREE.MeshLambertMaterial | null = null
  private readonly spot = spotTexture()
  private readonly disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  private readonly shade = new THREE.MeshBasicMaterial({ map: this.spot, color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  private readonly pool = new THREE.MeshBasicMaterial({ map: this.spot, transparent: true, depthWrite: false, ...GLOW, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  private readonly halo = new THREE.PointsMaterial({ map: this.spot, size: 2.6, transparent: true, opacity: 0.5, depthWrite: false, ...GLOW, vertexColors: true })
  private readonly start = new THREE.Group()
  private readonly chunks = new Map<number, THREE.Group>()
  private readonly ground: THREE.Material
  private turf: Turf | null = null
  private readonly led: THREE.MeshBasicMaterial
  private readonly tube = new THREE.MeshBasicMaterial({ color: TUBE, fog: false })
  private readonly metal = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 0.5, metalness: 0.6 })
  private readonly post = new THREE.BoxGeometry(0.1, 1, 0.1).translate(0, 0.5, 0)

  /** open — ikki yonda haqiqiy 3D relyef bor: garajda va oddiy telefonda yo'q. theme berilmasa — neon salon: tashqari ko'rinmaydi, faqat poldagi aks sozlamalari kerak. */
  constructor(private readonly track: Track, lights: StripLights, private readonly theme: Theme | null, readonly tier: Tier = 1, readonly round = false, open = false, thin = 1, private readonly style: Style | null = null) {
    this.ground = groundMaterial(lights, this.uniforms, theme, tier, style?.pool ?? 0, style?.bloom ?? 0)
    this.led = new THREE.MeshBasicMaterial({ vertexColors: true, fog: !!theme })
    const bank: SurfaceLook | null = theme && { color: theme.bank, gloss: 0, pattern: 'earth', edge: [0, 0, 0], dust: theme.bank }
    this.looks = SURFACES.map((k) => theme?.ground[k.key] ?? (k.key === 'bank' ? bank : theme && k.key === 'boards' ? PLANKS : null) ?? STUDIO)
    // «Qiyin»da quruq asfalt va g'isht ham silliq: mashina va osmon yo'lda aks etadi.
    if (theme && tier === 2) this.looks = this.looks.map((l) => (l.pattern === 'tarmac' || l.pattern === 'paving' ? { ...l, gloss: Math.max(l.gloss, 0.36) } : l))
    if (theme) {
      this.backdrop = new Backdrop(theme, track.seed, track.map, tier, round)
      this.group.add(this.backdrop.mesh)
      this.uniforms.glow.value = theme.spill
      const height = (x: number, z: number) => groundHeight(track, x, z, true, round)
      for (const d of track.decks) this.group.add(createBridge(d, height, round))
      this.spans = new Spans(track, height, theme.stream, round)
      this.group.add(this.spans.group)
      if (open) {
        this.range = new Range(track, height, round ? [1, -1] : [-1])
        this.group.add(this.range.group)
      }
      if (style) {
        this.street = new Street(track, round ? [1, -1] : [-1], tier === 2, round, style)
        this.group.add(this.street.group)
        reflective(this.ground)
        this.landmarks = new Landmarks(track.map, tier, round, track.seed)
        if ((style.pool ?? 0) > 0.9) this.ghost = ghostMaterial(track, 0.36)
        if (style.extra.includes('orchard') || style.extra.includes('marsh')) this.orchard = new Orchard(track, this.uniforms, style.dry, style.extra.includes('marsh'))
      }
      if (tier === 2) {
        this.turf = new Turf(track.map, this.uniforms, (x, z) => this.land(x, z), (x, z) => this.grassy(x, z), EDGE + 0.3, round, thin)
        this.group.add(this.turf.group)
      }
    }

    if (!theme) return
    this.gate(0, t('START'), '#f4f1ea', this.start)
    this.group.add(this.start)
    this.gate(track.length, t('MARRA'), '#ff3b30')
    for (let d = 500; d < track.length; d += 500) {
      const sign = board(`${d} m`, 2, 0.62, '#f4f1ea')
      sign.position.set(d, track.heightAt(d) + 1.7, -ROAD - 1.3)
      if (round) { sign.position.set(d - 0.08, track.heightAt(d) + 1.7, -ROAD - 1.8); sign.rotation.y = -Math.PI / 2 }
      const pole = new THREE.Mesh(this.post, this.metal)
      pole.scale.set(0.7, 1.6, 0.7)
      pole.position.set(d, track.heightAt(d) - 0.2, -ROAD - (round ? 1.8 : 1.36))
      this.group.add(sign, pole)
    }
  }

  /** Shu lahzadagi osmon, yorug'lik va ob-havo; dt — bulutlar shu qadamda suriladi. */
  apply(o: Look, dt: number): void {
    lightGround(this.uniforms, o)
    this.backdrop?.apply(o, dt)
    if (this.backdrop) this.backdrop.lend(this.uniforms)
    this.range?.apply(o, this.theme!.fog[1] * (this.tier === 2 ? 0.6 : 0.85))
    this.street?.apply(o)
    this.orchard?.apply(o)
    this.ghost?.color.setScalar(0.28 + 0.72 * o.day)
    // Ko'cha chiroqlari kunduz o'chadi, bulutli kunda xira yonadi.
    const on = Math.min(1, 1 - o.day + 0.35 * o.air.cover)
    this.pool.opacity = on
    this.landmarks?.light(on)
    this.halo.opacity = 0.5 * on
    for (const { glow } of this.props.values()) glow.color.setScalar(0.5 + 1.9 * on)
  }

  /** Garaj binosi egallagan joy: ichida o't-daraxt, yo'l cheti va start darvozasi chizilmaydi. */
  private indoor: [x0: number, x1: number, z0: number, z1: number] | null = null
  set shelter(box: [x0: number, x1: number, z0: number, z1: number] | null) {
    this.indoor = box
    this.start.visible = !box
  }

  /** Yorug' chiziqdan iborat darvoza. */
  private gate(x: number, text: string, color: string, into: THREE.Group = this.group): void {
    const y = this.track.heightAt(x)
    const solid = this.theme?.gate ?? null
    const light = solid === null ? new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.5), fog: false }) : new THREE.MeshStandardMaterial({ color: solid, roughness: 0.6 })
    const thick = solid === null ? 0.05 : 0.16
    // Haydovchi ko'zidan darvoza yo'lning ustidan o'tadi.
    const wide = this.round ? (ROAD * 2 + 1.6) / 5 : 1
    const bar = (w: number, h: number, dx: number, dy: number) => {
      const b = new THREE.Mesh(this.round ? new THREE.BoxGeometry(thick, h, w > 1 ? w * wide : w) : new THREE.BoxGeometry(w, h, thick), light)
      if (this.round) b.position.set(x, y + dy, dx * wide)
      else b.position.set(x + dx, y + dy, -ROAD - 0.65)
      into.add(b)
    }
    // Keng yo'l ustidagi darvoza balandroq va yozuvi yirikroq.
    const high = this.round ? 6 : 4.5
    bar(thick, high, -2.5, high / 2)
    bar(thick, high, 2.5, high / 2)
    bar(5 + thick, thick, 0, high)
    const k = this.round ? 1.9 : 1
    const sign = board(text, 2.6 * k, 0.72 * k, color)
    sign.position.set(x, y + 3.95, -ROAD - 0.64 + (solid === null ? 0 : 0.1))
    if (this.round) { sign.position.set(x - 0.12, y + high - 0.95, 0); sign.rotation.y = -Math.PI / 2 }
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.012, ROAD * 2), new THREE.MeshBasicMaterial({ color: 0xb9b7b1 }))
    stripe.position.set(x, y + 0.008, 0)
    into.add(sign, stripe)
  }

  /** Mashina atrofidagi bo'laklarni yaratadi, uzoqdagilarni o'chiradi. */
  update(x: number, time: number): void {
    this.uniforms.time.value = time
    if (!this.theme) return
    if (this.backdrop) {
      // Ufq balandligi: atrofdagi 300 metrning o'rtachasi, shunda tog'lar tebranmaydi.
      let level = 0
      for (let i = -5; i <= 5; i++) level += this.track.heightAt(x + i * 30)
      this.backdrop.update(level / 11, time, x)
    }
    this.range?.update(x)
    this.turf?.update(x)
    this.street?.update(x, time)
    this.landmarks?.update(time)
    const now = Math.floor(x / CHUNK)
    for (let k = now - 1; k <= now + (this.round ? 3 : 2); k++)
      if (!this.chunks.has(k) && (k + 1) * CHUNK > -TRACK_BEFORE - 100 && k * CHUNK < this.track.length + TRACK_AFTER + 100) this.build(k)
    for (const [k, g] of this.chunks)
      if (k < now - 2 || k > now + 4) this.drop(k, g)
    if (now !== this.here) {
      this.here = now
      for (const [k, g] of this.chunks) this.detail(k, g)
    }
  }

  /** Maysa: trotuar, uy, soy va ko'lmak o'rnida o'smaydi. */
  private grassy(x: number, z: number): boolean {
    if (!this.open(x, z, 1)) return false
    if (!this.style) return true
    if (this.style.pave !== null && Math.abs(z) - ROAD < this.style.front + 1) return false
    return !this.orchard?.wet(x, z) && !this.street?.busy(x, z > 0 ? 1 : -1, 0.6)
  }

  /** Shu nuqtada o't va daraxt o'sadimi: garaj, jar va ko'prik oldi bo'sh qoladi. */
  private open(x: number, z: number, margin: number, fixed = false): boolean {
    const room = this.indoor
    if (room && x > room[0] && x < room[1] && z > room[2] && z < room[3]) return false
    return !this.track.spans.some((d) => x > d.x0 - margin && x < d.x1 + (fixed ? margin : 2) && (fixed || z > -24 || (x > d.low[0] - 6 && x < d.low[1] + 6)))
  }

  private here = NaN
  /** Yaqin bo'lakda to'liq daraxt va soyasi, 100 metrdan uzoqda — yengil nusxasi. */
  private detail(k: number, g: THREE.Group): void {
    const near = Math.abs(k - this.here) <= 1
    for (const o of g.children) {
      const pair = o.userData.pair as { solid: THREE.BufferGeometry; far?: THREE.BufferGeometry; casts: boolean } | undefined
      if (!pair) continue
      ;(o as THREE.InstancedMesh).geometry = near || !pair.far ? pair.solid : pair.far
      o.castShadow = near && pair.casts
    }
  }

  private drop(k: number, g: THREE.Group): void {
    this.group.remove(g)
    g.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) { o.dispose(); if (o.userData.own) o.geometry.dispose() }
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
    this.flat?.dispose()
    this.turf?.dispose()
    this.range?.dispose()
    this.street?.dispose()
    this.orchard?.dispose()
    this.landmarks?.dispose()
    this.backdrop?.dispose()
    for (const { shape, solid, glow } of this.props.values()) { shape.solid.dispose(); shape.far?.dispose(); shape.glow?.dispose(); solid.dispose(); glow.dispose() }
    for (const m of [this.ground, this.led, this.tube, this.metal, ...(this.ghost ? [this.ghost] : []), this.shade, this.pool, this.halo, this.spot, this.disc, this.post]) m.dispose()
  }

  /** Yer balandligi: shahar ko'chasida trotuar va binolar osti tekis. */
  private land(x: number, z: number): number {
    const d = Math.abs(z) - ROAD
    if (this.style && d > 0 && (this.round || z < 0) && d < this.style.flat) return this.track.heightAt(x) - Math.min(d, 1.2) * 0.1
    return groundHeight(this.track, x, z, true, this.round)
  }

  private build(k: number): void {
    const g = new THREE.Group()
    const from = k * CHUNK
    const land = new THREE.Mesh(this.landGeometry(from), this.ground)
    land.receiveShadow = true
    // Yer boshqa jismlardan keyin chiziladi: aks faqat yo'l ochiq ko'ringan joyda paydo bo'ladi.
    if (this.street) land.renderOrder = 0.5
    g.add(land, new THREE.Mesh(this.edgeGeometry(from), this.led))
    this.group.add(g)
    this.chunks.set(k, g)
    if (this.theme) this.scatter(g, from, this.theme)
    this.detail(k, g)
  }

  private kit(prop: Prop): PropKit {
    let kit = this.props.get(prop)
    if (!kit) {
      const smooth = /ock$/.test(prop) || prop === 'saltHeap' || prop === 'sheep' || prop === 'spire' || prop === 'camel' || prop === 'tank' || prop === 'pipe' || prop === 'jars'
      const simple = this.tier ? undefined : PLAIN[prop]
      const shape = simple ? { ...PROPS[prop](), solid: simple(), far: undefined, leafy: false } : PROPS[prop](this.tier === 2)
      const light = shape.plain ?? shape.far
      if (!this.tier && light) { shape.solid.dispose(); shape.solid = light; shape.far = undefined; shape.smooth = false }
      else if (light !== shape.far) light?.dispose()
      const foot = FOOT[prop]
      if (foot) for (const g of [shape.solid, shape.far]) if (g) grounded(g, ...foot)
      if (shape.leafy) this.leaves ??= weathered(backlit(foliageMaterial(), this.uniforms, this.tier === 2 ? 0.95 : 0.55), { sway: 0.085 })
      const soft = SWAY[prop] ?? 0
      kit = {
        shape,
        solid: !this.tier ? (this.flat ??= weathered(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }), { snow: 0.7 })) : shape.leafy ? this.leaves! : weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: !smooth && !shape.smooth, side: soft ? THREE.DoubleSide : THREE.FrontSide }), { sway: soft, snow: soft ? 0.45 : 1, rough: this.tier ? ROUGH[prop] : undefined }),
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
    const trees: Parameters<Orchard['plant']>[1] = []
    const tints: number[] = []
    const lamp = new THREE.Color(theme.lamp ?? 0xffcd90)
    const height = (x: number, z: number) => this.land(x, z)
    // Haydovchi ko'zidan yo'lning ikki tomoni ham ko'rinadi: o'ng tomon ham o'z daraxt va narsalari bilan to'ladi.
    const places = (this.style?.scatter ?? theme.scatter).flatMap(([kind, gap, [z0, z1], sizes], n): [Scatter, number, boolean][] => {
      const shift = z0 > 0 ? ASIDE : -ASIDE
      const p: Scatter = [kind, gap, [z0 + shift, z1 + shift], sizes]
      if (!this.round) return [[p, n, false]]
      const [prop, every, [a, b], size] = p
      const lush = prop === 'tuft' || prop === 'flower' || prop === 'reed'
      const step = lush ? every / 3 : a === b ? every : every / 1.3
      const list: [Scatter, number, boolean][] = b > 0 ? [[[prop, step, [Math.min(-a, -b), Math.max(-a, -b)], size], n, false]] : [[[prop, step, [a, b], size], n, false]]
      const [c, d] = list[0][0][2]
      list.push([[prop, step, [-d, -c], size], n + 40, true])
      return list
    })
    const taken: [x: number, z: number, r: number][] = []
    places.forEach(([[prop, every, [z0, z1], [s0, s1]], n, other]) => {
      if (!this.tier && SMALL.has(prop)) return
      const kit = this.kit(prop)
      const list: THREE.Matrix4[] = []
      const fixed = z0 === z1
      // Katta narsalar jar labiga osilib qolmaydi.
      const margin = fixed ? Math.max(0.5, kit.shape.along ? 0 : typeof kit.shape.shade === 'number' ? kit.shape.shade : (kit.shape.shade?.[0] ?? 0)) : 9
      for (let i = Math.ceil(from / every); i * every < from + CHUNK; i++) {
        const r = (k: number) => hash(i, n * 16 + k)
        const z = z0 + (z1 - z0) * r(2)
        const scale = s0 + (s1 - s0) * r(3)
        const near = i * every + (fixed ? 0 : (r(1) - 0.5) * every * 0.9)
        // Daraxt rasta yoki boshqa daraxt ichidan o'sib chiqmaydi: yonidagi bo'sh joyga suriladi.
        const room = WIDTH[prop] ? WIDTH[prop] * scale : 0
        const step = room && [0, 3, -3, 5, -5, 7.5, -7.5].find((d) => !taken.some(([a, b, c]) => Math.hypot(near + d - a, z - b) < c + room))
        if (step === undefined) continue
        const x = near + step
        if (room) taken.push([x, z, room])
        if (!this.open(x, z, margin, fixed)) continue
        if (SWAY[prop] && this.orchard?.wet(x, z)) continue
        if (prop !== 'rail' && prop !== 'barrier' && this.landmarks?.busy(x, z)) continue
        if ((prop === 'bayou' || prop === 'deadTree' || (prop === 'snowPine' && Math.abs(z) > ROAD + 9)) && Math.abs(z) < ROAD + 31 && this.street?.busy(x, z > 0 ? 1 : -1, 2.6)) continue
        // Tuz uyumlari qator-qator, orasida bo'sh joy bor; o'tovlar oldida turmaydi.
        if (prop === 'saltCone' && fixed && (hash(Math.floor(x / 27), n) > 0.42 || this.track.spans.some((s) => x > s.x0 - 4 && x < s.x1 + 4))) continue
        if (prop === 'camel' && (hash(Math.floor(x / 26.4), n) > 0.24 || this.track.spans.some((s) => x > s.x0 - 4 && x < s.x1 + 4) || this.street?.busy(x, z > 0 ? 1 : -1, 3))) continue
        if (prop === 'flamingo' && hash(Math.floor(x / 23), n + 3) > 0.6) continue
        const y = height(x, z)
        const slope = (height(x + 0.6, z) - height(x - 0.6, z)) / 1.2
        if (kit.shape.along) { q.setFromAxisAngle(at.set(0, 0, 1), Math.atan(slope)); if (other) q.multiply(turn.setFromAxisAngle(up, Math.PI)) }
        else q.setFromAxisAngle(up, fixed ? (other ? Math.PI : 0) + (this.round && /^neon[SPA]/.test(prop) ? (other ? 0.9 : -0.9) : 0) : r(4) * 6.283)
        list.push(new THREE.Matrix4().compose(at.set(x, y - 0.04, z), q, size.setScalar(scale)))
        if (kit.shape.leafy || prop === 'deadTree' || prop === 'heron') trees.push([prop, x, y, z, scale])
        if (kit.shape.shade) {
          normal.set(-slope, 1, -(height(x, z + 0.6) - height(x, z - 0.6)) / 1.2).normalize()
          // Soya quyoshga teskari tomonga suriladi.
          const { shade } = kit.shape
          const [rx, rz] = typeof shade === 'number' ? [shade, shade] : shade
          const [sx, , sz] = theme.key.from
          const away = (0.3 * Math.min(rx, rz) * scale) / Math.hypot(sx, sz)
          shades.push(new THREE.Matrix4().compose(at.set(x - sx * away, y + 0.05, z - sz * away), turn.setFromUnitVectors(up, normal), size.set(rx * scale, 1, rz * scale)))
        }
        if (kit.shape.glow && kit.shape.halo !== 0) {
          // Chiroqning o'zi va ostidagi yorug' dog'.
          const box = kit.shape.glow.boundingBox ?? (kit.shape.glow.computeBoundingBox(), kit.shape.glow.boundingBox!)
          const c = box.getCenter(new THREE.Vector3())
          const back = other && fixed ? -1 : 1
          halos.push(x + c.x * scale * back, y + c.y * scale, z + c.z * scale * back)
          tints.push(...(kit.shape.halo ? HALO.set(kit.shape.halo) : lamp).toArray())
          if (c.y < 6.5 && !this.street) {
            const [px, pz] = [x + c.x, z + (c.z + 0.6) * back]
            pools.push(new THREE.Matrix4().compose(at.set(px, height(px, pz) + 0.06, pz), turn.setFromAxisAngle(size.set(0, 0, 1), Math.atan(slope)), size.setScalar(c.y > 4 ? 5.4 : 2.8)))
          }
        }
      }
      // Uylar ortidagi daraxtlar doim yengil nusxada: baribir uzoqda turadi.
      const near = this.style && kit.shape.far && Math.min(Math.abs(z0), Math.abs(z1)) > ROAD + 24 ? kit.shape.far : kit.shape.solid
      const body = this.instances(g, near, kit.solid, list)
      if (body) body.userData.pair = { solid: near, far: kit.shape.far, casts: !!kit.shape.shade || !!kit.shape.along || fixed }
      this.instances(g, kit.shape.glow, kit.glow, list)
      if (this.ghost && prop !== 'rail') {
        const flip = new THREE.Matrix4().makeScale(1, -1, 1)
        const low = this.instances(g, kit.shape.far ?? kit.shape.solid, this.ghost, list.map((m) => { const c = m.clone().multiply(flip); c.elements[13] -= 0.04; return c }), 0.6)
        if (low) low.frustumCulled = false
      }
    })
    this.instances(g, this.disc, this.shade, shades, 2)
    this.landmarks?.plant(g, from, from + CHUNK, height, (x, z, room) => {
      const near = Math.abs(z) - room < ROAD + this.style!.front + this.style!.house.deep
      return this.open(x, z, room + 4, near) && !(near && this.style!.pave === null && this.street?.busy(x, z > 0 ? 1 : -1, room)) && x - room > 24 && x + room < this.track.length - 12
    })
    if (this.orchard) {
      this.orchard.plant(g, trees, (x, z) => turn.setFromUnitVectors(up, normal.set((height(x - 0.6, z) - height(x + 0.6, z)) / 1.2, 1, 0).normalize()).clone())
      if (this.style!.extra.includes('marsh')) this.orchard.bog(g, from, from + CHUNK, this.round ? [1, -1] : [-1])
      else this.orchard.brook(g, from, from + CHUNK, this.round ? [1, -1] : [-1], height)
    }
    if (!halos.length) return
    this.pool.color.copy(lamp).multiplyScalar(0.3)
    this.instances(g, this.disc, this.pool, pools, 2)
    const points = new THREE.BufferGeometry()
    points.setAttribute('position', new THREE.Float32BufferAttribute(halos, 3))
    points.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3))
    const glow = new THREE.Points(points, this.halo)
    glow.renderOrder = 3
    g.add(glow)
  }

  private instances(g: THREE.Group, geometry: THREE.BufferGeometry | undefined, material: THREE.Material, list: THREE.Matrix4[], order = 0): THREE.InstancedMesh | null {
    if (!geometry || !list.length) return null
    const mesh = new THREE.InstancedMesh(geometry, material, list.length)
    list.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    mesh.renderOrder = order
    g.add(mesh)
    return mesh
  }

  private landGeometry(from: number): THREE.BufferGeometry {
    const { theme } = this
    const left = [-26, -34, -46, -62, -84]
    const all = theme ? [...ROWS.slice(0, -3), ...left] : ROWS
    const half = all.filter((z) => z < 0)
    const rows = this.round ? [...half.map((z) => -z).reverse(), 0, ...half] : all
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
        pos.set([x, theme ? this.land(x, z) : groundHeight(this.track, x, z, false, this.round), z], v * 3)
        if (Math.abs(z) <= ROAD) c.set(s.color)
        else if (z > 0 && !this.round) c.copy(theme ? near : C.cut)
        else c.copy(near).lerp(far, Math.min(1, Math.abs(z) / 40))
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
        if (i && !gap && !(this.indoor && x > this.indoor[0] && x <= this.indoor[1] + 1)) for (const s of [0, 1]) {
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
