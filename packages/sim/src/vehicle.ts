import * as RAPIER from '@dimforge/rapier2d-deterministic'
import { SURFACES, type CarSpec, type SurfaceId } from '@sr/content'
import { deckLine } from './decks.ts'
import { clamp, dcos, dsin } from './dmath.ts'
import type { Track } from './track.ts'

export interface Input {
  gas: boolean
  brake: boolean
  /** Turbo o'zi ham gaz beradi: telefonda bitta bosh barmoq yetadi. */
  turbo?: boolean
  /** Rul: chapga va o'ngga. */
  left?: boolean
  right?: boolean
  /** O'rgimchak to'ri: mashina yumshoq to'xtaydi va ushlab turiladi, pedallar ishlamaydi. */
  web?: boolean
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
/** Benzin sarfi: to'la gazda bak `tank / THIRST` soniyaga yetadi. 2 dan oshsa, arzon mashinalar botqoqda marraga yetolmay qoladi. */
export const THIRST = 1.5
const TAU = 6.283185307179586
const SHIFT_TIME = 0.14
/**
 * Nitro (kodda turbo) o'z balonidan yonadi, benzinni oddiy gazdek sarflaydi.
 * To'la balon `burn` soniyaga yetadi, yonmayotganda esa 0 dan `fill` soniyada to'ladi.
 * Mashinani qo'shimcha itarish, m/s²: yerda `push`, havoda `air`.
 * Havoda u faqat oldinga itaradi, ko'tarib turmaydi: sakrash haqiqiy yoy bo'lib chiqadi.
 */
export const TURBO = { push: 4.5, air: 1.5, burn: 10, fill: 17 }
/**
 * Osma siqilgan sari qattiqlashadi va qaytishda sekinlashadi: mashina qo'nganda cho'kadi, lekin tubiga urilmaydi va qayta sakramaydi.
 * `spring` — oxirida prujina kuchi necha statik yukka ko'payadi, `squash` — oxirida siqilish so'ndirgichi necha barobar,
 * `slam` — balanddan tushgandagi tez siqilishda unga qancha qo'shiladi, `rebound` — qaytishda necha barobar.
 */
const STROKE = { spring: 3, squash: 6, slam: 2, rebound: 2 }
/**
 * Og'irlik ko'chishi: gazda orqasi cho'kadi, tormozda oldi egiladi. `share` — 1600 kg mashinada qo'shimcha yelka, metr;
 * og'irrog'ida ko'proq, yengilida kamroq (`heavy` — massaning ta'siri). `most` — hisobga olinadigan eng katta tezlanish, m/s².
 */
const LEAN = { share: 0.3, heavy: 1.1, most: 11, smooth: 9 }
/**
 * G'ildirak sirpanganda tishlashish o'zgaradi: yerni ushlab turganda `hold` barobar, `at` m/s dan tez sirpanganda — yerning `slide` ulushi.
 * Yumshoq yerda dvigatel g'ildirakni ko'proq aylantirib yuboradi (`loose`).
 */
const SLIP = { hold: 1.08, from: 0.6, at: 6, loose: 2.2 }
/** Eng yuqori tezlikdan oshgan har m/s uchun tormozlanish, m/s²: tik tushishda ham mashina belgilangan tezlikda qoladi. */
const OVERSPEED = 4
/**
 * Yo'lga yopishish. Yerda: do'ng ustida mashinani uloqtiradigan markazdan qochma kuchning `keep` g dan ortig'i `most` g gacha qaytariladi.
 * Havoda: tez uchgan mashina og'irroq bo'ladi, `from` m/s dan boshlab har `per` m/s da bir g, ko'pi bilan `air` g.
 * Bu qo'shimcha yerdan uzilgan ondagi tezlikdan bir marta hisoblanadi va yerga tushguncha o'zgarmaydi: sakrash tekis yoy bo'lib chiqadi,
 * mashina chiqishda pastga tortilib, tushishda muallaq qolmaydi. Taxta tramplinda `deck` m/s gacha tegilmaydi, tezrog'i `leap` m/s da bir g dan og'irlashadi.
 */
const STICK = { from: 12, per: 14, air: 3, most: 4, keep: 1, reach: 5, wing: 0.25, deck: 18, leap: 14, leapMost: 3.6 }
/**
 * Havoda mashina qo'nadigan yerga to'g'rilanadi. Gaz (nitro ham) burunni ko'pi bilan `nose` rad ko'taradi, tormoz shuncha tushiradi:
 * pedal bosilgani uchun mashina hech qachon dumalab ketmaydi, to'liq aylanish faqat rul bilan (FLIP). Pedal bosib turgan mashina qiyshiq
 * qo'nadi va silliq qo'nish mukofotini olmaydi. `pull` va `calm` — kuchi va tinchlanishi, `limit` — havodagi
 * aylanish tezlanishiga nisbatan eng katta kuchi, `late` — shuncha soniyada to'la kuchga chiqadi, `most` — moslanadigan eng tik qiyalik, rad.
 */
const LEVEL = { pull: 9, calm: 6, limit: 1.5, late: 0.45, most: 0.7, nose: 0.42 }
/**
 * Bitta o'q yoki tumshuq oldin tegsa, mashina ag'darilib ketmaydi: og'irlik markazi past, g'ildiraklar orasi keng, shuning uchun yerga
 * nisbatan `tilt` rad (65°) dan kam qiyshaygan mashina g'ildiragiga qaytadi. `spin` rad/s dan ortiq aylanish `calm` tezlikda so'nadi,
 * `right` — g'ildirakka qaytaruvchi kuch, 1/s². Bundan qiyshiqroq tushgani ag'dariladi.
 */
export const LAND = { tilt: 1.134, spin: 1.2, calm: 40, right: 14 }
/**
 * Osma zarbani yutadi: yerga tushgan mashina koptokdek qayta sakramaydi. Tekkandan keyin `time` soniya davomida yerdan
 * uzoqlashish tezligi ko'pi bilan `least` + tushish tezligining `share` ulushi bo'ladi, ortig'i so'nadi.
 */
const SOAK = { time: 0.25, least: 0.8, share: 0.05 }
/** Qiyshiq qo'nish tezlikni yeydi: yer bilan burchak sinusi `from` dan oshsa boshlanadi, `full` da eng ko'pi — tezlikning `most` ulushi. */
const SCRUB = { from: 0.14, full: 0.6, most: 0.3 }
/** Silliq qo'nish mukofoti: mashina shuncha soniya qo'shimcha itariladi, m/s². Eng yuqori tezlikdan biroz oshishi ham mumkin. */
export const DASH = { time: 0.7, push: 5, over: 1.06 }
/**
 * Salto: havoda rul tugmalari mashinani aylantiradi (o'ngga — orqaga, chapga — oldinga), nitro bosib turganda ham.
 * `spin` va `accel` — mashinaning havodagi aylanish tezligi va tezlanishiga nisbatan; `wait` — yerdan uzilgach shuncha soniyadan keyin,
 * mayda sakrashda rul rul bo'lib qoladi. Tugma qo'yilsa, mashina `ahead` soniyadan keyin turadigan burchagiga eng yaqin tomondan to'g'rilanadi.
 */
export const FLIP = { spin: 2.4, accel: 9, wait: 0.08, ahead: 0.22, pull: 24, calm: 9, limit: 10 }

/**
 * To'r: `pull` — tezlik soniyasiga necha barobar so'nadi, `still` m/s dan sekin mashina `hold` kuch bilan ushlanadi.
 * Hamma bo'lak bir xil sekinlashadi, shuning uchun mashinani ag'daradigan kuch paydo bo'lmaydi; qiyshayib qolgani esa g'ildiragiga o'giriladi.
 * `fuel` — soniyasiga bakka shuncha qaytadi: to'xtab yana tezlashishga ketadigan benzin shundan qoplanadi.
 */
export const WEB = { pull: 3.2, still: 2.5, hold: 45, turn: 7, spin: 4, fuel: 0.016 * THIRST }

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
  /** Prujina bikrligi, N/m, va so'ndirgich, N·s/m: statik yuk atrofida. */
  k: number
  c: number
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
  /** Nitro balonida qolgani, 0…1. */
  nitro = 1
  /** Balon bo'shadi: tugma qo'yib yuborilguncha yoki balon to'lguncha qayta yonmaydi, aks holda alanga uzuq-yuluq chiqardi. */
  private spent = false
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
  /** Shu parvozda tortishishga qo'shilgan og'irlik, m/s²: yerdan uzilgan onda aniqlanadi. */
  private weight = 0
  /** Silliq qo'nishdan keyingi itarish yana shuncha soniya davom etadi. */
  dash = 0
  /** Oxirgi tushish tezligi va zarba yutilishiga qolgan vaqt. */
  private fall = 0
  private soak = 0
  private hardest = 0
  /** Shu parvozda rul bilan aylantirilgan. */
  private flipped = false
  /** Salto qilib yurgan mashina hali yerga tushmadi. */
  get rolling(): boolean { return this.flipped }
  private shift = 0
  private hold = 0
  /** G'ildiraklar mashinani shuncha tezlashtiryapti yoki to'xtatyapti, m/s², silliqlangan. */
  private surge = 0
  private last = 0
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
    this.hull = shape(car.hull, 0.2)
    // Osma tubiga yetib, tagi yerga tekkan mashina birdan to'xtab qolmaydi: temir yerda sirpanadi.
    this.hull.setFrictionCombineRule(RAPIER.CoefficientCombineRule.Multiply)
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
        hub, body, collider, slider, axle, offsetX, staticLoad: sprung * share * G, k: 0, c: 0,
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
      w.k = m * omega * omega * this.tuning.stiffness
      w.c = 2 * s.damping * Math.sqrt(w.k * m) * this.tuning.damping
      this.stroke(w, 0)
    }
    this.world.gravity = { x: 0, y: -G * this.tuning.gravity }
  }

  /** Osmaning shu ondagi kuchi. `rate` — siqilish tezligi, m/s: + siqilyapti, − qaytyapti. */
  private stroke(w: Wheel, rate: number): void {
    const t = w.state.travel
    const { bump } = this.car.suspension
    const deep = clamp(t / bump, 0, 1.5)
    const load = w.staticLoad * this.tuning.gravity
    // Dvigatel prujinasi chiziqli, shuning uchun egri kuch shu nuqtadagi urinmasi bilan beriladi.
    const force = load + w.k * t + load * STROKE.spring * deep * deep * deep
    const k = w.k + (load * STROKE.spring * 3 * deep * deep) / bump
    const c = w.c * (rate > 0 ? 1 + (STROKE.squash - 1) * deep + STROKE.slam * clamp((rate - 2.5) / 4, 0, 1) : STROKE.rebound)
    w.slider.configureMotorPosition(t - force / k, k, c)
  }

  /** Fizika qadamidan OLDIN chaqiriladi: kuchlarni qo'yadi. */
  control({ gas, brake, turbo = false, left = false, right = false }: Input, dt: number): void {
    const { car, chassis, tuning } = this
    const input = { gas: gas || turbo, brake }
    const { front, rear } = this.wheels
    const angle = chassis.rotation()
    const fx = dcos(angle)
    const fy = dsin(angle)
    const v = chassis.linvel()
    this.speed = v.x * fx + v.y * fy
    const grounded = front.state.contact || rear.state.contact
    const spinning = chassis.angvel()
    for (const w of [front, rear]) {
      const u = w.hub.linvel()
      this.stroke(w, (u.y - v.y) * fx - (u.x - v.x) * fy - spinning * (w.offsetX - car.com.x))
    }

    // Tormoz pedali oldinga ketayotganda to'xtatadi, to'xtagach orqaga yurgizadi.
    const wantsReverse = input.brake && !input.gas && grounded && this.speed < 0.6
    const wantsBrake = (input.brake && !wantsReverse) || (input.gas && this.gear === -1 && this.speed < -0.6)
    this.braking = wantsBrake
    const target = this.fuel <= 0 || (wantsBrake && input.brake) ? 0 : input.gas || wantsReverse ? 1 : 0
    this.throttle += clamp(target - this.throttle, -dt / 0.08, dt / 0.14)
    // Yerda tormoz turboni o'chiradi, havoda esa burunni pastga qaratadi.
    const { thrust } = car
    if (!turbo || this.nitro >= 1) this.spent = false
    const blow = turbo && !this.spent && this.fuel > 0 && (!grounded || (!brake && this.speed > -0.6))
    this.nitro = clamp(this.nitro + (blow ? -dt / TURBO.burn : dt / TURBO.fill), 0, 1)
    if (this.nitro === 0) this.spent = true
    this.boost = clamp(this.boost + (blow ? dt / 0.12 : -dt / 0.25), 0, 1)
    const burn = IDLE_BURN + (1 - IDLE_BURN) * this.throttle
    this.fuel = Math.max(0, this.fuel - (burn * THIRST * dt) / car.tank)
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
    // Eng yuqori tezlikka yetganda dvigatel tortmay qo'yadi.
    engine *= clamp((car.top * 1.003 - this.speed) / (car.top * 0.008), 0, 1)
    const axleTorque = engine * ratio
    if (axleTorque !== 0) {
      for (const [w, share] of [[front, car.drive.front], [rear, car.drive.rear]] as const) {
        if (share === 0) continue
        let grab = 1
        if (car.slipLimit > 0) {
          // Kuchli mashina g'ildiragini joyida aylantirib turmasin: yengillashib qolgan o'qqa kuch kam beriladi.
          const spin = Math.abs(w.body.angvel()) * car.wheel.radius - Math.abs(this.speed)
          grab = clamp(1.6 - spin / (car.slipLimit * (SURFACES[w.state.surface].slide < 0.95 ? SLIP.loose : 1)), 0.05, 1)
        }
        const impulse = axleTorque * share * grab * dt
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
      const slide = clamp((Math.abs(w.state.slip) - SLIP.from) / (SLIP.at - SLIP.from), 0, 1)
      w.collider.setFriction(car.grip * tuning.grip * s.grip * (SLIP.hold + (s.slide - SLIP.hold) * slide))
    }

    // Havo qarshiligi va yerga bosish kuchi.
    const v2 = v.x * v.x + v.y * v.y
    const speedAbs = Math.sqrt(v2)
    const drag = 0.5 * 1.2 * car.dragArea * speedAbs * dt
    const down = 0.5 * 1.2 * car.downforceArea * v2 * dt
    const top = this.dash > 0 ? car.top * DASH.over : car.top
    const over = grounded ? Math.max(0, this.speed - top) * OVERSPEED * car.mass * dt : 0
    const room = clamp((top - (grounded ? this.speed : speedAbs)) / (car.top * 0.05), 0, 1)
    const push = (this.boost * (grounded ? TURBO.push : TURBO.air) * thrust + (grounded && this.dash > 0 && !wantsBrake ? DASH.push : 0)) * room * car.mass * dt
    this.dash = Math.max(0, this.dash - dt)
    chassis.applyImpulse({ x: -v.x * drag + fy * down + fx * (push - over), y: -v.y * drag - fx * down + (grounded ? fy : Math.min(0, fy)) * push - fy * over }, true)

    const hold = this.stick(chassis.translation().x, v.x, grounded) * car.mass * dt
    if (hold > 0) chassis.applyImpulse({ x: 0, y: -hold }, true)

    // Havodagi boshqaruv: gaz — old qism yuqoriga, tormoz — pastga.
    this.airborne = grounded ? 0 : this.airborne + dt
    const both = front.state.contact && rear.state.contact
    // Gazda orqasi cho'kadi, tormozda oldi egiladi: g'ildirak kuchi og'irlik markazidan pastda ishlaydi. Tepalikda turgan mashina ham orqasiga og'adi.
    const pull = grounded && dt > 0 ? clamp((this.speed - this.last) / dt + G * tuning.gravity * fy, -LEAN.most, LEAN.most) : 0
    this.last = this.speed
    this.surge += (pull - this.surge) * Math.min(1, dt * LEAN.smooth)
    if (both) chassis.applyTorqueImpulse(this.surge * car.mass * LEAN.share * clamp(1 + ((car.mass - 1600) / 1600) * LEAN.heavy, 0.55, 1.8) * dt, true)
    if ((grounded || this.bodyContact) && !both) {
      const spin = chassis.angvel()
      const over = spin - clamp(spin, -LAND.spin, LAND.spin)
      const slope = this.grade(chassis.translation().x)
      // Burchak farqining kosinusi: mashina yo'nalishi (fx, fy) bilan yer yo'nalishi (1, slope) orasida.
      const n = Math.sqrt(1 + slope * slope)
      // Yo'nalishlar orasidagi burchak sinusi: qiyshayish qaysi tomonga va qancha.
      if (fx + fy * slope > dcos(LAND.tilt) * n) chassis.applyTorqueImpulse((-over * Math.min(1, LAND.calm * dt) - (LAND.right * dt * (fy - fx * slope)) / n) * car.inertia, true)
    }
    const authority = grounded ? (both ? 0 : 0.35) : clamp(this.airborne / 0.08, 0, 1)
    if (authority > 0) {
      const spin = chassis.angvel()
      const flip = grounded ? 0 : (right ? 1 : 0) - (left ? 1 : 0)
      this.flipped = !grounded && (this.flipped || (flip !== 0 && this.airborne > FLIP.wait))
      // Saltodan keyin pedal bosib turilsa ham mashina tekis o'nglanadi: barmoqni olish shart emas.
      const dir = this.flipped ? 0 : (input.gas ? 1 : 0) - (input.brake ? 1 : 0)
      const { accel, maxSpin } = car.air
      let a = 0
      if (flip !== 0 && this.flipped) a = clamp((flip * maxSpin * FLIP.spin - spin) * 8, -accel * FLIP.accel, accel * FLIP.accel)
      else if (grounded) a = -spin * 1.1
      else {
        // Burun qo'nadigan joyning qiyaligiga moslanadi: ag'darilib ketayotgan mashina ham eng yaqin tomondan o'nglanadi.
        const off = clamp(this.grade(chassis.translation().x + v.x * 0.4), -LEVEL.most, LEVEL.most) + dir * LEVEL.nose - angle
        const turn = off - TAU * Math.round((off - (this.flipped ? spin * FLIP.ahead : 0)) / TAU)
        const limit = accel * (this.flipped ? FLIP.limit : LEVEL.limit * clamp(this.airborne / LEVEL.late, 0.3, 1))
        a = this.flipped ? clamp(turn * FLIP.pull - spin * FLIP.calm, -limit, limit) : clamp(turn * LEVEL.pull - spin * LEVEL.calm, -limit, limit)
      }
      chassis.applyTorqueImpulse(a * authority * tuning.air * car.inertia * dt, true)
    }
  }

  /** To'rda: mashina sekinlashadi va yo'lga tekis turadi. Har mayda qadamda, kuchlardan keyin chaqiriladi. */
  tangle(dt: number): void {
    const { chassis } = this
    const { front, rear } = this.wheels
    const v = chassis.linvel()
    const grounded = front.state.contact || rear.state.contact || this.bodyContact
    const slow = v.x * v.x + v.y * v.y < WEB.still * WEB.still
    const keep = 1 - Math.min(1, (grounded && slow ? WEB.hold : WEB.pull) * dt)
    for (const b of [chassis, front.hub, front.body, rear.hub, rear.body]) {
      const u = b.linvel()
      b.setLinvel({ x: u.x * keep, y: grounded ? u.y * keep : u.y }, true)
    }
    for (const w of [front, rear]) w.body.setAngvel(w.body.angvel() * keep, true)
    // Burchak yo'l qiyaligiga qaytadi: salto o'rtasida ushlangan mashina ham g'ildiragi bilan tushadi.
    if (front.state.contact && rear.state.contact) return
    const off = this.grade(chassis.translation().x) - chassis.rotation()
    chassis.setAngvel(clamp((off - TAU * Math.round(off / TAU)) * WEB.turn, -WEB.spin, WEB.spin), true)
  }

  /** Mashina tushadigan yo'lning qiyaligi: ko'prikdan balandda bo'lsa — ko'prikniki, tagidagi jarniki emas. */
  private grade(x: number): number {
    const { y } = this.chassis.translation()
    for (const list of [this.track.spans, this.track.decks]) for (const d of list)
      if (x > d.x0 && x < d.x1 && y > deckLine(d, x)) return (d.y1 - d.y0) / (d.x1 - d.x0)
    return this.track.slopeAt(x)
  }

  /** Fizika qadamidan keyin: qo'nish zarbasidan qayta sakrash so'ndiriladi. */
  private absorb(dt: number): void {
    const { chassis } = this
    const slope = this.grade(chassis.translation().x)
    const n = Math.sqrt(1 + slope * slope)
    const v = chassis.linvel()
    const away = (v.y - v.x * slope) / n
    const touch = this.bodyContact || this.wheels.front.state.contact || this.wheels.rear.state.contact
    if (!touch && this.soak === 0) { this.fall = -away; return }
    if (this.fall > 2) {
      const angle = chassis.rotation()
      const skew = clamp((Math.abs(dsin(angle) - dcos(angle) * slope) / n - SCRUB.from) / (SCRUB.full - SCRUB.from), 0, 1) * SCRUB.most
      if (skew > 0) for (const b of [chassis, this.wheels.front.hub, this.wheels.front.body, this.wheels.rear.hub, this.wheels.rear.body]) this.slow(b, -v.x * skew, -v.x * slope * skew)
      this.soak = SOAK.time
      this.hardest = this.fall
      this.fall = 0
    }
    if (this.soak === 0) return
    this.soak = Math.max(0, this.soak - dt)
    const extra = away - SOAK.least - SOAK.share * this.hardest
    if (extra <= 0) return
    for (const w of [this.wheels.front, this.wheels.rear]) for (const b of [w.hub, w.body]) this.slow(b, (extra * slope) / n, -extra / n)
    this.slow(chassis, (extra * slope) / n, -extra / n)
  }

  private slow(b: RAPIER.RigidBody, x: number, y: number): void {
    const v = b.linvel()
    b.setLinvel({ x: v.x + x, y: v.y + y }, true)
  }

  /** Mashinani yo'lga bosib turadigan qo'shimcha tezlanish, m/s². */
  private stick(x: number, vx: number, grounded: boolean): number {
    if (!grounded) return this.weight
    const g = G * this.tuning.gravity
    const heavy = 1 + STICK.wing * Math.min(1, this.car.downforceArea)
    // Taxta tramplindan baland ko'prikka chiqish uchun sakrash kerak.
    const ramp = this.track.decks.some((d) => x > d.foot && x < d.x0 + 4)
    const fast = Math.max(0, Math.abs(vx) - (ramp ? STICK.deck : STICK.from))
    this.weight = (ramp ? clamp(fast / STICK.leap, 0, STICK.leapMost) : clamp(fast / STICK.per, 0, STICK.air)) * g * heavy
    if (ramp || fast === 0 || this.plank >= 0) return 0
    const { reach } = STICK
    const bend = (2 * this.track.heightAt(x) - this.track.heightAt(x - reach) - this.track.heightAt(x + reach)) / (reach * reach)
    return clamp(vx * vx * bend - STICK.keep * g, 0, STICK.most * g * heavy)
  }

  /** Fizika qadamidan KEYIN chaqiriladi: holatni o'qiydi. */
  read(dt: number): void {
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
    if (!this.roofContact) this.absorb(dt)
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
