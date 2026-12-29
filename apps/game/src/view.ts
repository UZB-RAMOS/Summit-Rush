import { FACTORY, SURFACES, type CarKey, type CarSpec, type Slot, type Style } from '@sr/content'
import { deckLine, type SimEvent, type SimState, type Track } from '@sr/sim'
import * as THREE from 'three'
import { ContactShadow } from './car/contact.ts'
import { StripLights } from './car/strips.ts'
import { loadModel, modelOf } from './car/model.ts'
import { buildKey, createCar, INSIDE, type CarModel } from './carModel.ts'
import { Dust } from './dust.ts'
import { Flame } from './flame.ts'
import type { GhostCar } from './ghostCar.ts'
import { Items } from './items.ts'
import { NeonPool } from './neon.ts'
import { studioEnvironment } from './studio.ts'
import type { RivalCar } from './online/rivalCar.ts'
import { Party } from './party.ts'
import type { Stage } from './tape.ts'
import { Terrain } from './terrain.ts'
import { skyEnvironment } from './world/backdrop.ts'
import { moodTheme, THEMES, type Mood, type Theme } from './world/theme.ts'
import { WeatherField } from './world/weather.ts'

export type Quality = 'low' | 'medium' | 'high'
export const QUALITY: Record<Quality, { label: string; pixelRatio: number; shadow: number; reflection: number; weather: number }> = {
  low: { label: 'Past', pixelRatio: 1, shadow: 0, reflection: 0, weather: 0.4 },
  medium: { label: 'Oʻrta', pixelRatio: 1.5, shadow: 1024, reflection: 0.4, weather: 0.75 },
  high: { label: 'Yuqori', pixelRatio: 2, shadow: 2048, reflection: 0.5, weather: 1 },
}

/** Bitta fizika qadamidagi ko'rinadigan holat nusxasi (silliqlash uchun). */
export interface Pose { v: Float64Array }
export const createPose = (): Pose => ({ v: new Float64Array(9) })
export function capture(pose: Pose, s: SimState): void {
  pose.v.set([s.chassis.x, s.chassis.y, s.chassis.angle, s.front.x, s.front.y, s.front.angle, s.rear.x, s.rear.y, s.rear.angle])
}
const TAU = Math.PI * 2
const isAngle = (i: number) => i % 3 === 2
const { clamp, lerp, smoothstep } = THREE.MathUtils

/** Mashina tagidagi soyaning kuchi. */
const SHADE = 0.86
/** Chiroq ustunlari va yon panellar oralig'i, metr. */
const GANTRY = 26
export const INTRO_S = 5.6
const SPLINTER = new THREE.Color(0xb98a52)
/** Xotirada turadigan tayyor mashinalar soni. */
const KEEP = 4

/** Garajda mashina qaysi tomoni bilan burilib turadi: tanlangan qism ko'rinsin. */
const POSE: Partial<Record<Slot, number>> = {
  spoiler: 2.45, rear: 2.6, exhaust: 2.45, plate: 2.75, smoke: 2.1, lamps: -0.62, front: -0.6, hood: -0.42, skirts: 0.2, arches: 0.25,
  wheels: 0.3, rim: 0.3, caliper: 0.3, size: 0.3, tyre: 0.3, stance: 0.05, stripe: 0.12, ink: 0.12, roof: 0.2,
}

/** Erkin kamera: mashina atrofida burchaklar (rad) va masofa. */
export interface Orbit { yaw: number; pitch: number; dist: number }
const ORBIT = { yaw: 1.25, low: -0.02, high: 1.05, near: 3.6, far: 24 }

/** Garajda mashina uchun bo'sh joy, ekran ulushida. */
export interface Frame { x: number; y: number; w: number; h: number }

export class View {
  readonly renderer: THREE.WebGLRenderer
  /** Sinov va suratlar uchun: berilsa, kamera shu joyda turadi (mashinaga nisbatan). */
  debugCamera: { from: [number, number, number]; to: [number, number, number]; fov?: number } | null = null
  private readonly scene = new THREE.Scene()
  private readonly mirrorScene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 400)
  private readonly key = new THREE.DirectionalLight()
  private readonly hemi = new THREE.HemisphereLight()
  private readonly fog = new THREE.Fog(0)
  /** Osmon aksi: xarita va soat bo'yicha bir marta hisoblanadi. */
  private readonly skies = new Map<string, THREE.Texture>()
  private theme: Theme | null = null
  private weather: WeatherField[] = []
  private dusts: THREE.Color[] = []
  private readonly air = new THREE.Color(1, 1, 1)
  private readonly contact = new ContactShadow()
  private readonly dust = new Dust()
  private readonly flame = new Flame()
  /** Uchayotganda g'ildiraklar tagidan pastga uradigan kichik alangalar. */
  private readonly jets = [new Flame(1.15, 0.5), new Flame(1.15, 0.5)]
  /** Ko'prik ustida kamera pastlab, tagidagi bo'shliqni ko'rsatadi: 0…1. */
  private under = 0
  private sink = 0
  private readonly lights = new StripLights()
  private car: CarModel
  private spec: CarSpec
  private readonly models = new Map<string, CarModel>()
  private coming: Promise<unknown> | null = null
  private asked = 0
  private readonly pool = new NeonPool()
  readonly party = new Party()
  private readonly hue = new THREE.Color()
  private readonly puff = new THREE.Color()
  private showing: Slot | null = null
  /** Garajdagi aylanma supa: hozirgi va so'ralgan burchak, rad. */
  private turn = 0
  private wantedTurn = 0
  private readonly table = new THREE.Matrix4()
  private readonly items: Items
  private frame: Frame = { x: 0, y: 0, w: 1, h: 1 }
  private garage = 0
  private readonly target: THREE.WebGLRenderTarget
  private readonly mirror = new THREE.Matrix4()
  private terrain: Terrain
  private quality: Quality = 'medium'
  /** O'lcham o'zgardi. Yangisi kadr chizilishidan oldin qo'yiladi: avvalroq qo'yilsa, rasm tozalanib, bir lahza qora ekran chiqadi. */
  private stale = false
  private readonly now = new Float64Array(9)
  private readonly look = { x: 0, y: 1, ahead: 4, dist: 17 }
  private readonly eye = new THREE.Vector3()
  private readonly aim = new THREE.Vector3()
  private readonly ro: ResizeObserver
  private track: Track
  private clock = 0
  private mood: Mood = { hour: null, air: null }
  private ghost: GhostCar | null = null
  private rivals: { car: RivalCar; contact: ContactShadow }[] = []
  /** Takror va foto rejimi: berilsa, kamera mashina atrofida shu joyda turadi. */
  orbit: Orbit | null = null

  /** touch: ekranda pedallar bor, shuning uchun mashina ulardan yuqoriroqda turadi. */
  constructor(private readonly canvas: HTMLCanvasElement, track: Track, key: CarKey, spec: CarSpec, private readonly touch: boolean, studio: boolean, style: Style = FACTORY) {
    this.track = track
    this.spec = spec
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    // Neutral xarita qizil bo'yoqni to'q sariqqa burib yubormaydi.
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1.05
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.scene.background = new THREE.Color(0x030304)
    this.scene.fog = this.fog
    this.scene.add(this.hemi, this.key, this.key.target, this.dust.points, this.flame.group, ...this.jets.map((j) => j.group))
    this.mirrorScene.add(new THREE.HemisphereLight(0x0c0a09, 0x9fb0c4, 0.5))
    this.mirrorScene.matrixWorldAutoUpdate = false
    this.key.shadow.camera.left = this.key.shadow.camera.bottom = -7
    this.key.shadow.camera.right = this.key.shadow.camera.top = 7
    this.key.shadow.camera.far = 60
    this.key.shadow.bias = -0.0006
    this.key.shadow.normalBias = 0.02
    this.key.shadow.radius = 5

    this.car = this.model(key, style)
    this.scene.add(this.car.root)
    this.items = new Items(track)
    this.scene.add(this.items.group)
    this.scene.add(this.contact.mesh, this.pool.mesh, this.party.group)
    // Kichraytirilgan nusxalari bilan: poldagi aks donador emas, silliq xiralashadi.
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })

    this.camera.layers.enable(INSIDE)
    this.terrain = this.build(track, studio)
    this.ro = new ResizeObserver(() => { this.stale = true })
    this.ro.observe(canvas)
    this.resize()
  }

  /** Trassa va uning ko'rinishi: studiya (garaj) yoki xaritaning o'z osmoni, yorug'ligi va ob-havosi. */
  private build(track: Track, studio: boolean): Terrain {
    const theme = studio ? null : moodTheme(THEMES[track.map], this.mood)
    this.theme = theme
    const { scene, mirrorScene, key, hemi, fog } = this
    const name = theme ? (this.mood.hour ?? track.map) : 'studio'
    let sky = this.skies.get(name)
    if (!sky) this.skies.set(name, (sky = theme ? skyEnvironment(this.renderer, theme) : studioEnvironment(this.renderer)))
    scene.environment = mirrorScene.environment = sky
    scene.environmentIntensity = mirrorScene.environmentIntensity = theme?.env ?? 0.95
    fog.color.set(theme?.sky.horizon ?? 0x030304)
    ;[fog.near, fog.far] = theme?.fog ?? [26, 88]
    key.color.set(theme?.key.color ?? 0xf3f6ff)
    key.intensity = theme?.key.power ?? 1.5
    hemi.color.set(theme?.hemi.sky ?? 0xb4b6ba)
    hemi.groundColor.set(theme?.hemi.ground ?? 0x3a3b3e)
    hemi.intensity = theme?.hemi.power ?? 0.7
    if (theme) this.lights.setSky(theme.sky.top, theme.sky.horizon, new THREE.Color(theme.verge[0]).lerp(new THREE.Color(0x3a3c3f), 0.65), theme.day ? 0.7 : 1.9)
    else this.lights.setSky(0x050506, 0x1a1c1f, 0x4a4d52, 1)
    const t = new Terrain(track, this.lights, theme, this.quality !== 'low')
    t.uniforms.carReflection.value = this.target.texture
    this.items.light(theme?.day ?? true)
    // Chang va sachratqi o'zi nur sochmaydi: tunda atrof qanday yorug' bo'lsa, u ham shunday.
    this.air.setScalar(1)
    if (theme) this.air.copy(hemi.color).multiplyScalar(hemi.intensity).add(new THREE.Color().copy(key.color).multiplyScalar(key.intensity * 0.3))
    for (const c of ['r', 'g', 'b'] as const) this.air[c] = Math.min(1, this.air[c])
    this.dust.setLight(this.air)
    this.dusts = t.looks.map((l) => new THREE.Color(l.dust))
    scene.add(t.group)
    this.setWeather()
    return t
  }

  private setWeather(): void {
    for (const w of this.weather) { this.scene.remove(w.object); w.dispose() }
    this.weather = (this.theme?.weather ?? []).map((w) => new WeatherField(w.kind, Math.round(w.count * QUALITY[this.quality].weather)))
    for (const w of this.weather) this.scene.add(w.object)
  }

  /** Foto rejimi: boshqa soat yoki ob-havo. */
  setMood(mood: Mood): void {
    if (mood.hour === this.mood.hour && mood.air === this.mood.air) return
    this.mood = mood
    this.setWorld(this.track, false)
  }

  setWorld(track: Track, studio: boolean): void {
    this.scene.remove(this.terrain.group)
    this.terrain.dispose()
    this.track = track
    this.turn = this.wantedTurn = 0
    this.party.stop()
    this.terrain = this.build(track, studio)
    this.items.setTrack(track)
    this.stale = true
  }

  /** Yangi xaritaning shaderlari tayyor bo'lguncha kutadi: parda ochilganda tasvir qotib qolmaydi. */
  async ready(): Promise<void> {
    while (this.coming) await this.coming
    const { renderer, scene, mirrorScene, camera, car } = this
    this.terrain.update(this.look.x, this.clock)
    const jobs = [renderer.compileAsync(scene, camera)]
    if (QUALITY[this.quality].reflection > 0) {
      // Ko'zgudagi mashina boshqa materiallar bilan chiziladi.
      mirrorScene.add(car.root)
      car.reflect(true)
      renderer.setRenderTarget(this.target)
      jobs.push(renderer.compileAsync(mirrorScene, camera))
      renderer.setRenderTarget(null)
      car.reflect(false)
      scene.add(car.root)
    }
    await Promise.all(jobs)
  }

  private model(key: CarKey, style: Style): CarModel {
    const id = buildKey(key, style)
    let m = this.models.get(id)
    if (m) {
      this.models.delete(id)
      m.dress(style)
    } else m = createCar(key, this.spec, this.lights, this.touch ? 0.7 : 1, style)
    this.models.set(id, m) // oxirgi ishlatilgan — ro'yxat oxirida
    return m
  }

  /** Garajda mashinani qo'l bilan aylantirish. */
  twist(by: number): void {
    this.wantedTurn += by
  }

  /** Tuningda tanlangan qism ko'rinadigan burchak; null — odatdagi turish. Eng yaqin yo'ldan buriladi. */
  pose(slot: Slot | null): void {
    this.showing = slot
    const to = (slot && POSE[slot]) ?? 0
    this.wantedTurn = to + TAU * Math.round((this.turn - to) / TAU)
  }

  /** Shu ish tugaguncha `ready` kutadi (raqiblar modeli va hokazo). */
  wait(job: Promise<unknown>): void {
    const all = Promise.all([this.coming, job]).then(() => { if (this.coming === all) this.coming = null }, console.error)
    this.coming = all
  }

  /** Modeli hali yuklanmagan mashina kelguncha oldingisi turadi. */
  setCar(key: CarKey, spec: CarSpec, style: Style): void {
    const turn = ++this.asked
    if (!modelOf(key)) return this.wait(loadModel(key).then(() => { if (turn === this.asked) this.put(key, spec, style) }))
    this.put(key, spec, style)
  }

  private put(key: CarKey, spec: CarSpec, style: Style): void {
    this.spec = spec
    const next = this.model(key, style)
    if (next === this.car) return
    this.scene.remove(this.car.root)
    this.car = next
    this.scene.add(next.root)
    for (const [k, m] of this.models)
      if (this.models.size > KEEP && m !== next) { m.dispose(); this.models.delete(k) }
  }

  setGhost(ghost: GhostCar | null): void {
    if (this.ghost) { this.scene.remove(this.ghost.root); this.ghost.dispose() }
    this.ghost = ghost
    if (ghost) this.scene.add(ghost.root)
  }

  /** Arvohning joyi; ekrandan uzoqda chizilmaydi. */
  moveGhost(prev: Pose, next: Pose, alpha: number, power: number): void {
    this.ghost?.move(prev, next, alpha, Math.abs(next.v[0] - this.look.x) < 90 ? power : 0)
  }

  /** Onlayn poygadagi raqiblar; bo'sh ro'yxat hammasini olib tashlaydi. */
  setRivals(cars: RivalCar[]): void {
    for (const { car, contact } of this.rivals) {
      this.scene.remove(car.root, contact.mesh)
      car.dispose()
      contact.dispose()
    }
    this.rivals = cars.map((car) => {
      const contact = new ContactShadow()
      contact.fit(car.foot)
      this.scene.add(car.root, contact.mesh)
      return { car, contact }
    })
  }

  moveRivals(dt: number): void {
    // Yaqin turganlar alohida qatorlarga ajraladi; ajralgani ancha uzoqlashgandagina qaytadi, chegarada titramaydi.
    const placed: { x: number; level: number }[] = []
    for (const { car, contact } of this.rivals) {
      const [x, y] = car.rival.at
      let level = 0
      while (placed.some((p) => p.level === level && Math.abs(p.x - x) < (car.level > level ? 7 : 5.2))) level++
      placed.push({ x, level })
      if (!car.root.visible) car.row = level
      car.level = level
      car.row += (level - car.row) * (1 - Math.exp(-5 * dt))
      car.move(Math.abs(x - this.look.x) < 70, 1.25)
      if (!car.root.visible) { contact.mesh.visible = false; continue }
      const span = this.track.spans.find((d) => x > d.x0 && x < d.x1 && y > deckLine(d, x))
      const floor = (at: number) => (span && at > span.x0 && at < span.x1 ? deckLine(span, at) : this.track.heightAt(at))
      contact.update(x, car.lane, floor, y - floor(x) - car.radius, SHADE)
    }
  }

  /** Barmoq yoki sichqoncha bilan aylantirish: `turn`, `lift` — radian, `zoom` — ko'paytirgich. */
  spin(turn: number, lift: number, zoom: number): void {
    const o = (this.orbit ??= { yaw: 0.05, pitch: 0.12, dist: clamp(this.look.dist, 8, 14) })
    o.yaw = clamp(o.yaw + turn, -ORBIT.yaw, ORBIT.yaw)
    o.pitch = clamp(o.pitch + lift, ORBIT.low, ORBIT.high)
    o.dist = clamp(o.dist * zoom, ORBIT.near, ORBIT.far)
  }

  /** Oxirgi kadrni katta o'lchamda qayta chizib, rasm qilib beradi. */
  async photo(draw: () => void, width = 1920): Promise<Blob> {
    const { renderer, canvas } = this
    const ratio = renderer.getPixelRatio()
    const [w, h] = [canvas.clientWidth || 1, canvas.clientHeight || 1]
    renderer.setPixelRatio(Math.max(ratio, Math.min(3, width / Math.max(w, h))))
    renderer.setSize(w, h, false)
    this.sizeTargets()
    draw()
    // Chizilgan kadr shu vazifa ichida nusxalanadi: keyin brauzer uni tozalab yuboradi.
    const done = new Promise<Blob>((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('Rasm olinmadi'))), 'image/jpeg', 0.92))
    this.resize()
    draw()
    return done
  }

  /** Menyu mashinaga qoldirgan joy; o'zgarsa, kamera silliq ko'chadi. */
  setFrame(to: Frame, dt: number): void {
    const f = this.frame
    const k = f.w === 1 && f.h === 1 ? 1 : 1 - Math.exp(-7 * dt)
    this.frame = { x: lerp(f.x, to.x, k), y: lerp(f.y, to.y, k), w: lerp(f.w, to.w, k), h: lerp(f.h, to.h, k) }
  }

  /** Tanga, olmos, kanistr va ko'priklar uchun ko'rinish. */
  event(e: SimEvent): void {
    if (e.kind === 'coin' || e.kind === 'fuel' || e.kind === 'gem') this.items.pop(e.kind, e.x, e.y, e.value)
    else if (e.kind === 'crack') for (let i = 0; i < 5; i++) this.dust.emit(e.x + (Math.random() - 0.5) * 3, e.y - 0.1, 0, 0.3, SPLINTER)
    else if (e.kind === 'break') for (let i = 0; i < 34; i++) this.dust.emit(e.x + (Math.random() - 0.5) * 9, e.y - Math.random() * 1.6, (Math.random() - 0.5) * 2, 0.8 + Math.random(), SPLINTER)
  }

  setQuality(q: Quality): void {
    this.quality = q
    this.setWeather()
    const s = QUALITY[q]
    const on = s.shadow > 0
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.needsUpdate = true
      })
    }
    this.key.castShadow = on
    if (on && this.key.shadow.mapSize.x !== s.shadow) {
      this.key.shadow.mapSize.set(s.shadow, s.shadow)
      this.key.shadow.map?.dispose()
      this.key.shadow.map = null
    }
    this.stale = true
  }

  /** Yangi yurish: kamera darhol startga keladi. */
  snap(pose: Pose): void {
    Object.assign(this.look, { x: pose.v[0], y: pose.v[1], ahead: 4, dist: 17 })
    this.under = 0
  }

  /** intro: 0…1 — garajdagi ochilish sahnasi; garage: 1 — menyu, 0 — o'yin, oralig'i — kamera ko'chishi. */
  render(prev: Pose, next: Pose, alpha: number, stage: Stage, dt: number, intro: number, garage: number): void {
    if (this.stale) this.resize()
    const { state } = stage
    this.garage = garage
    const n = this.now
    for (let i = 0; i < 9; i++) {
      let d = next.v[i] - prev.v[i]
      if (isAngle(i)) d -= TAU * Math.round(d / TAU)
      n[i] = prev.v[i] + d * alpha
    }
    this.clock += dt
    const { car, look } = this
    const [x, y, angle] = n
    car.body.position.set(x - Math.sin(angle) * car.lift, y + Math.cos(angle) * car.lift, 0)
    car.body.rotation.z = angle
    for (const [g, hub, o] of [[car.front, car.frontHub, 3], [car.rear, car.rearHub, 6]] as const) {
      g.position.set(n[o], n[o + 1], 0)
      g.rotation.z = n[o + 2]
      hub.position.copy(g.position)
      hub.rotation.z = angle
    }
    // Garaj supasi: butun mashina o'z o'rni atrofida aylanadi. Yo'lda burchak doim nol.
    this.turn += (this.wantedTurn - this.turn) * (1 - Math.exp(-5 * dt))
    const swing = this.theme ? 0 : this.turn
    this.table.makeRotationY(swing).setPosition(x - x * Math.cos(swing), 0, x * Math.sin(swing))
    car.root.matrixAutoUpdate = false
    car.root.matrix.copy(this.table)
    car.root.matrixWorldNeedsUpdate = true
    // Chiroqlar birinchi yorug'lik chizig'i kapotdan o'tganda yonadi.
    const lit = smoothstep(intro, 0.2, 0.27)
    car.headLamp.emissiveIntensity = lit * 4.5
    car.tailLamp.emissiveIntensity = lit * (state.braking ? 6 : 1.7)
    for (const o of car.crew) o.visible = garage < 0.5 || car.capped
    const lean = clamp((state.front.travel - state.rear.travel) * 2.2, -0.25, 0.25)
    car.head.rotation.z += (lean - car.head.rotation.z) * Math.min(1, dt * 10)

    this.emitDust(state, Math.min(1, dt * 60), garage > 0.5)
    this.dust.update(dt)
    const [px, py, pz] = car.pipe
    const [ca, sa] = [Math.cos(angle), Math.sin(angle)]
    this.flame.set(garage > 0.5 ? 0 : state.boost, this.clock, car.body.position.x + px * ca - py * sa, car.body.position.y + px * sa + py * ca, pz, angle)
    const soar = garage > 0.5 || state.airborne < 0.05 || state.flight <= 0 ? 0 : state.boost
    const under = this.spec.wheel.radius * 0.7
    this.jets.forEach((jet, i) => jet.set(soar, this.clock + i * 0.37, n[3 + i * 3] + sa * under, n[4 + i * 3] - ca * under, 0.62, angle + 1.5708))
    this.party.update(dt, state.chassis.x, state.chassis.y)
    this.items.update(stage, x, dt)
    this.terrain.spans?.update(stage.bridges, x, state.tick, [{ x: n[3], contact: state.front.contact }, { x: n[6], contact: state.rear.contact }], this.clock)

    const speed = Math.max(0, state.speed)
    const portrait = this.camera.aspect < 1
    const k = (rate: number) => 1 - Math.exp(-rate * dt)
    look.x += (x - look.x) * k(14)
    look.y += (y - look.y) * k(state.airborne > 0 ? 4 : 6.5)
    look.ahead += ((portrait ? 1.3 : 3.1) + speed * (portrait ? 0.05 : 0.16) - look.ahead) * k(1.6)
    const height = y - this.track.heightAt(x)
    // Tik ekranda masofa kenglikka moslanadi: kvadratga yaqin oynada mashina maydalashib ketmaydi.
    const near = portrait ? clamp(12 / this.camera.aspect, 12.5, 20) : 11.5
    look.dist += (near + speed * 0.27 + Math.min(height, 20) - look.dist) * k(1.8)
    // Baland uchganda kamera pastroqqa qaraydi: qo'nadigan yo'l kadrdan chiqib ketmaydi.
    this.sink += ((state.airborne > 0.4 ? clamp(height - 3, 0, 18) * 0.44 : 0) - this.sink) * k(2.2)
    const cx = look.x + look.ahead
    const over = this.track.spans.some((s) => x > s.x0 - 9 - speed * 0.5 && x < s.x1 - 5) ? 1 : 0
    this.under += (over - this.under) * k(2.4)
    const dist = look.dist + this.under * 3.5
    this.eye.set(cx - 1.2, look.y + 1.9 + look.dist * 0.1 - this.under * 2.1 - this.sink, dist)
    const drop = this.touch && !portrait ? 0.09 : 0
    this.eye.y -= look.dist * drop * 0.5
    this.aim.set(cx, look.y + 1.05 + look.dist * (0.035 - drop) - this.under * 2 - this.sink, 0)
    let fov = portrait ? 44 : 32
    if (garage > 0) {
      this.garageCamera(intro, x, y, 1 - (1 - garage) ** 2 * (1 + 2 * garage))
      fov = lerp(fov, 32, garage)
    } else if (this.camera.view) this.camera.clearViewOffset()
    if (this.orbit && garage === 0) {
      const { yaw, pitch, dist } = this.orbit
      const cos = Math.cos(pitch)
      this.aim.set(x, y + 0.35, 0)
      this.eye.set(x + Math.sin(yaw) * cos * dist, y + 0.35 + Math.sin(pitch) * dist, Math.cos(yaw) * cos * dist)
      // Kamera yo'l ostiga tushib ketmaydi.
      this.eye.y = Math.max(this.eye.y, this.track.heightAt(this.eye.x) + (this.eye.z > 3 ? -0.1 : 0.3))
      fov = 36
    }
    if (this.debugCamera) {
      const { from, to } = this.debugCamera
      this.eye.set(x + from[0], y + from[1], from[2])
      this.aim.set(x + to[0], y + to[1], to[2])
      fov = this.debugCamera.fov ?? 32
    }
    if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix() }
    this.camera.position.copy(this.eye)
    this.camera.lookAt(this.aim)

    const deck = stage.deckBelow(x, y)
    const ground = deck ? deckLine(deck, x) : this.track.heightAt(x)
    const tilt = deck ? (deck.y1 - deck.y0) / (deck.x1 - deck.x0) : this.track.slopeAt(x)
    const lift = y - ground - this.spec.wheel.radius
    this.key.target.position.set(x, y, 0)
    const [kx, ky, kz] = this.theme?.key.from ?? [-4, 26, 7]
    this.key.position.set(x + kx, y + ky, kz)
    this.contact.fit(car.foot)
    this.contact.update(x, 0, (at) => (deck && at > deck.x0 && at < deck.x1 ? deckLine(deck, at) : this.track.heightAt(at)), lift, SHADE, swing)
    if (car.rainbow) car.neon!.setHSL((this.clock * 0.09) % 1, 1, 0.55)
    else if (car.wave) car.neon!.lerpColors(...car.wave, 0.5 - 0.5 * Math.cos(this.clock * 1.5))
    this.pool.set(car.neon && this.hue.copy(car.neon), lit * clamp(1.05 - lift * 0.4, 0, 1) * (this.theme?.day ? 0.6 : 0.55), car.half)
    this.pool.mesh.position.set(x, ground + 0.03, 0)
    this.pool.mesh.rotation.set(0, swing, Math.atan(tilt))
    this.terrain.update(cx, this.clock)
    this.terrain.uniforms.car.value.set(x, y, 0)
    this.terrain.uniforms.heading.value.set(Math.cos(angle), Math.sin(angle))
    for (const w of this.weather) w.update(cx, look.y, this.clock, this.dust.scale)

    this.terrain.dim(1 - 0.82 * smoothstep(garage, 0.2, 0.9))
    this.moveLamps(x, ground, intro)
    this.renderReflection(x, ground, tilt, !deck)
    this.lights.upload()
    this.renderer.render(this.scene, this.camera)
  }

  /** Yuqoridan tumshuq oldiga, eshik bo'ylab pastga, so'ng garaj turishiga. `weight` — o'yin kamerasi bilan aralashma. */
  private garageCamera(t: number, x: number, y: number, weight: number): void {
    const from: [number, number, number][] = [[4.7, 2.9, 1.5], [4.3, 2.5, 2.7], [3.0, 1.15, 4.6], [0.7, 0.12, 5.9], [-0.4, 0.12, 6.2], [2.3, 0.75, 5.8]]
    const to: [number, number, number][] = [[0.7, 0.25, 0], [0.6, 0.25, 0], [0.35, 0.22, 0], [0, 0.22, 0], [0, 0.25, 0], [0, 0.28, 0]]
    const at = (list: [number, number, number][], s: number, axis: number) => {
      const p = clamp(s, 0, 1) * (list.length - 1)
      const i = Math.min(Math.floor(p), list.length - 2)
      const f = p - i
      const g = (k: number) => list[clamp(k, 0, list.length - 1)][axis]
      const [a, b, c, d] = [g(i - 1), g(i), g(i + 1), g(i + 2)]
      return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))
    }
    const s = smoothstep(t, 0.02, 1)
    const settled = smoothstep(t, 0.8, 1)
    // Mashina bo'sh joyga sig'adigan masofa: eni va balandligi bo'yicha.
    const { frame, camera } = this
    const view = 2 * Math.tan((16 * Math.PI) / 180)
    const tall = 0.75 + this.reachTop
    const need = Math.max((this.car.half * 2.18) / (view * camera.aspect * frame.w), (tall * 1.25) / (view * frame.h))
    const zoom = Math.max(1, lerp(Math.min(need / 6.3, 1.35), need / 6.3, settled))
    const sway = Math.sin(this.clock * 0.22) * 0.55 * settled
    const eye: [number, number, number] = [at(from, s, 0) * zoom + sway * zoom, at(from, s, 1) * zoom + sway * 0.08, at(from, s, 2) * zoom]
    const aim: [number, number, number] = [at(to, s, 0), at(to, s, 1) + (this.reachTop - 0.85) * 0.35, 0]
    this.eye.set(lerp(this.eye.x, x + eye[0], weight), lerp(this.eye.y, y + eye[1], weight), lerp(this.eye.z, eye[2], weight))
    this.aim.set(lerp(this.aim.x, x + aim[0], weight), lerp(this.aim.y, y + aim[1], weight), lerp(this.aim.z, 0, weight))
    this.eye.y = Math.max(this.eye.y, this.track.heightAt(this.eye.x) + 0.3)
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    camera.setViewOffset(w, h, (0.5 - frame.x - frame.w / 2) * w * weight, (0.5 - frame.y - frame.h / 2) * h * weight, w, h)
  }

  /** Mashina tomining o'q ustidagi balandligi. */
  private get reachTop(): number {
    return Math.max(...this.spec.cabin.map((p) => p[1]))
  }

  private moveLamps(x: number, ground: number, intro: number): void {
    const L = this.lights
    const theme = this.theme?.lamps ?? 1
    const on = smoothstep(intro, 0.22, 0.55) * theme
    const drift = Math.sin(this.clock * 0.35) * 0.9
    // 0 — yelka bo'ylab uzun chiziq, 1 — kapot va tom uchun orqa panel, 2 — tepa panel.
    L.set(0, [x + drift, ground + 6.2, 7.5], [10, 0, 0], [0, 0.42, -0.42], 1.2 * on)
    L.set(1, [x - drift, ground + 6.5, -17], [15, 0, 0], [0, 0.5, 0], 0.8 * on)
    L.set(2, [x + drift * 0.6, ground + 8, -1.5], [7, 0, 0], [0, 0, 0.35], 0.8 * on)
    // Yo'ldagi darvozalar garajda so'nib turadi va haydash boshlanganda yonadi.
    const road = this.theme ? theme : clamp(1 - this.garage * 2, 0, 1)
    const show = clamp(this.garage * 2 - 1, 0, 1)
    if (road > 0 || this.theme) {
      const first = Math.floor(x / GANTRY) * GANTRY
      for (let i = 0; i < 2; i++) {
        const a = first + i * GANTRY
        const top = this.track.heightAt(a)
        L.set(3 + i, [a, top + 7.5, 0], [0, 0, 10], [0.5, 0, 0], 1.1 * road * (1 - smoothstep(Math.abs(a - x), 15, GANTRY)))
        const b = first + (i - 0.5) * GANTRY + (x - first > GANTRY / 2 ? GANTRY : 0)
        L.set(5 + i, [b, this.track.heightAt(b) + 1, 18], [0, 11, 0], [0.55, 0, 0], 0.62 * road * (1 - smoothstep(Math.abs(b - x), 16, GANTRY)))
      }
      return
    }
    // Garaj: ko'ndalang chiziq kapotni kesib o'tadi, keyin tik panel eshiklar bo'ylab yuradi.
    let over: number
    let along: number
    let bright: number
    let side: number
    if (intro < 1) {
      over = lerp(8.5, -5, smoothstep(intro, 0.02, 0.52))
      along = clamp((intro - 0.44) / 0.4, 0, 1)
      bright = 1.25
      side = 0.9 * smoothstep(intro, 0.42, 0.48) * (1 - smoothstep(intro, 0.82, 0.9))
      this.sweep = this.clock
    } else {
      const phase = (((this.clock - this.sweep) * this.car.strip) / 11) % 1
      const fade = (v: number) => smoothstep(v, 0, 0.12) * (1 - smoothstep(v, 0.88, 1))
      const p = clamp(phase / 0.62, 0, 1)
      const q = clamp((phase - 0.4) / 0.6, 0, 1)
      over = lerp(7.5, -7.5, p)
      along = q
      bright = 1.25 * fade(p)
      side = 0.9 * fade(q)
    }
    L.set(3, [x + over, ground + 4.6, 0], [0, 0, 7], [0.34, 0, 0], bright * show)
    L.set(4, [x, ground + 7, 0], [0, 0, 7], [0.4, 0, 0], 0)
    // Panel joyi aks eshikning qaysi nuqtasida ko'rinishi kerakligidan hisoblanadi.
    const spot = x + lerp(2.1, -2.3, along)
    const eye = this.camera.position
    const reach = spot + (spot - eye.x) * (11.1 / Math.max(1, eye.z - 0.9))
    L.set(5, [reach, ground + 1, 12], [0, 9, 0], [0.42, 0, 0], side * show)
    L.set(6, [x, ground, 18], [0, 9, 0], [0.5, 0, 0], 0)
  }
  private sweep = 0

  /** Pol tekisligiga ko'zgu qilingan mashina alohida kichik rasmga chiziladi. */
  private renderReflection(x: number, ground: number, slope: number, onRoad: boolean): void {
    const u = this.terrain.uniforms
    const { renderer, car } = this
    // Aks faqat jilolangan yoki ho'l yerda kerak: quruq xaritada ikkinchi chizish bo'lmaydi.
    const shiny = onRoad && [x - 3, x, x + 3].some((at) => this.terrain.looks[this.track.surfaceAt(at)].gloss > 0.3)
    u.mirrorOn.value = QUALITY[this.quality].reflection > 0 && shiny ? 1 : 0
    if (!u.mirrorOn.value) return
    const l = Math.hypot(slope, 1)
    const nx = -slope / l
    const ny = 1 / l
    const d = nx * x + ny * ground
    this.mirror.set(1 - 2 * nx * nx, -2 * nx * ny, 0, 2 * nx * d, -2 * nx * ny, 1 - 2 * ny * ny, 0, 2 * ny * d, 0, 0, 1, 0, 0, 0, 0, 1)
    this.lights.upload(this.mirror)
    const shadows = renderer.shadowMap.enabled
    this.mirrorScene.add(car.root)
    car.reflect(true)
    car.root.matrixAutoUpdate = false
    car.root.matrix.multiplyMatrices(this.mirror, this.table)
    car.root.updateMatrixWorld(true)
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(this.target)
    renderer.setClearColor(0x000000, 0)
    renderer.clear()
    this.camera.layers.disable(INSIDE)
    renderer.render(this.mirrorScene, this.camera)
    this.camera.layers.enable(INSIDE)
    renderer.setRenderTarget(null)
    renderer.shadowMap.autoUpdate = shadows
    this.scene.add(car.root)
    car.reflect(false)
    car.root.matrix.copy(this.table)
    car.root.updateMatrixWorld(true)
  }

  /** share — 1/60 soniyaga nisbatan kadr ulushi: pauzada chang chiqmaydi, sekin takrorda kam chiqadi. */
  private emitDust(s: SimState, share: number, parked: boolean): void {
    const { smoke } = this.car
    if (smoke === 'rainbow') this.puff.setHSL((this.clock * 0.35) % 1, 1, 0.6)
    else if (Array.isArray(smoke)) this.puff.lerpColors(...smoke, Math.random())
    else if (smoke) this.puff.copy(smoke)
    if (parked) {
      // Garajda tutun faqat uni tanlayotganda ko'rinadi.
      if (smoke && this.showing === 'smoke' && Math.random() < 0.55 * share) {
        const side = this.turn
        this.dust.emit(s.rear.x - Math.cos(side) * 0.2, s.rear.y - 0.26, -Math.cos(side) * 1.6, 0.7, this.puff, 1.6)
      }
      return
    }
    for (const w of [s.front, s.rear]) {
      if (!w.contact) continue
      // Yumshoq yer yurganda ham changiydi, ho'l yer sachraydi.
      const { natural } = SURFACES[w.surface]
      const wet = !!this.theme && this.terrain.looks[w.surface].gloss > 0.9
      const slip = Math.abs(w.slip)
      const rate = Math.min(0.9, (slip > 1.2 ? slip * 0.12 : 0) + (natural ? Math.abs(s.speed) * 0.022 : wet ? Math.abs(s.speed) * 0.03 : 0))
      if (Math.random() < rate * share) this.dust.emit(w.x - 0.15, w.y - 0.28, s.speed * 0.25 - Math.sign(s.speed) * 0.8, wet ? 1.3 : 0.5, this.dusts[w.surface])
      // Rangli tutun: g'ildirak sirpanganda quyuq, oddiy yurganda ingichka iz.
      if (smoke && w === s.rear && Math.random() < Math.min(0.9, 0.12 + slip * 0.3) * Math.min(1, Math.abs(s.speed) * 0.4 + slip) * share)
        this.dust.emit(w.x - 0.2, w.y - 0.26, s.speed * 0.2 - 0.6, 0.5, this.puff, 1.5)
    }
  }

  private resize(): void {
    this.stale = false
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    const q = QUALITY[this.quality]
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, q.pixelRatio))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.sizeTargets()
  }

  /** Aks va chang o'lchami rasm o'lchamiga bog'liq. */
  private sizeTargets(): void {
    const { reflection } = QUALITY[this.quality]
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.terrain.uniforms.resolution.value.copy(size)
    if (reflection > 0) this.target.setSize(Math.max(4, Math.round(size.x * reflection)), Math.max(4, Math.round(size.y * reflection)))
    this.dust.setScale(size.y, this.camera.aspect < 1 ? 44 : 32)
  }
}
