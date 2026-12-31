import { GLOW } from './world/glow.ts'
import * as THREE from 'three'
import type { CarModel } from './carModel.ts'
import type { Look } from './world/climate.ts'

const LONG = 10

/** Faralardan chiqqan ko'rinadigan nur: tunda xira, tuman, yomg'ir va qorda quyuqroq. */
export class Beams {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly uniforms = { color: { value: new THREE.Color() }, power: { value: 0 }, width: { value: 0.6 }, far: { value: 0 } }

  constructor() {
    // Ikki lavha: yaqin va uzoq fara. x — masofa ulushi, y — nurning cheti, z — qaysi fara.
    const g = new THREE.BufferGeometry()
    const p = [1, -1].flatMap((side) => [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]].flatMap(([x, y]) => [x, y, side]))
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...GLOW,
      vertexShader: `uniform float width, far; varying vec2 at; varying float own;
        void main(){ at = position.xy; own = position.z > 0. ? 1. : far; float half_ = .07 + position.x * 1.25;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x * ${LONG.toFixed(1)}, position.y * half_ - position.x * .75, position.z * width, 1.); }`,
      fragmentShader: `uniform vec3 color; uniform float power; varying vec2 at; varying float own;
        void main(){ float a = exp(-at.x * 3.4) * smoothstep(1., .55, at.x) * exp(-at.y * at.y * 3.2) * (1. - smoothstep(.75, 1., abs(at.y)));
          gl_FragColor = vec4(color * a * power * own, 1.);
        #include <colorspace_fragment>
        }`,
    }))
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 3
    this.mesh.visible = false
  }

  update(car: CarModel | null, o: Look | null, angle: number, glow: number, x: number, y: number, side: number, eye: THREE.Vector3): void {
    const thick = o ? 0.13 + 0.75 * Math.min(1, Math.max(o.air.fog, o.air.dust * 0.7, o.air.rain * 0.4, o.air.snow * 0.35)) : 0
    const power = car && o ? Math.min(1, o.beam) * thick * glow * Math.max(0, 1 - o.day * (1.15 - 0.6 * Math.max(o.air.fog, o.air.dust))) : 0
    this.mesh.visible = power > 0.01
    if (!this.mesh.visible) return
    const at = car!.lamp
    const [c, s] = [Math.cos(angle), Math.sin(angle)]
    const up = at.y + car!.lift
    this.mesh.position.set(x + at.x * c - up * s, y + at.x * s + up * c, 0)
    this.mesh.rotation.z = angle
    this.uniforms.width.value = at.z
    // Yon tomondan qaralganda narigi fara kuzov ortida: uning nuri kapot ustidan chiqib qolmasin.
    const ahead = (eye.x - this.mesh.position.x) / Math.max(1, Math.hypot(eye.x - this.mesh.position.x, eye.z - side))
    this.uniforms.far.value = THREE.MathUtils.smoothstep(Math.abs(ahead), 0.45, 0.8)
    this.uniforms.color.value.copy(car!.headLamp.emissive)
    this.uniforms.power.value = power * 0.55
  }
}
