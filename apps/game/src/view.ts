import { SURFACES, type CarSpec } from '@sr/content'
import type { SimState, Track } from '@sr/sim'
import * as THREE from 'three'
import { createCoupe, type CarModel } from './carModel.ts'
import { Dust } from './dust.ts'
import { Mountains, Terrain } from './terrain.ts'

export type Quality = 'low' | 'medium' | 'high'
export const QUALITY: Record<Quality, { label: string; pixelRatio: number; shadow: number; trees: number }> = {
  low: { label: 'Past', pixelRatio: 1, shadow: 0, trees: 0.45 },
  medium: { label: 'Oʻrta', pixelRatio: 1.5, shadow: 1024, trees: 0.8 },
  high: { label: 'Yuqori', pixelRatio: 2, shadow: 2048, trees: 1 },
}

/** Bitta fizika qadamidagi ko'rinadigan holat nusxasi (silliqlash uchun). */
export interface Pose { v: Float64Array }
export const createPose = (): Pose => ({ v: new Float64Array(9) })
export function capture(pose: Pose, s: SimState): void {
  pose.v.set([s.chassis.x, s.chassis.y, s.chassis.angle, s.front.x, s.front.y, s.front.angle, s.rear.x, s.rear.y, s.rear.angle])
}
const TAU = Math.PI * 2
const isAngle = (i: number) => i % 3 === 2

const SKY_TOP = 0x4f9fce
const SKY_LOW = 0xf7e2bd
const DUST = [new THREE.Color(0xb9bcbd), new THREE.Color(0xc99a68)]

export class View {
  readonly renderer: THREE.WebGLRenderer
  private readonly scene = new THREE.Scene()
  private readonly camera = new THREE.PerspectiveCamera(32, 1, 0.5, 600)
  private readonly sun = new THREE.DirectionalLight(0xffe9c4, 2.5)
  private readonly blob: THREE.Mesh
  private readonly dust = new Dust()
  private readonly car: CarModel
  private terrain: Terrain
  private mountains: Mountains
  private quality: Quality = 'medium'
  private readonly now = new Float64Array(9)
  private readonly look = { x: 0, y: 1, ahead: 4, dist: 17, shake: 0 }
  private readonly ro: ResizeObserver
  private track: Track

  constructor(private readonly canvas: HTMLCanvasElement, track: Track, spec: CarSpec) {
    this.track = track
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.02
    this.renderer.shadowMap.type = THREE.PCFShadowMap

    this.scene.background = this.sky()
    this.scene.fog = new THREE.Fog(0xcfe0dc, 70, 240)
    this.scene.environment = this.environment()
    this.scene.environmentIntensity = 0.5
    this.scene.add(new THREE.HemisphereLight(0xbfdcee, 0x5a6b3a, 0.85), this.sun, this.sun.target, this.dust.points)
    this.sun.shadow.camera.left = this.sun.shadow.camera.bottom = -26
    this.sun.shadow.camera.right = this.sun.shadow.camera.top = 26
    this.sun.shadow.camera.far = 90
    this.sun.shadow.bias = -0.0006
    this.sun.shadow.normalBias = 0.04

    this.car = createCoupe(spec)
    this.scene.add(this.car.body, this.car.front, this.car.rear, this.car.frontHub, this.car.rearHub)
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: this.blobTexture(), transparent: true, depthWrite: false }))
    this.scene.add(this.blob)

    this.terrain = new Terrain(track)
    this.mountains = new Mountains(track.seed)
    this.scene.add(this.terrain.group, this.mountains.group)

    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()
  }

  setTrack(track: Track): void {
    this.scene.remove(this.terrain.group, this.mountains.group)
    this.track = track
    this.terrain = new Terrain(track)
    this.mountains = new Mountains(track.seed)
    this.scene.add(this.terrain.group, this.mountains.group)
  }

  setQuality(q: Quality): void {
    this.quality = q
    const s = QUALITY[q]
    const on = s.shadow > 0
    if (this.renderer.shadowMap.enabled !== on) {
      this.renderer.shadowMap.enabled = on
      this.scene.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of [o.material].flat()) m.needsUpdate = true
      })
    }
    this.sun.castShadow = on
    if (on && this.sun.shadow.mapSize.x !== s.shadow) {
      this.sun.shadow.mapSize.set(s.shadow, s.shadow)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    this.blob.visible = !on
    this.resize()
  }

  /** Yangi yurish: kamera darhol startga keladi. */
  snap(pose: Pose): void {
    Object.assign(this.look, { x: pose.v[0], y: pose.v[1], ahead: 4, dist: 17, shake: 0 })
  }

  render(prev: Pose, next: Pose, alpha: number, state: SimState, dt: number): void {
    const n = this.now
    for (let i = 0; i < 9; i++) {
      let d = next.v[i] - prev.v[i]
      if (isAngle(i)) d -= TAU * Math.round(d / TAU)
      n[i] = prev.v[i] + d * alpha
    }
    const { car, look } = this
    const [x, y, angle] = n
    car.body.position.set(x, y, 0)
    car.body.rotation.z = angle
    for (const [g, hub, o] of [[car.front, car.frontHub, 3], [car.rear, car.rearHub, 6]] as const) {
      g.position.set(n[o], n[o + 1], 0)
      g.rotation.z = n[o + 2]
      hub.position.copy(g.position)
      hub.rotation.z = angle
    }
    car.brakeLight.emissiveIntensity = state.braking ? 3.2 : 0.35
    const lean = THREE.MathUtils.clamp((state.front.travel - state.rear.travel) * 2.2, -0.25, 0.25)
    car.head.rotation.z += (lean - car.head.rotation.z) * Math.min(1, dt * 10)

    this.emitDust(state)
    this.dust.update(dt)

    // Kamera: tezlikka qarab oldinga va orqaga suriladi.
    const speed = Math.max(0, state.speed)
    const portrait = this.camera.aspect < 1
    const k = (rate: number) => 1 - Math.exp(-rate * dt)
    look.x += (x - look.x) * k(14)
    look.y += (y - look.y) * k(state.airborne > 0 ? 4 : 6.5)
    look.ahead += ((portrait ? 1.5 : 3.6) + speed * (portrait ? 0.05 : 0.15) - look.ahead) * k(1.6)
    const height = y - this.track.heightAt(x)
    look.dist += ((portrait ? 25 : 16.5) + speed * 0.26 + Math.min(height, 12) * 0.55 - look.dist) * k(1.8)
    const cx = look.x + look.ahead
    this.camera.position.set(cx - 1.2, look.y + 3 + look.dist * 0.1, look.dist)
    this.camera.lookAt(cx, look.y + 2.5, 0)

    this.sun.target.position.set(cx, look.y, -4)
    this.sun.position.set(cx - 20, look.y + 30, 24)
    if (this.blob.visible) {
      const gy = this.track.heightAt(x)
      this.blob.position.set(x, gy + 0.03, 0)
      this.blob.rotation.z = Math.atan(this.track.slopeAt(x))
      ;(this.blob.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.6 - (y - gy) * 0.12)
    }
    this.terrain.update(cx, QUALITY[this.quality].trees)
    this.mountains.update(this.camera.position.x, look.y)
    this.renderer.render(this.scene, this.camera)
  }

  private emitDust(s: SimState): void {
    for (const w of [s.front, s.rear]) {
      if (!w.contact) continue
      const soil = w.surface === 1
      const slip = Math.abs(w.slip)
      const rate = Math.min(0.9, (slip > 1.2 ? slip * 0.12 : 0) + (soil ? Math.abs(s.speed) * 0.022 : 0))
      if (Math.random() < rate) this.dust.emit(w.x - 0.15, w.y - SURFACES[0].grip * 0.28, s.speed * 0.25 - Math.sign(s.speed) * 0.8, 0.5, DUST[w.surface])
    }
  }

  private resize(): void {
    const w = this.canvas.clientWidth || 1
    const h = this.canvas.clientHeight || 1
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, QUALITY[this.quality].pixelRatio))
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    this.camera.fov = w / h < 1 ? 44 : 32
    this.camera.updateProjectionMatrix()
    // Osmon rasmi (2:1) cho'zilmaydi, ortiqcha qismi kesiladi.
    const sky = this.scene.background as THREE.Texture
    const fit = w / h / 2
    sky.repeat.set(Math.min(1, fit), Math.min(1, 1 / fit))
    sky.offset.set(fit < 1 ? (1 - fit) * 0.18 : 0, 1 - sky.repeat.y)
    this.dust.setScale(h * this.renderer.getPixelRatio(), this.camera.fov)
  }

  private sky(): THREE.Texture {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 512
    const ctx = c.getContext('2d')!
    const g = ctx.createLinearGradient(0, 0, 0, 512)
    g.addColorStop(0, '#' + new THREE.Color(SKY_TOP).getHexString())
    g.addColorStop(0.45, '#a9d3df')
    g.addColorStop(0.78, '#' + new THREE.Color(SKY_LOW).getHexString())
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1024, 512)
    const s = ctx.createRadialGradient(250, 130, 8, 250, 130, 210)
    s.addColorStop(0, 'rgba(255,250,230,1)')
    s.addColorStop(0.12, 'rgba(255,246,214,.95)')
    s.addColorStop(0.17, 'rgba(255,240,200,.38)')
    s.addColorStop(1, 'rgba(255,236,190,0)')
    ctx.fillStyle = s
    ctx.fillRect(0, 0, 1024, 512)
    ctx.fillStyle = 'rgba(255,255,255,.5)'
    for (const [x, y, w] of [[560, 120, 150], [760, 200, 110], [90, 235, 100], [930, 90, 90]]) {
      for (let i = 0; i < 5; i++) {
        ctx.beginPath()
        ctx.ellipse(x + (i - 2) * w * 0.22, y - (2 - Math.abs(i - 2)) * 8, w * 0.24, 9 + (2 - Math.abs(i - 2)) * 7, 0, 0, TAU)
        ctx.fill()
      }
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }

  /** Bo'yoq va oynada aks etadigan sodda osmon. */
  private environment(): THREE.Texture {
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const s = new THREE.Scene()
    const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide,
      vertexShader: 'varying vec3 p; void main(){ p=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 p; void main(){ float y=p.y; vec3 sky=mix(vec3(1.15,1.05,.85),vec3(.16,.36,.62),smoothstep(0.,.55,y)); vec3 land=vec3(.22,.28,.12);
        vec3 c=mix(land,sky,smoothstep(-.04,.06,y)); c+=vec3(3.,2.6,1.8)*smoothstep(.96,.995,dot(p,normalize(vec3(-.45,.75,.5)))); gl_FragColor=vec4(c,1.); }`,
    }))
    s.add(dome)
    const map = pmrem.fromScene(s, 0.02).texture
    pmrem.dispose()
    return map
  }

  private blobTexture(): THREE.Texture {
    const c = document.createElement('canvas')
    c.width = c.height = 64
    const ctx = c.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 32)
    g.addColorStop(0, 'rgba(0,0,0,1)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
    return new THREE.CanvasTexture(c)
  }
}
