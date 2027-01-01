import * as RAPIER from '@dimforge/rapier2d-deterministic'
import type { CarSpec } from '@sr/content'
import { bridgeBelow, deckLine, DECK_THICKNESS, FRAIL, NOSE, patience, SAFE_SPEED, type BridgeState, type Line } from './decks.ts'
import { clamp, dcos, dsin } from './dmath.ts'
import type { ItemKind } from './items.ts'
import { Steering } from './steer.ts'
import { BOARDS, type Track } from './track.ts'
import { DASH, DEFAULT_TUNING, GROUND_GROUPS, Vehicle, WEB, type Input, type Tuning, type WheelState } from './vehicle.ts'

export const DT = 1 / 120
/**
 * Rapier bir qadamda jismni π/4 dan ortiq burmaydi: 240 Hz da g'ildirak 188 rad/s (~240 km/soat) da qotib qolardi.
 * Shuning uchun g'ildirak tezlashgani sari qadam mayda bo'laklarga bo'linadi: sekin yurishda telefon bekorga ishlamaydi.
 */
const substeps = (spin: number) => (spin < 140 ? 2 : spin < 280 ? 4 : 6)
/** Tomi yerga tegsa yurish shu zahoti tugaydi. Yonboshlab yoki qisilib qolgan mashinaga shuncha soniya beriladi. */
export const TIPPED_S = 0.5
/** Salto shundan qiya tushsa (yer bilan orasidagi burchak kosinusi, 65°), mashina o'nglanib ketmaydi — portlaydi. */
const BOTCHED = 0.42
export const WEDGED_S = 2
/** Singan ko'prikdan tushayotgan mashinani bosib turilgan gaz ag'darib yubormasin: ikkala o'q shuncha soniya yerda tursa, pedal qaytadi. */
const FALL = { most: 3, settled: 0.15 }
/** To'rdan bo'shagan mashina shuncha soniya ag'darilgan hisoblanmaydi: to'r hech kimning yurishini tugatmaydi. */
const FREED = 1.2
/** Mashina o'rtasidan shuncha metr yondagi buyum ham olinadi: bitta qatorda yurgan mashina shu qatordagisini to'la oladi. */
const REACH = 1.75
const IDLE: Input = { gas: false, brake: false }
export const CHECKPOINT_M = 500
export const REWARD = { bridge: 10, checkpoint: 40, checkpointFuel: 0.3, finish: 150, air: 5, flip: 50, nextFlip: 120, clean: 1.25 }
/**
 * Silliq qo'nish: shuncha soniya uchgan mashinaning ikkala g'ildiragi `gap` soniya ichida yerga tegsa, u oldinga otiladi.
 * Ketma-ket silliq qo'nishlar sanaladi: har biri trik tangasini `step` ga ko'paytiradi, `most` tagacha. Qiyshiq qo'nish hisobni nolga tushiradi.
 */
export const SMOOTH = { air: 0.45, gap: 0.03, step: 0.25, most: 5 }
const TAU = 6.283185307179586

/** empty — benzin tugab to'xtadi. */
export type Status = 'running' | 'crashed' | 'empty' | 'finished'

export type SimEvent =
  | { kind: ItemKind; x: number; y: number; /** Qaysi qatorda turgan. */ z?: number; value: number }
  /** Ko'prik qirsilladi, sindi yoki undan eson-omon o'tildi. */
  | { kind: 'crack' | 'break' | 'crossed'; x: number; y: number; value: number }
  | { kind: 'checkpoint'; metres: number; value: number }
  | { kind: 'trick'; flips: number; air: number; clean: boolean; value: number }
  /** Silliq qo'nildi; `value` — ketma-ket nechanchisi. */
  | { kind: 'smooth'; value: number }
  | { kind: 'damage'; value: number }

export interface SimState {
  tick: number
  time: number
  status: Status
  /** Startdan eng uzoq borilgan masofa, metr. */
  distance: number
  /** 1 — to'la bak. */
  fuel: number
  /** 1 — to'la nitro baloni. */
  nitro: number
  /** Kabina mustahkamligi, 100 → 0. */
  cabin: number
  coins: number
  /** Shu yurishda olingan olmoslar. */
  gems: number
  flips: number
  chassis: { x: number; y: number; angle: number }
  /** Yo'l o'rtasidan yonga (o'ngga +), metr; burunning yonga burilishi, rad; rul −1…1. */
  z: number
  yaw: number
  steer: number
  front: WheelState
  rear: WheelState
  speed: number
  rpm: number
  gear: number
  throttle: number
  /** Turboning kuchi, 0…1. */
  boost: number
  /** Silliq qo'nishdan keyingi otilishning qolgani, 1 → 0. */
  dash?: number
  /** Ketma-ket silliq qo'nishlar soni. */
  combo?: number
  braking: boolean
  airborne: number
  /** Yonboshda yoki qimirlay olmay yotgan vaqt, soniya. */
  stuck: number
  /** O'rgimchak to'riga o'ralgan. */
  web?: boolean
}

interface Bridge extends BridgeState {
  /** Baland ko'prik: tagidan ham yo'l o'tadi. */
  high: boolean
  passed: boolean
  collider: RAPIER.Collider
}

export interface SimOptions { track: Track; car: CarSpec; tuning?: Partial<Tuning>; startX?: number }

export class Simulation {
  readonly track: Track
  readonly state: SimState
  readonly vehicle: Vehicle
  readonly world: RAPIER.World
  /** Tanga va kanistr olingan qadam, 0 — hali yo'lda. track.items bilan bir xil tartibda. */
  readonly taken: Uint32Array
  /** Baland ko'priklar, keyin sinadigan ko'priklar: track.decks va track.spans tartibida. */
  readonly bridges: Bridge[] = []
  /** Ekran uchun hodisalar; o'qigan tomon tozalaydi. */
  events: SimEvent[] = []
  private readonly reach: { x0: number; x1: number; y0: number; y1: number }
  private cursor = 0
  private readonly steering = new Steering()
  /** Keyingi nazorat nuqtasining tartib raqami. */
  private checkpoint = 1
  private dry = 0
  private still = 0
  /** Ostidagi ko'prik singan: mashina yerga o'tirguncha shuncha qadam pedal ishlamaydi. */
  private falling = 0
  private landed = 0
  /** To'r va undan keyingi himoya yana shuncha soniya. */
  private safe = 0
  private readonly trick = { air: 0, turn: 0, settle: -1, clean: false }
  private digest = 0x811c9dc5
  private readonly view = new DataView(new ArrayBuffer(8))

  constructor(options: SimOptions) {
    const { track, car } = options
    this.track = track
    this.world = new RAPIER.World({ x: 0, y: -9.81 })
    this.world.integrationParameters.numSolverIterations = 4

    // Bir tomonlama polilin: yer pastda, shuning uchun nuqtalar o'ngdan chapga beriladi.
    const n = track.xs.length
    const points = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      points[i * 2] = track.xs[n - 1 - i]
      points[i * 2 + 1] = track.ys[n - 1 - i]
    }
    const ground = this.world.createCollider(
      RAPIER.ColliderDesc.polyline(points, null, RAPIER.PolylineFlags.ORIENTED)
        .setFriction(1).setRestitution(0).setCollisionGroups(GROUND_GROUPS))
    // Trassaning ikki chetidagi devor.
    for (const x of [track.xs[0], track.xs[n - 1]])
      this.world.createCollider(RAPIER.ColliderDesc.cuboid(0.5, 60)
        .setTranslation(x, track.heightAt(x)).setFriction(0).setCollisionGroups(GROUND_GROUPS))

    const startX = options.startX ?? track.startX
    this.vehicle = new Vehicle(this.world, ground, track, car, { ...DEFAULT_TUNING, ...options.tuning }, startX)
    this.taken = new Uint32Array(track.items.length)
    for (const line of track.decks) {
      const { x0, y0, x1, y1 } = line
      this.slab(line, true, [x0 - NOSE.length, y0 - NOSE.drop, x0, y0, x1, y1, x1, y1 - DECK_THICKNESS, x0, y0 - NOSE.drop - 0.05])
    }
    for (const line of track.spans) {
      // Ikki cheti yo'lga biroz kirib turadi va egiladi: g'ildirak qirrani sezmaydi.
      const { x0, y0, x1, y1 } = line
      this.slab(line, false, [x0 - 1, y0 - 0.04, x0, y0, x1, y1, x1 + 1, y1 - 0.04, x1 + 1, y1 - DECK_THICKNESS, x0 - 1, y0 - DECK_THICKNESS])
    }
    const shape = [...car.hull, ...car.cabin]
    this.reach = {
      x0: Math.min(...shape.map((p) => p[0])) - 0.3, x1: Math.max(...shape.map((p) => p[0])) + 0.3,
      y0: -car.wheel.radius - 0.2, y1: Math.max(...shape.map((p) => p[1])) + 0.35,
    }
    const v = this.vehicle
    this.state = {
      tick: 0, time: 0, status: 'running', distance: 0, fuel: 1, nitro: 1, cabin: 100, coins: 0, gems: 0, flips: 0,
      chassis: { x: startX, y: v.chassis.translation().y, angle: 0 }, z: this.steering.z, yaw: 0, steer: 0,
      front: v.wheels.front.state, rear: v.wheels.rear.state,
      speed: 0, rpm: v.rpm, gear: 1, throttle: 0, boost: 0, braking: false, airborne: 0, stuck: 0,
    }
  }

  /** Oxirgi o'tilgan nazorat nuqtasi, metr; 0 — hali yo'q. */
  get checkpointAt(): number {
    return (this.checkpoint - 1) * CHECKPOINT_M
  }

  /**
   * Oxirgi nazorat nuqtasidan (u hali bo'lmasa — startdan) davom etish: yangi dunyo, to'la bak, butun kabina; tanga va vaqt saqlanadi,
   * masofa shu nuqtadan qayta sanaladi: tepadagi son mashina turgan joyni ko'rsatadi.
   * Hammasi eski hisobdangina kelib chiqadi, shuning uchun yozuv qayta o'ynatilganda ham bir xil takrorlanadi.
   */
  resume(): Simulation {
    const { state: s, track, vehicle } = this
    const next = new Simulation({ track, car: vehicle.car, tuning: vehicle.tuning, startX: restartSpot(track, this.checkpointAt) })
    next.taken.set(this.taken)
    Object.assign(next.state, { tick: Math.round(s.time / DT), time: s.time, distance: this.checkpointAt, coins: s.coins, gems: s.gems, flips: s.flips })
    next.checkpoint = this.checkpoint
    next.steering.z = next.state.z = s.z
    next.digest = this.digest
    // Ko'priklar yangidan qurilgan, lekin o'tganlik mukofoti ikki marta berilmaydi.
    this.bridges.forEach((b, i) => { next.bridges[i].passed = b.passed })
    return next
  }

  /** Shu tartib raqamidan oldingi buyumlar ortda qolgan. */
  get ahead(): number {
    return this.cursor
  }

  took(i: number): boolean {
    return this.taken[i] > 0
  }

  /** Yo'ldagi tangalar qiymatining yig'ilgan qismi, 0…1. Fizikaga va yozuvga ta'sir qilmaydi. */
  haul(): number {
    let [all, got] = [0, 0]
    this.track.items.forEach((item, i) => {
      if (item.kind !== 'coin') return
      all += item.value
      if (this.taken[i]) got += item.value
    })
    return all ? got / all : 0
  }

  private slab(line: Line, high: boolean, points: number[]): void {
    const collider = this.world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(points))!
      .setFriction(1).setRestitution(0).setCollisionGroups(GROUND_GROUPS))
    this.bridges.push({ line, high, strain: 0, broke: 0, at: 0, passed: false, collider })
  }

  step(input: Input): void {
    const { state: s, vehicle: v } = this
    // Tugaganidan keyin mashina o'zi to'xtaydi, tugmalar ishlamaydi.
    const running = s.status === 'running'
    const web = running && input.web === true
    this.safe = web ? FREED : Math.max(0, this.safe - DT)
    const active: Input = running ? (this.falling || web ? IDLE : input) : { gas: false, brake: s.status !== 'crashed' && v.speed > 0.8 }
    this.crossBridges()
    const before = { x: v.chassis.linvel().x, y: v.chassis.linvel().y }
    const parts = substeps(Math.max(Math.abs(v.wheels.front.body.angvel()), Math.abs(v.wheels.rear.body.angvel())))
    this.world.timestep = DT / parts
    for (let i = 0; i < parts; i++) {
      const { fuel } = v
      v.control(active, DT / parts)
      if (web) { v.tangle(DT / parts); v.fuel = Math.min(1, fuel + (WEB.fuel * DT) / parts) }
      this.world.step()
      v.read(DT / parts)
    }

    const p = v.chassis.translation()
    const angle = v.chassis.rotation()
    const vel = v.chassis.linvel()
    s.tick++
    s.time = s.status === 'running' ? s.tick * DT : s.time
    s.chassis.x = p.x
    s.chassis.y = p.y
    s.chassis.angle = angle
    // Havoda shu tugmalar mashinani aylantiradi; burilib turib sakragan bo'lsa, rul o'sha holatda kutadi.
    this.steering.step((active.right ? 1 : 0) - (active.left ? 1 : 0), vel.x, v.wheels.front.state.contact || v.wheels.rear.state.contact, v.airborne > 0, v.wheels.front.state.surface, s.status === 'crashed', DT)
    s.z = this.steering.z
    s.yaw = this.steering.yaw
    s.steer = this.steering.wheel
    s.speed = v.speed
    s.rpm = v.rpm
    s.gear = v.gear
    s.throttle = v.throttle
    s.boost = v.boost
    s.dash = v.dash / DASH.time
    s.braking = v.braking
    s.airborne = v.airborne
    if (this.track.proving) v.fuel = 1
    s.web = web
    s.fuel = v.fuel
    s.nitro = v.nitro
    if (s.status === 'running') {
      s.distance = Math.max(s.distance, p.x - this.track.startX)
      this.collect(p.x, p.y, dcos(angle), dsin(angle))
      this.checkpoints()
      this.strain(p.x, p.y)
      this.tricks(angle)
      if (v.roofContact) {
        const dx = vel.x - before.x
        const dy = vel.y - before.y
        const blow = Math.sqrt(dx * dx + dy * dy)
        if (blow > 0.9) this.damage((blow - 0.6) * 17)
      }
      const upsideDown = dcos(angle) < 0.15 && v.bodyContact
      const wedged = v.bodyContact && !s.front.contact && !s.rear.contact && vel.x * vel.x + vel.y * vel.y < 0.25
      s.stuck = this.safe === 0 && (upsideDown || wedged) ? s.stuck + DT : 0
      if (this.falling) {
        this.landed = s.front.contact && s.rear.contact ? this.landed + 1 : 0
        this.falling = this.landed * DT >= FALL.settled ? 0 : this.falling - 1
      }
      this.dry = s.fuel > 0 ? 0 : this.dry + DT
      this.still = s.fuel > 0 || Math.abs(s.speed) > 0.5 ? 0 : this.still + DT
      if (s.distance >= this.track.length) {
        s.status = 'finished'
        if (!this.track.proving) s.coins += REWARD.finish
      } else if (this.safe === 0 && ((v.roofContact && this.tipped(p.x, angle)) || this.botched(p.x, angle) || s.stuck >= (upsideDown ? TIPPED_S : WEDGED_S))) s.status = 'crashed'
      else if (this.still > 1.2 || this.dry > 12) s.status = 'empty'
    }
    // Tugagandan keyingi g'ildirab to'xtash natijaga kirmaydi.
    if (running) for (const value of [p.x, p.y, angle, s.front.y, s.rear.y, s.front.angle, s.rear.angle, v.rpm, s.fuel, s.nitro, s.coins, s.cabin, s.z, s.yaw]) this.mix(value)
  }

  /**
   * Baland ko'prik faqat ustidan qattiq: tezligi yetmagan mashina qirraga urilmaydi, tagidan o'tadi.
   * Ikkala g'ildirak ustida bo'lsa yoqiladi, pastga tushib ketsa o'chadi. Singan ko'prik hech kimni ko'tarmaydi.
   */
  private crossBridges(): void {
    const { vehicle: v } = this
    const wheels = [v.wheels.front.state, v.wheels.rear.state]
    v.plank = -1
    v.solids = []
    for (const { line, high, broke, collider } of this.bridges) {
      const close = wheels[0].x > line.x0 - 5 && wheels[1].x < line.x1 + 5
      const slack = high && !collider.isEnabled() ? 0 : 0.5
      const above = close && !broke && wheels.every((w) => w.x > line.x1 || w.y - v.car.wheel.radius > deckLine(line, high ? w.x : Math.max(w.x, line.x0)) - slack)
      const solid = high ? above : !broke
      if (solid !== collider.isEnabled()) collider.setEnabled(solid)
      if (!above) continue
      v.solids.push(collider)
      if (high || (wheels[0].x > line.x0 && wheels[1].x < line.x1)) v.plank = BOARDS
    }
  }

  /** Ustida sekinlagan yoki to'xtagan mashina ko'prikni asta sindiradi; o'tib olgani mukofot oladi. */
  private strain(x: number, y: number): void {
    const { vehicle: v, state: s } = this
    for (const b of this.bridges) {
      const { line } = b
      if (x < line.x0 - 5 || x > line.x1 + 12 || b.broke) continue
      const at = Math.max(line.x0, Math.min(line.x1, x))
      if (y < deckLine(line, at)) continue
      const standing = [s.front, s.rear].some((w) => w.contact && w.x > line.x0 && w.x < line.x1)
      if (standing && this.safe > 0) continue // to'r ushlab turgan mashina ko'prikni sindirmaydi
      if (standing) {
        const slow = clamp((SAFE_SPEED - Math.abs(v.speed)) / (SAFE_SPEED - 1), 0, 1)
        const before = b.strain
        b.strain = Math.min(1, before + (slow * slow * DT) / patience(v.car.mass))
        if (b.strain >= 1) {
          this.snap(b, at)
          this.falling = Math.round(FALL.most / DT)
          this.landed = 0
        }
        else if (Math.floor(b.strain * 5) > Math.floor(before * 5)) this.events.push({ kind: 'crack', x: at, y: deckLine(line, at), value: b.strain })
      } else if (!b.passed && x > line.x1 + 2) {
        b.passed = true
        s.coins += REWARD.bridge
        this.events.push({ kind: 'crossed', x, y, value: REWARD.bridge })
        // Qattiq shikastlangan ko'prik mashina ortidan qulaydi.
        if (b.strain > FRAIL) this.snap(b, (line.x0 + line.x1) / 2)
      }
    }
  }

  private snap(b: Bridge, at: number): void {
    b.strain = 1
    b.broke = this.state.tick
    b.at = at
    this.events.push({ kind: 'break', x: at, y: deckLine(b.line, at), value: 0 })
  }

  /** Shu nuqtadan pastdagi butun ko'prik; yo'q bo'lsa — null. */
  deckBelow(x: number, y: number): Line | null {
    return bridgeBelow(this.bridges, x, y)
  }

  /** Salto o'xshamadi: g'ildiragi yoki kuzovi yerga tekkanda mashina yonboshlab yoki teskari turibdi. Yaqin atrofdagi eng mos qiyalik hisobga olinadi. */
  private botched(x: number, angle: number): boolean {
    const { vehicle: v } = this
    if (!v.rolling || !(v.bodyContact || v.wheels.front.state.contact || v.wheels.rear.state.contact)) return false
    return this.tipped(x, angle)
  }

  /** Mashina yerga nisbatan 65° dan ko'p qiyshaygan: endi g'ildiragiga qaytmaydi. Ozroq qiyshaygani tomi tegsa ham yuraveradi. */
  private tipped(x: number, angle: number): boolean {
    const { track } = this
    const [c, s] = [dcos(angle), dsin(angle)]
    if (c > BOTCHED) return false // ko'prik ustida yer qiyaligi hisobga olinmaydi
    for (const dx of [-3, 0, 3]) {
      const slope = track.slopeAt(x + dx)
      if (c + s * slope > BOTCHED * Math.sqrt(1 + slope * slope)) return false
    }
    return true
  }

  private damage(amount: number): void {
    this.state.cabin = Math.max(0, this.state.cabin - amount)
    this.events.push({ kind: 'damage', value: amount })
  }

  /** Mashina to'rtburchagiga tekkan tanga, olmos va kanistrlar olinadi. */
  private collect(x: number, y: number, c: number, s: number): void {
    const { items } = this.track
    const { reach } = this
    while (this.cursor < items.length && items[this.cursor].x < x - 25) this.cursor++
    for (let i = this.cursor; i < items.length && items[i].x < x + 4; i++) {
      const item = items[i]
      if (this.taken[i]) continue
      if (item.z !== undefined && Math.abs(item.z - this.steering.z) > REACH) continue
      const dx = item.x - x
      const dy = item.y - y
      const lx = dx * c + dy * s
      const ly = -dx * s + dy * c
      if (lx < reach.x0 || lx > reach.x1 || ly < reach.y0 || ly > reach.y1) continue
      this.taken[i] = this.state.tick
      if (item.kind === 'coin') this.state.coins += item.value
      else if (item.kind === 'gem') this.state.gems += item.value
      else this.state.fuel = this.vehicle.fuel = 1
      this.events.push({ kind: item.kind, x: item.x, y: item.y, z: item.z, value: item.value })
    }
  }

  private checkpoints(): void {
    const { state: s } = this
    const at = this.checkpoint * CHECKPOINT_M
    if (s.distance < at || at >= this.track.length || this.track.proving) return
    this.checkpoint++
    s.coins += REWARD.checkpoint
    s.fuel = this.vehicle.fuel = Math.min(1, s.fuel + REWARD.checkpointFuel)
    this.events.push({ kind: 'checkpoint', metres: at, value: REWARD.checkpoint })
  }

  /** Havoda turish va aylanish uchun mukofot: faqat g'ildirakka eson-omon qo'nilsa beriladi. */
  private tricks(angle: number): void {
    if (this.track.proving) return
    const { state: s, vehicle: v, trick: t } = this
    const front = s.front.contact
    const rear = s.rear.contact
    // Qo'ngandan keyingi mayda sakrash trikni bekor qilmaydi: hisob davom etadi.
    if (!front && !rear && !v.bodyContact && t.settle < 0) {
      t.air += DT
      t.turn += v.chassis.angvel() * DT
      return
    }
    if (t.air === 0) return
    if (v.roofContact) { t.air = t.turn = 0; t.settle = -1; return }
    if (t.settle < 0) { t.settle = 0; t.clean = false }
    t.settle += DT
    if (front && rear && !t.clean && t.settle < SMOOTH.gap) {
      t.clean = true
      if (t.air >= SMOOTH.air && dcos(angle) > 0.3) {
        s.combo = Math.min(SMOOTH.most, (s.combo ?? 0) + 1)
        v.dash = DASH.time
        this.events.push({ kind: 'smooth', value: s.combo })
      }
    }
    if (t.settle < 0.35) return
    if (!t.clean && t.air >= SMOOTH.air) s.combo = 0
    const turn = Math.abs(t.turn)
    const flips = Math.floor((turn + 0.9) / TAU)
    let value = t.air >= 0.7 ? REWARD.air * (1 + Math.floor((t.air - 0.7) / 0.3)) : 0
    if (flips > 0) value += REWARD.flip + (flips - 1) * REWARD.nextFlip
    if (value > 0 && dcos(angle) > 0.3) {
      value = Math.round(value * (t.clean ? REWARD.clean + SMOOTH.step * Math.max(0, (s.combo ?? 0) - 1) : 1))
      s.coins += value
      s.flips += flips
      this.events.push({ kind: 'trick', flips, air: t.air, clean: t.clean, value })
    }
    t.air = t.turn = 0
    t.settle = -1
  }

  /** Butun yurish bo'yicha nazorat yig'indisi: ikki qurilmada bir xil bo'lishi shart. */
  hash(): string {
    return (this.digest >>> 0).toString(16).padStart(8, '0')
  }

  free(): void {
    this.world.free()
  }

  private mix(value: number): void {
    this.view.setFloat64(0, value)
    this.digest = Math.imul(this.digest ^ this.view.getInt32(0), 0x01000193)
    this.digest = Math.imul(this.digest ^ this.view.getInt32(4), 0x01000193)
  }
}

/** Nazorat nuqtasi oldidagi eng tekis joy; ko'prik oldida tezlik olishga yo'l qoladi. */
function restartSpot(track: Track, metres: number): number {
  let best = metres
  let least = Infinity
  for (let x = metres - 2; x > metres - 70 && x > 0; x -= 2) {
    let cost = (metres - x) * 0.001
    for (let d = -4; d <= 10; d += 1) cost = Math.max(cost, Math.abs(track.slopeAt(x + d)) + (metres - x) * 0.001)
    if (track.decks.some((d) => x > d.foot - 40 && x < d.x1 + 6) || track.spans.some((d) => x > d.x0 - 14 && x < d.x1 + 5)) cost += 1
    if (cost < least) { least = cost; best = x }
  }
  return best
}
