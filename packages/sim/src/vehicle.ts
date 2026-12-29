import * as RAPIER from '@dimforge/rapier2d-deterministic'
import { SURFACES, type CarSpec, type SurfaceId } from '@sr/content'
import { clamp, dcos, dsin } from './dmath.ts'
import { deckLine } from './decks.ts'
import type { Track } from './track.ts'

export interface Input {
  gas: boolean
  brake: boolean
  /** Turbo o'zi ham gaz beradi: telefonda bitta bosh barmoq yetadi. */
  turbo?: boolean
}

/** Prototipdagi sozlash paneli o'zgartiradigan ko'paytirgichlar. 1 = asl qiymat. */
export interface Tuning {
  power: number
  grip: number
  stiffness: number
  damping: number
  air: number
  gravity: number
}
export const DEFAULT_TUNING: Tuning = { power: 1, grip: 1, stiffness: 1, damping: 1, air: 1, gravity: 1 }

export const G = 9.81
const HUB_MASS = 14
/** Yuqori 16 bit — kimligi, pastki 16 bit — kim bilan to'qnashadi: 1 yer, 2 mashina. */
const GROUND_GROUPS = (0x0001 << 16) | 0x0002
const CAR_GROUPS = (0x0002 << 16) | 0x0001
/** Dvigatel gazsiz, turgan joyida ham yoqadigan ulush. */
const IDLE_BURN = 0.34
const TAU = 6.283185307179586
const SHIFT_TIME = 0.14
/** Turbo: benzin necha barobar ko'p ketadi va mashinani qo'shimcha itarish, m/s². */
export const TURBO = { burn: 2.5, push: 4.5 }
/**
 * Havoda turbo mashinani uchiradi. `push` — burni tomonga itarish, `lift` — og'irligining shuncha qismini ko'tarib turadi;
 * `lasts` — to'la kuch yetadigan vaqt, `refill` — yerda qayta to'lish vaqti, s. `low`…`high` — yerdan shu balandlikda ko'tarish yo'qoladi:
 * mashina ekrandan chiqib ketmaydi. `nose` — burun burchagi: [tormoz, hech narsa, gaz], rad.
 */
export const FLIGHT = { push: 7.5, lift: 1, lasts: 3.8, refill: 2.2, low: 12, high: 24, nose: [-0.6, 0.14, 0.6] }
/** Eng yuqori tezlikdan oshgan har m/s uchun tormozlanish, m/s²: tik tushishda ham mashina belgilangan tezlikda qoladi. */
const OVERSPEED = 4

export interface WheelState {
  x: number; y: number; angle: number
  contact: boolean
  /** Osma siljishi, metr: + siqilgan, − cho'zilgan. */
  travel: number
  surface: SurfaceId
  /** G'ildirak sirti va yer orasidagi sirpanish, m/s. */
  slip: number
}

interface Wheel {
  hub: RAPIER.RigidBody
  body: RAPIER.RigidBody
  collider: RAPIER.Collider
  slider: RAPIER.PrismaticImpulseJoint
  axle: RAPIER.RevoluteImpulseJoint
  offsetX: number
  staticLoad: number
  state: WheelState
}

export class Vehicle {
  readonly chassis: RAPIER.RigidBody
  readonly wheels: { front: Wheel; rear: Wheel }
  gear = 1
  rpm: number
  throttle = 0
  /** Turboning kuchi, 0…1. */
  boost = 0
  /** Uchish kuchining qolgani, 0…1: havodagi turbo sarflaydi, yerda qayta to'ladi. */
  flight = 1
  speed = 0
  airborne = 0
  braking = false
  roofContact = false
  bodyContact = false
  /** 1 — to'la bak, 0 — bo'sh. */
  fuel = 1
  /** Yaqindagi ko'priklar: g'ildirak ularda ham tayanadi. */
  solids: RAPIER.Collider[] = []
  /** Mashina ko'prik ustida bo'lsa — uning yer turi, aks holda −1. */
  plank: SurfaceId = -1
  private shift = 0
  private hold = 0
  readonly cabin: RAPIER.Collider
  readonly hull: RAPIER.Collider

  constructor(
    private readonly world: RAPIER.World,
    private readonly ground: RAPIER.Collider,
    private readonly track: Track,
    readonly car: CarSpec,
    readonly tuning: Tuning,
    x: number,
  ) {
    // Qiyalikda qo'yilganda hech bir g'ildirak yerga botmaydi.
    const y = Math.max(track.heightAt(x), track.heightAt(x + car.axle.front), track.heightAt(x + car.axle.rear)) + car.wheel.radius + 0.01
    this.rpm = car.engine.idle
    const sprung = car.mass - 2 * (HUB_MASS + car.wheel.mass)
    this.chassis = world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(x, y).setCanSleep(false).setCcdEnabled(true)
        .setAdditionalMassProperties(sprung, car.com, car.inertia),
    )
    const shape = (points: [number, number][], friction: number) => {
      const desc = RAPIER.ColliderDesc.convexHull(new Float32Array(points.flat()))
      if (!desc) throw new Error('Kuzov shakli notoʻgʻri')
      return world.createCollider(
        desc.setDensity(0).setFriction(friction).setRestitution(0.05).setCollisionGroups(CAR_GROUPS), this.chassis)
    }
    this.hull = shape(car.hull, 0.35)
    this.cabin = shape(car.cabin, 0.45)

    const base = car.axle.front - car.axle.rear
    const make = (offsetX: number, share: number): Wheel => {
      const at = { x: x + offsetX, y }
      const hub = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setCanSleep(false)
          .setAdditionalMassProperties(HUB_MASS, { x: 0, y: 0 }, 1.2))
      const r = car.wheel.radius
      const body = world.createRigidBody(
        RAPIER.RigidBodyDesc.dynamic().setTranslation(at.x, at.y).setCanSleep(false).setCcdEnabled(true)
          .setAdditionalMassProperties(car.wheel.mass, { x: 0, y: 0 }, 0.7 * car.wheel.mass * r * r))
      const collider = world.createCollider(
        RAPIER.ColliderDesc.ball(r).setDensity(0).setFriction(car.grip).setRestitution(0)
          .setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply).setCollisionGroups(CAR_GROUPS), body)
      const data = RAPIER.JointData.prismatic({ x: offsetX, y: 0 }, { x: 0, y: 0 }, { x: 0, y: 1 })
      data.limitsEnabled = true
      data.limits = [-car.suspension.droop, car.suspension.bump]
      const slider = world.createImpulseJoint(data, this.chassis, hub, true) as RAPIER.PrismaticImpulseJoint
      slider.configureMotorModel(RAPIER.MotorModel.ForceBased)
      const axle = world.createImpulseJoint(
        RAPIER.JointData.revolute({ x: 0, y: 0 }, { x: 0, y: 0 }), hub, body, true) as RAPIER.RevoluteImpulseJoint
      axle.configureMotorModel(RAPIER.MotorModel.ForceBased)
      axle.setContactsEnabled(false)
      slider.setContactsEnabled(false)
      return {
        hub, body, collider, slider, axle, offsetX, staticLoad: sprung * share * G,
        state: { x: at.x, y: at.y, angle: 0, contact: false, travel: 0, surface: 0, slip: 0 },
      }
    }
    this.wheels = {
      front: make(car.axle.front, (car.com.x - car.axle.rear) / base),
      rear: make(car.axle.rear, (car.axle.front - car.com.x) / base),
    }
    this.applyTuning()
  }

  /** Osma prujinasi: statik yukda g'ildirak aynan 0 holatda turadigan qilib oldindan siqiladi. */
  applyTuning(): void {
    const s = this.car.suspension
    for (const w of [this.wheels.front, this.wheels.rear]) {
      const omega = 6.283185307179586 * s.frequencyHz
      const m = w.staticLoad / G
      const k = m * omega * omega * this.tuning.stiffness
      const c = 2 * s.damping * Math.sqrt(k * m) * this.tuning.damping
      w.slider.configureMotorPosition((-w.staticLoad * this.tuning.gravity) / k, k, c)
    }
    this.world.gravity = { x: 0, y: -G * this.tuning.gravity }
  }

  /** Fizika qadamidan OLDIN chaqiriladi: kuchlarni qo'yadi. */
  control({ gas, brake, turbo = false }: Input, dt: number): void {
    const { car, chassis, tuning } = this
    const input = { gas: gas || turbo, brake }
    const { front, rear } = this.wheels
    const angle = chassis.rotation()
    const fx = dcos(angle)
    const fy = dsin(angle)
    const v = chassis.linvel()
    this.speed = v.x * fx + v.y * fy
    const grounded = front.state.contact || rear.state.contact

    // Tormoz pedali oldinga ketayotganda to'xtatadi, to'xtagach orqaga yurgizadi.
    const wantsReverse = input.brake && !input.gas && grounded && this.speed < 0.6
    const wantsBrake = (input.brake && !wantsReverse) || (input.gas && this.gear === -1 && this.speed < -0.6)
    this.braking = wantsBrake
    const target = this.fuel <= 0 || (wantsBrake && input.brake) ? 0 : input.gas || wantsReverse ? 1 : 0
    this.throttle += clamp(target - this.throttle, -dt / 0.08, dt / 0.14)
    // Yerda tormoz turboni o'chiradi, havoda esa burunni pastga qaratadi. Havoda u uchish kuchi tugaguncha yonadi.
    const { thrust = 1, wings = 1 } = car
    const blow = turbo && this.fuel > 0 && (grounded ? !brake && this.speed > -0.6 : this.flight > 0)
    this.boost = clamp(this.boost + (blow ? dt / 0.12 : -dt / 0.25), 0, 1)
    this.flight = clamp(this.flight + (grounded ? dt / FLIGHT.refill : blow ? -dt / (FLIGHT.lasts * wings) : 0), 0, 1)
    const burn = (IDLE_BURN + (1 - IDLE_BURN) * this.throttle) * (1 + (TURBO.burn - 1) * this.boost)
    this.fuel = Math.max(0, this.fuel - (burn * dt) / car.tank)
    if (wantsReverse && this.gear !== -1) { this.gear = -1; this.shift = 0 }
    else if (!wantsReverse && this.gear === -1 && !(input.gas && this.speed < -0.6)) this.gear = 1

    const ratio = this.gear === -1 ? -car.reverse * car.final : car.gears[this.gear - 1] * car.final
    const driven = car.drive.front >= car.drive.rear ? front : rear
    // Burchak tezligi soat miliga qarshi musbat; oldinga yurishda manfiy.
    const wheelRpm = (-driven.body.angvel() * ratio * 60) / 6.283185307179586
    const roadRpm = ((this.speed / car.wheel.radius) * ratio * 60) / 6.283185307179586
    this.rpm += (clamp(wheelRpm, car.engine.idle, car.engine.redline * 1.03) - this.rpm) * Math.min(1, dt * 18)

    this.shift = Math.max(0, this.shift - dt)
    this.hold = Math.max(0, this.hold - dt)
    if (this.gear > 0 && this.hold === 0 && grounded) {
      if (roadRpm > car.engine.redline * 0.93 && this.gear < car.gears.length) this.setGear(this.gear + 1)
      else if (this.gear > 1 && (roadRpm * car.gears[this.gear - 2]) / car.gears[this.gear - 1] < car.engine.redline * 0.7) this.setGear(this.gear - 1)
    }

    let engine = 0
    if (this.shift === 0 && wheelRpm < car.engine.redline)
      engine = this.torqueAt(Math.max(wheelRpm, 1900)) * this.throttle * tuning.power * 0.9
    if (car.slipLimit > 0) {
      // Kuchli mashina g'ildiragini joyida aylantirib turmasin.
      const spin = Math.abs(driven.body.angvel()) * car.wheel.radius - Math.abs(this.speed)
      engine *= clamp(1.6 - spin / car.slipLimit, 0.12, 1)
    }
    // Eng yuqori tezlikka yetganda dvigatel tortmay qo'yadi.
    engine *= clamp((car.top * 1.003 - this.speed) / (car.top * 0.008), 0, 1)
    const axleTorque = engine * ratio
    if (axleTorque !== 0) {
      for (const [w, share] of [[front, car.drive.front], [rear, car.drive.rear]] as const) {
        if (share === 0) continue
        const impulse = axleTorque * share * dt
        w.body.applyTorqueImpulse(-impulse, true)
        chassis.applyTorqueImpulse(impulse, true) // reaksiya: gaz old qismni ko'taradi
      }
    }

    // Tormoz va yurishga qarshilik — g'ildirakni to'xtatuvchi chegaralangan moment.
    for (const [w, brake] of [[front, car.brakeTorque.front], [rear, car.brakeTorque.rear]] as const) {
      const s = SURFACES[w.state.surface]
      let torque = w.state.contact ? s.rolling * w.staticLoad * car.wheel.radius : 2
      if (wantsBrake) torque += brake
      else if (this.throttle < 0.05) torque += 45 // dvigatel bilan tormozlash
      w.axle.configureMotorVelocity(0, 4000)
      w.axle.setMotorMaxForce(torque)
      w.collider.setFriction(car.grip * tuning.grip * s.grip)
    }

    // Havo qarshiligi va yerga bosish kuchi.
    const v2 = v.x * v.x + v.y * v.y
    const speedAbs = Math.sqrt(v2)
    const drag = 0.5 * 1.2 * car.dragArea * speedAbs * dt
    const down = 0.5 * 1.2 * car.downforceArea * v2 * dt
    const over = grounded ? Math.max(0, this.speed - car.top) * OVERSPEED * car.mass * dt : 0
    const push = this.boost * (grounded ? TURBO.push * thrust : FLIGHT.push * wings) * clamp((car.top - (grounded ? this.speed : speedAbs)) / (car.top * 0.05), 0, 1) * car.mass * dt
    let lift = 0
    if (!grounded && this.boost > 0) {
      // Balandda na ko'tarish, na yuqoriga itarish qoladi.
      const p = chassis.translation()
      const room = clamp((FLIGHT.high - (p.y - this.road(p.x))) / (FLIGHT.high - FLIGHT.low), 0, 1)
      lift = this.boost * FLIGHT.lift * (0.5 + 0.5 * wings) * G * tuning.gravity * Math.max(0, fx) * room * car.mass * dt - Math.max(0, fy) * push * (1 - room)
    }
    chassis.applyImpulse({ x: -v.x * drag + fy * down + fx * (push - over), y: -v.y * drag - fx * down + fy * (push - over) + lift }, true)

    // Havodagi boshqaruv: gaz — old qism yuqoriga, tormoz — pastga.
    this.airborne = grounded ? 0 : this.airborne + dt
    const both = front.state.contact && rear.state.contact
    const authority = grounded ? (both ? 0 : 0.35) : clamp(this.airborne / 0.08, 0, 1)
    if (authority > 0) {
      const spin = chassis.angvel()
      // Uchayotganda turbo gaz emas: burun qayoqqa qarashini gaz va tormoz tanlaydi.
      const flying = turbo && !grounded && this.fuel > 0
      const dir = ((flying ? gas : input.gas) ? 1 : 0) - (input.brake ? 1 : 0)
      const { accel, maxSpin } = car.air
      let a = 0
      if (flying) {
        // Burun o'zi tekislanadi: ag'darilib ketayotgan mashina ham eng yaqin tomondan o'nglanadi. Kuch tugagach qo'nadigan joyning qiyaligiga moslanadi.
        const off = (this.flight > 0 ? FLIGHT.nose[dir + 1] : clamp(this.track.slopeAt(chassis.translation().x + v.x * 0.4) + 0.04, -0.6, 0.5)) - angle
        a = clamp((off - TAU * Math.round(off / TAU)) * 14 - spin * 6, -accel * 2.6, accel * 2.6)
      } else if (dir !== 0 && spin * dir < maxSpin) a = dir * accel * (spin * dir < 0 ? 1.7 : 1)
      else if (dir === 0) a = -spin * 1.1
      chassis.applyTorqueImpulse(a * authority * tuning.air * car.inertia * dt, true)
    }
  }

  /** Fizika qadamidan KEYIN chaqiriladi: holatni o'qiydi. */
  read(): void {
    const { chassis, car } = this
    const angle = chassis.rotation()
    const c = dcos(angle)
    const s = dsin(angle)
    const p = chassis.translation()
    for (const w of [this.wheels.front, this.wheels.rear]) {
      const hub = w.hub.translation()
      const pos = w.body.translation()
      const st = w.state
      st.x = pos.x
      st.y = pos.y
      st.angle = w.body.rotation()
      st.travel = -(hub.x - p.x) * s + (hub.y - p.y) * c
      st.surface = this.plank < 0 ? this.track.surfaceAt(pos.x) : this.plank
      st.contact = this.touches(w.collider)
      const v = w.body.linvel()
      st.slip = st.contact ? v.x * c + v.y * s + w.body.angvel() * car.wheel.radius : 0
    }
    this.roofContact = this.touches(this.cabin)
    this.bodyContact = this.roofContact || this.touches(this.hull)
  }

  /** Yo'lning shu joydagi balandligi; jarlik ustida — ko'prikniki. */
  private road(x: number): number {
    const span = this.track.spans.find((s) => x > s.x0 && x < s.x1)
    return span ? deckLine(span, x) : this.track.heightAt(x)
  }

  private setGear(gear: number): void {
    this.gear = gear
    this.shift = SHIFT_TIME
    this.hold = 0.7
  }

  private torqueAt(rpm: number): number {
    const curve = this.car.engine.curve
    if (rpm <= curve[0][0]) return curve[0][1]
    for (let i = 1; i < curve.length; i++) {
      const [r1, t1] = curve[i]
      if (rpm > r1) continue
      const [r0, t0] = curve[i - 1]
      return t0 + ((t1 - t0) * (rpm - r0)) / (r1 - r0)
    }
    return curve[curve.length - 1][1]
  }

  private touches(collider: RAPIER.Collider): boolean {
    let hit = false
    const check = (m: RAPIER.TempContactManifold) => { if (m.numSolverContacts() > 0) hit = true }
    this.world.contactPair(this.ground, collider, check)
    for (const s of this.solids) if (!hit) this.world.contactPair(s, collider, check)
    return hit
  }
}

export { CAR_GROUPS, GROUND_GROUPS }
