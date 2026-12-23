import * as RAPIER from '@dimforge/rapier2d-deterministic'
import type { CarSpec } from '@sr/content'
import { deckBelow, deckLine, DECK_THICKNESS, NOSE, type Deck } from './decks.ts'
import { dcos, dsin } from './dmath.ts'
import { BARREL, CRATE, FIXED, LOG, LOOSE, RAMP, ROCK, type Item } from './items.ts'
import { BOARDS, type Track } from './track.ts'
import { DEFAULT_TUNING, GROUND_GROUPS, Vehicle, type Input, type Tuning, type WheelState } from './vehicle.ts'

export const DT = 1 / 120
/**
 * Rapier bir qadamda jismni π/4 dan ortiq burmaydi: 120 Hz da g'ildirak 94 rad/s da qotib, hamma mashina
 * ~110 km/soatda to'xtab qolardi. Yarim qadamlar chegarani ikki barobar ko'taradi.
 */
const SUBSTEPS = 2
export const ROOF_LIMIT_S = 2
export const CHECKPOINT_M = 500
export const REWARD = { checkpoint: 150, checkpointFuel: 0.3, finish: 500, air: 25, flip: 200, nextFlip: 500, clean: 1.25 }
const TAU = 6.283185307179586
const OBJECT_GROUPS = (0x0004 << 16) | 0x0007
const LOOSE_GROUPS = (0x0004 << 16) | 0x0001

/** empty — benzin tugab to'xtadi. */
export type Status = 'running' | 'crashed' | 'empty' | 'finished'

export type SimEvent =
  | { kind: 'coin' | 'fuel'; x: number; y: number; value: number }
  | { kind: 'hit'; x: number; y: number; item: number }
  | { kind: 'checkpoint'; metres: number; value: number }
  | { kind: 'trick'; flips: number; air: number; clean: boolean; value: number }
  | { kind: 'damage'; value: number }

export interface SimState {
  tick: number
  time: number
  status: Status
  /** Startdan eng uzoq borilgan masofa, metr. */
  distance: number
  /** 1 — to'la bak. */
  fuel: number
  /** Kabina mustahkamligi, 100 → 0. */
  cabin: number
  coins: number
  flips: number
  chassis: { x: number; y: number; angle: number }
  front: WheelState
  rear: WheelState
  speed: number
  rpm: number
  gear: number
  throttle: number
  braking: boolean
  airborne: number
  /** Tomda (yoki qimirlay olmay) yotgan vaqt, soniya. */
  stuck: number
}

/** Urilsa uchib ketadigan buyum. */
export interface Loose {
  item: number
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  x: number
  y: number
  angle: number
  /** Oldingi qadamdagi holat: ekranda silliqlash uchun. */
  last: { x: number; y: number; angle: number }
  hitTick: number
}

export interface SimOptions { track: Track; car: CarSpec; tuning?: Partial<Tuning>; startX?: number }

export class Simulation {
  readonly track: Track
  readonly state: SimState
  readonly vehicle: Vehicle
  readonly world: RAPIER.World
  /** Tanga va kanistr olingan qadam, 0 — hali yo'lda. track.items bilan bir xil tartibda. */
  readonly taken: Uint32Array
  readonly loose: Loose[] = []
  /** Ekran uchun hodisalar; o'qigan tomon tozalaydi. */
  events: SimEvent[] = []
  private readonly fixed: { x: number; collider: RAPIER.Collider }[] = []
  private readonly bridges: { deck: Deck; collider: RAPIER.Collider }[] = []
  private readonly reach: { x0: number; x1: number; y0: number; y1: number }
  private cursor = 0
  /** Keyingi nazorat nuqtasining tartib raqami. */
  private checkpoint = 1
  private dry = 0
  private still = 0
  private readonly trick = { air: 0, turn: 0, settle: -1, clean: false }
  private digest = 0x811c9dc5
  private readonly view = new DataView(new ArrayBuffer(8))

  constructor(options: SimOptions) {
    const { track, car } = options
    this.track = track
    this.world = new RAPIER.World({ x: 0, y: -9.81 })
    this.world.timestep = DT / SUBSTEPS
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
    track.items.forEach((item, i) => this.place(item, i))
    for (const deck of track.decks) {
      const { x0, y0, x1, y1 } = deck
      const points = [x0 - NOSE.length, y0 - NOSE.drop, x0, y0, x1, y1, x1, y1 - DECK_THICKNESS, x0, y0 - NOSE.drop - 0.05]
      const collider = this.world.createCollider(RAPIER.ColliderDesc.convexHull(new Float32Array(points))!
        .setFriction(1).setRestitution(0).setCollisionGroups(GROUND_GROUPS).setEnabled(false))
      this.bridges.push({ deck, collider })
    }
    const shape = [...car.hull, ...car.cabin]
    this.reach = {
      x0: Math.min(...shape.map((p) => p[0])) - 0.3, x1: Math.max(...shape.map((p) => p[0])) + 0.3,
      y0: -car.wheel.radius - 0.2, y1: Math.max(...shape.map((p) => p[1])) + 0.35,
    }
    const v = this.vehicle
    this.state = {
      tick: 0, time: 0, status: 'running', distance: 0, fuel: 1, cabin: 100, coins: 0, flips: 0,
      chassis: { x: startX, y: v.chassis.translation().y, angle: 0 },
      front: v.wheels.front.state, rear: v.wheels.rear.state,
      speed: 0, rpm: v.rpm, gear: 1, throttle: 0, braking: false, airborne: 0, stuck: 0,
    }
  }

  /** Oxirgi o'tilgan nazorat nuqtasi, metr; 0 — hali yo'q. */
  get checkpointAt(): number {
    return (this.checkpoint - 1) * CHECKPOINT_M
  }

  /**
   * Oxirgi nazorat nuqtasidan davom etish: yangi dunyo, to'la bak, butun kabina; tanga, masofa va vaqt saqlanadi.
   * Hammasi eski hisobdangina kelib chiqadi, shuning uchun yozuv qayta o'ynatilganda ham bir xil takrorlanadi.
   */
  resume(): Simulation {
    const { state: s, track, vehicle } = this
    const next = new Simulation({ track, car: vehicle.car, tuning: vehicle.tuning, startX: restartSpot(track, this.checkpointAt) })
    next.taken.set(this.taken)
    Object.assign(next.state, { tick: Math.round(s.time / DT), time: s.time, distance: s.distance, coins: s.coins, flips: s.flips })
    next.checkpoint = this.checkpoint
    next.digest = this.digest
    return next
  }

  took(i: number): boolean {
    return this.taken[i] > 0
  }

  private place(item: Item, i: number): void {
    const { world } = this
    if (FIXED.has(item.kind)) {
      const desc = item.kind === 'log'
        ? RAPIER.ColliderDesc.ball(LOG.radius)
        : RAPIER.ColliderDesc.convexHull(new Float32Array((item.kind === 'ramp' ? RAMP : ROCK).flat()))!
      const collider = world.createCollider(desc.setTranslation(item.x, item.y + (item.kind === 'log' ? LOG.up : 0))
        .setRotation(item.tilt).setFriction(1).setRestitution(0).setCollisionGroups(GROUND_GROUPS))
      this.fixed.push({ x: item.x, collider })
    } else if (LOOSE.has(item.kind)) {
      const crate = item.kind === 'crate'
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(item.x, item.y).setRotation(crate ? item.tilt : 0)
        .setLinearDamping(0.1).setAngularDamping(crate ? 0.4 : 1.2))
      const collider = world.createCollider((crate ? RAPIER.ColliderDesc.cuboid(CRATE, CRATE) : RAPIER.ColliderDesc.ball(BARREL))
        .setMass(crate ? 40 : 60).setFriction(0.6).setRestitution(0.1).setCollisionGroups(OBJECT_GROUPS), body)
      const at = { x: item.x, y: item.y, angle: crate ? item.tilt : 0 }
      body.setEnabled(false)
      this.loose.push({ item: i, body, collider, ...at, last: at, hitTick: -1 })
    }
  }

  step(input: Input): void {
    const { state: s, vehicle: v } = this
    // Tugaganidan keyin mashina o'zi to'xtaydi, tugmalar ishlamaydi.
    const running = s.status === 'running'
    const active = running ? input : { gas: false, brake: s.status !== 'crashed' && v.speed > 0.8 }
    const near = s.chassis.x
    v.solids = this.fixed.filter((f) => f.x > near - 5 && f.x < near + 5).map((f) => f.collider)
    this.crossBridges()
    const before = { x: v.chassis.linvel().x, y: v.chassis.linvel().y }
    for (let i = 0; i < SUBSTEPS; i++) {
      v.control(active, DT / SUBSTEPS)
      this.world.step()
      v.read()
    }

    const p = v.chassis.translation()
    const angle = v.chassis.rotation()
    const vel = v.chassis.linvel()
    s.tick++
    s.time = s.status === 'running' ? s.tick * DT : s.time
    s.chassis.x = p.x
    s.chassis.y = p.y
    s.chassis.angle = angle
    s.speed = v.speed
    s.rpm = v.rpm
    s.gear = v.gear
    s.throttle = v.throttle
    s.braking = v.braking
    s.airborne = v.airborne
    s.fuel = v.fuel
    this.moveLoose(near, v.speed)
    if (s.status === 'running') {
      s.distance = Math.max(s.distance, p.x - this.track.startX)
      this.collect(p.x, p.y, dcos(angle), dsin(angle))
      this.checkpoints()
      this.tricks(angle)
      if (v.roofContact) {
        const dx = vel.x - before.x
        const dy = vel.y - before.y
        const blow = Math.sqrt(dx * dx + dy * dy)
        if (blow > 0.9) this.damage((blow - 0.6) * 17)
      }
      const upsideDown = dcos(angle) < 0.15 && v.bodyContact
      const wedged = v.bodyContact && !s.front.contact && !s.rear.contact && vel.x * vel.x + vel.y * vel.y < 0.25
      s.stuck = v.roofContact || upsideDown || wedged ? s.stuck + DT : 0
      this.dry = s.fuel > 0 ? 0 : this.dry + DT
      this.still = s.fuel > 0 || Math.abs(s.speed) > 0.5 ? 0 : this.still + DT
      if (s.distance >= this.track.length) {
        s.status = 'finished'
        s.coins += REWARD.finish
      } else if (s.stuck >= ROOF_LIMIT_S || s.cabin <= 0) s.status = 'crashed'
      else if (this.still > 1.2 || this.dry > 12) s.status = 'empty'
    }
    // Tugagandan keyingi g'ildirab to'xtash natijaga kirmaydi.
    if (running) for (const value of [p.x, p.y, angle, s.front.y, s.rear.y, s.front.angle, s.rear.angle, v.rpm, s.fuel, s.coins, s.cabin]) this.mix(value)
  }

  /**
   * Ko'prik faqat ustidan qattiq: tezligi yetmagan mashina qirraga urilmaydi, tagidan o'tadi.
   * Ikkala g'ildirak ustida bo'lsa yoqiladi, pastga tushib ketsa o'chadi.
   */
  private crossBridges(): void {
    const { vehicle: v } = this
    const { front, rear } = v.wheels
    v.plank = -1
    for (const { deck, collider } of this.bridges) {
      let on = false
      if (front.state.x > deck.x0 - 5 && rear.state.x < deck.x1 + 5) {
        const slack = collider.isEnabled() ? 0.5 : 0
        on = [front.state, rear.state].every((w) => w.x > deck.x1 || w.y - v.car.wheel.radius > deckLine(deck, w.x) - slack)
      }
      if (on !== collider.isEnabled()) collider.setEnabled(on)
      if (!on) continue
      v.solids.push(collider)
      v.plank = BOARDS
    }
  }

  /** Shu nuqtadan pastdagi ko'prik; yo'q bo'lsa — null. */
  deckBelow(x: number, y: number): Deck | null {
    return deckBelow(this.track.decks, x, y)
  }

  private damage(amount: number): void {
    this.state.cabin = Math.max(0, this.state.cabin - amount)
    this.events.push({ kind: 'damage', value: amount })
  }

  /** Mashina to'rtburchagiga tekkan tanga va kanistrlar olinadi. */
  private collect(x: number, y: number, c: number, s: number): void {
    const { items } = this.track
    const { reach } = this
    while (this.cursor < items.length && items[this.cursor].x < x - 25) this.cursor++
    for (let i = this.cursor; i < items.length && items[i].x < x + 4; i++) {
      const item = items[i]
      if (this.taken[i] || (item.kind !== 'coin' && item.kind !== 'fuel')) continue
      const dx = item.x - x
      const dy = item.y - y
      const lx = dx * c + dy * s
      const ly = -dx * s + dy * c
      if (lx < reach.x0 || lx > reach.x1 || ly < reach.y0 || ly > reach.y1) continue
      this.taken[i] = this.state.tick
      if (item.kind === 'coin') this.state.coins += item.value
      else this.state.fuel = this.vehicle.fuel = 1
      this.events.push({ kind: item.kind, x: item.x, y: item.y, value: item.value })
    }
  }

  private checkpoints(): void {
    const { state: s } = this
    const at = this.checkpoint * CHECKPOINT_M
    if (s.distance < at || at >= this.track.length) return
    this.checkpoint++
    s.coins += REWARD.checkpoint
    s.fuel = this.vehicle.fuel = Math.min(1, s.fuel + REWARD.checkpointFuel)
    this.events.push({ kind: 'checkpoint', metres: at, value: REWARD.checkpoint })
  }

  /** Havoda turish va aylanish uchun mukofot: faqat g'ildirakka eson-omon qo'nilsa beriladi. */
  private tricks(angle: number): void {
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
    if (front && rear && t.settle < 0.13) t.clean = true
    if (t.settle < 0.35) return
    const turn = Math.abs(t.turn)
    const flips = Math.floor((turn + 0.9) / TAU)
    let value = t.air >= 1 ? REWARD.air * (1 + Math.floor((t.air - 1) / 0.5)) : 0
    if (flips > 0) value += REWARD.flip + (flips - 1) * REWARD.nextFlip
    if (value > 0 && dcos(angle) > 0.3) {
      value = Math.round(value * (t.clean ? REWARD.clean : 1))
      s.coins += value
      s.flips += flips
      this.events.push({ kind: 'trick', flips, air: t.air, clean: t.clean, value })
    }
    t.air = t.turn = 0
    t.settle = -1
  }

  /** Mashina urgan quti va bochkalar biroz turtilib, keyin yo'ldan chiqib ketadi. */
  private moveLoose(x: number, speed: number): void {
    const { state: s, vehicle: v } = this
    for (const o of this.loose) {
      // Uzoqdagi jism hisoblanmaydi: 24 ta uxlab turgan quti ham qadamni ikki barobar qimmatlashtirardi.
      const near = o.x > x - 40 && o.x < x + 60
      if (o.body.isEnabled() !== near) o.body.setEnabled(near)
      if (!near) continue
      const p = o.body.translation()
      o.last = { x: o.x, y: o.y, angle: o.angle }
      o.x = p.x
      o.y = p.y
      o.angle = o.body.rotation()
      if (o.hitTick >= 0) {
        if (s.tick - o.hitTick === 16) o.collider.setCollisionGroups(LOOSE_GROUPS)
        continue
      }
      if (Math.abs(o.x - x) > 4 || Math.abs(speed) < 2.5) continue
      let hit = false
      for (const c of [v.hull, v.cabin, v.wheels.front.collider, v.wheels.rear.collider])
        if (!hit) this.world.contactPair(o.collider, c, (m) => { if (m.numSolverContacts() > 0) hit = true })
      if (!hit) continue
      o.hitTick = s.tick
      this.events.push({ kind: 'hit', x: o.x, y: o.y, item: o.item })
    }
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

/** Nazorat nuqtasi oldidagi eng tekis va to'siqsiz joy. */
function restartSpot(track: Track, metres: number): number {
  let best = metres
  let least = Infinity
  for (let x = metres - 2; x > metres - 70 && x > 0; x -= 2) {
    let cost = (metres - x) * 0.001
    for (let d = -4; d <= 10; d += 1) cost = Math.max(cost, Math.abs(track.slopeAt(x + d)) + (metres - x) * 0.001)
    if (track.items.some((i) => (FIXED.has(i.kind) || LOOSE.has(i.kind)) && i.x > x - 5 && i.x < x + 14)) cost += 1
    if (track.decks.some((d) => x > d.foot - 40 && x < d.x1 + 6)) cost += 1
    if (cost < least) { least = cost; best = x }
  }
  return best
}
