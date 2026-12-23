import type { CarKey, CarSpec } from '@sr/content'
import * as THREE from 'three'
import { buildBody, lofts } from './car/body.ts'
import { SHAPES } from './car/shapes.ts'
import { merge, toGeometry } from './carModel.ts'
import type { Pose } from './view.ts'

/** Arvoh yo'lning orqa qatorida yuradi: o'yinchi mashinasini to'smaydi. */
const LANE = -2

/** Shaffof, cheti yorug' shakl. Avval faqat chuqurlik yoziladi, shunda ichki yuzalar ko'rinmaydi. */
export class GhostCar {
  readonly root = new THREE.Group()
  private readonly body = new THREE.Group()
  private readonly front = new THREE.Group()
  private readonly rear = new THREE.Group()
  private readonly solid = new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })
  private readonly mist = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { color: { value: new THREE.Color(0x9fe0ff) }, power: { value: 1 } },
    vertexShader: `varying vec3 n; varying vec3 e;
      void main() { vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; e = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform vec3 color; uniform float power; varying vec3 n; varying vec3 e;
      void main() { float f = 1. - abs(dot(normalize(n), normalize(e))); gl_FragColor = vec4(color * (.55 + .75 * f), power * (.2 + .62 * f * f)); }`,
  })

  constructor(key: CarKey, spec: CarSpec) {
    const shape = SHAPES[key]
    const s = buildBody(shape, lofts(shape), 0.32)
    this.add(this.body, toGeometry([s.whole, s.cabin, ...(s.roof ? [s.roof] : []), ...s.windows.map((w) => w.patch)]))
    const r = spec.wheel.radius
    const rim = shape.wheels.rim
    const profile = [[rim, -0.1], [r, -0.09], [r, 0.09], [rim, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))
    const wheel = merge([-0.74, 0.74].flatMap((z) => [
      new THREE.LatheGeometry(profile, 28).rotateX(Math.PI / 2).translate(0, 0, z),
      ...Array.from({ length: 5 }, (_, i) => new THREE.BoxGeometry(rim, 0.05, 0.04).translate(rim / 2, 0, z).rotateZ((i * Math.PI * 2) / 5)),
    ]))
    this.add(this.front, wheel)
    this.add(this.rear, wheel)
    this.root.add(this.body, this.front, this.rear)
  }

  private add(to: THREE.Group, g: THREE.BufferGeometry): void {
    const depth = new THREE.Mesh(g, this.solid)
    const glow = new THREE.Mesh(g, this.mist)
    depth.renderOrder = 1
    glow.renderOrder = 1.1
    to.add(depth, glow)
  }

  /** power: 1 — to'liq ko'rinadi, 0 — yo'q. */
  move(prev: Pose, next: Pose, alpha: number, power: number): void {
    this.root.visible = power > 0.01
    this.mist.uniforms.power.value = power
    const at = (i: number) => prev.v[i] + (next.v[i] - prev.v[i]) * alpha
    const turn = (i: number) => {
      const d = next.v[i] - prev.v[i]
      return prev.v[i] + (d - Math.PI * 2 * Math.round(d / (Math.PI * 2))) * alpha
    }
    ;[this.body, this.front, this.rear].forEach((g, k) => {
      g.position.set(at(k * 3), at(k * 3 + 1), LANE)
      g.rotation.z = turn(k * 3 + 2)
    })
  }

  dispose(): void {
    this.root.traverse((o) => { if (o instanceof THREE.Mesh) o.geometry.dispose() })
    this.solid.dispose()
    this.mist.dispose()
  }
}
