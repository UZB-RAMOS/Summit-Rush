import { GLOW } from './world/glow.ts'
import * as THREE from 'three'

/** Turbo olovi: egzozdan chiqadigan ko'k o'zakli alanga, kuchi 0…1. Odatda ikki tomonda bittadan. */
export class Flame {
  readonly group = new THREE.Group()
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...GLOW, toneMapped: false, side: THREE.DoubleSide,
    uniforms: { power: { value: 0 }, clock: { value: 0 } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float power, clock; varying vec2 at;
      float wave(float x) { return .5 + .25 * sin(x * 21. + clock * 61.) + .25 * sin(x * 37. - clock * 83.); }
      void main() {
        // at.x: 1 — quvur og'zi, 0 — alanga uchi.
        float along = 1. - at.x;
        float reach = power * (.72 + .28 * wave(1.));
        float body = 1. - smoothstep(reach * .35, reach, along);
        float half_ = (.16 + .5 * along) * (1. - along / max(reach, .01) * .75) * (.85 + .3 * wave(along));
        float side = 1. - smoothstep(half_ * .35, half_, abs(at.y - .5));
        vec3 tone = mix(vec3(.55, .8, 1.) * 1.5, vec3(1., .42, .08) * 1.25, smoothstep(.0, .55, along));
        gl_FragColor = vec4(tone * body * side, 1.);
      }`,
  })

  /** `length` va `width` — alanganing eng katta o'lchami, metr. */
  constructor(length = 1.9, width = 0.62) {
    const g = new THREE.PlaneGeometry(length, width).translate(-length / 2, 0, 0)
    for (const side of [-1, 1]) {
      const m = new THREE.Mesh(g, this.material)
      m.position.z = side
      this.group.add(m)
    }
    this.group.visible = false
    this.group.renderOrder = 3
  }

  /** (x, y) — quvur og'zi, z — mashina o'rtasidan uzoqligi: 0 ga yaqin — bitta alanga, manfiy — faqat chapda. */
  set(power: number, clock: number, x: number, y: number, z: number, angle: number): void {
    this.group.visible = power > 0.03
    this.material.uniforms.power.value = power
    this.material.uniforms.clock.value = clock % 60
    this.group.position.set(x, y, 0)
    const [left, right] = this.group.children
    left.visible = z < 0 || z > 0.03
    right.visible = z >= 0
    this.group.scale.z = Math.max(0.01, Math.abs(z))
    this.group.rotation.z = angle
  }
}
