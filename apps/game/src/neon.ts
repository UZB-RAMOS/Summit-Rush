import { GLOW } from './world/glow.ts'
import * as THREE from 'three'

/** Mashina ostidagi neon yorug'i: polga tushgan yumshoq dog', chetga qarab so'nadi. */
export class NeonPool {
  readonly mesh: THREE.Mesh
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, ...GLOW, toneMapped: false,
    uniforms: { tone: { value: new THREE.Color() }, power: { value: 0 }, reach: { value: new THREE.Vector2(2, 0.9) } },
    vertexShader: 'varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 tone; uniform float power; uniform vec2 reach; varying vec2 at;
      void main() {
        vec2 q = abs(at) - reach + .4;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .4;
        // Eng yorug' joyi — ostona chizig'i; ichkarida sal xiraroq.
        float glow = d < 0. ? mix(.35, 1., exp(d * 3.)) : exp(-d * 2.3);
        float edge = 1. - smoothstep(1.1, 1.7, d);
        gl_FragColor = vec4(tone * glow * edge * power, 1.);
      }`,
  })

  constructor() {
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 5.4).rotateX(-Math.PI / 2), this.material)
    this.mesh.visible = false
    this.mesh.renderOrder = 0.5
  }

  /** power 0…1; half — mashinaning yarim uzunligi. */
  set(tone: THREE.Color | null, power: number, half: number): void {
    this.mesh.visible = !!tone && power > 0.01
    if (!tone) return
    this.material.uniforms.tone.value.copy(tone)
    this.material.uniforms.power.value = power
    this.material.uniforms.reach.value.set(half * 0.9, 0.88)
  }
}
