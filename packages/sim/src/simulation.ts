import * as RAPIER from '@dimforge/rapier2d-deterministic'
import type { CarSpec } from '@sr/content'
import { dcos } from './dmath.ts'
import type { Track } from './track.ts'
import { DEFAULT_TUNING, GROUND_GROUPS, Vehicle, type Input, type Tuning, type WheelState } from './vehicle.ts'

export const DT = 1 / 120
export const ROOF_LIMIT_S = 2

export type Status = 'running' | 'crashed' | 'finished'

export interface SimState {
  tick: number
  time: number
  status: Status
  /** Startdan eng uzoq borilgan masofa, metr. */
  distance: number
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

export interface SimOptions { track: Track; car: CarSpec; tuning?: Partial<Tuning>; startX?: number }

export class Simulation {
  readonly track: Track
  readonly state: SimState
  readonly vehicle: Vehicle
  readonly world: RAPIER.World
  private digest = 0x811c9dc5
  private readonly view = new DataView(new ArrayBuffer(8))

  constructor(options: SimOptions) {
    const { track, car } = options
    this.track = track
    this.world = new RAPIER.World({ x: 0, y: -9.81 })
    this.world.timestep = DT
    this.world.integrationParameters.numSolverIterations = 6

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
    const v = this.vehicle
    this.state = {
      tick: 0, time: 0, status: 'running', distance: 0,
      chassis: { x: startX, y: v.chassis.translation().y, angle: 0 },
      front: v.wheels.front.state, rear: v.wheels.rear.state,
      speed: 0, rpm: v.rpm, gear: 1, throttle: 0, braking: false, airborne: 0, stuck: 0,
    }
  }

  step(input: Input): void {
    const { state: s, vehicle: v } = this
    // Tugaganidan keyin mashina o'zi to'xtaydi, tugmalar ishlamaydi.
    const active = s.status === 'running' ? input : { gas: false, brake: s.status === 'finished' && v.speed > 0.8 }
    v.control(active, DT)
    this.world.step()
    v.read()

    const p = v.chassis.translation()
    const angle = v.chassis.rotation()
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
    if (s.status === 'running') {
      s.distance = Math.max(s.distance, p.x - this.track.startX)
      const upsideDown = dcos(angle) < 0.15 && v.bodyContact
      const vel = v.chassis.linvel()
      const wedged = v.bodyContact && !s.front.contact && !s.rear.contact && vel.x * vel.x + vel.y * vel.y < 0.25
      s.stuck = v.roofContact || upsideDown || wedged ? s.stuck + DT : 0
      if (s.stuck >= ROOF_LIMIT_S) s.status = 'crashed'
      else if (s.distance >= this.track.length) s.status = 'finished'
    }
    for (const value of [p.x, p.y, angle, s.front.y, s.rear.y, s.front.angle, s.rear.angle, v.rpm]) this.mix(value)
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
