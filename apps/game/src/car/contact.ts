import * as THREE from 'three'

const COLUMNS = 26
const MARGIN = 0.75
const DEEP = 1.75

/** Mashinaning yerdagi izi, kuzov koordinatasida, metr. */
export interface Footprint { tail: number; nose: number; /** Yarim eni. */ wide: number; axles: readonly [number, number]; track: number }

/**
 * Mashina tagidagi soya. Yer shakliga yopishib yotadi, shuning uchun do'ngda ham yo'l ostiga kirib ketmaydi.
 * Eng to'q joyi kuzov tagi va g'ildiraklar yerga tekkan nuqta; soya xaritasi o'chiq telefonda ham mashina yerda turibdi.
 */
export class ContactShadow {
  readonly mesh: THREE.Mesh
  private readonly place = new Float32Array((COLUMNS + 1) * 2 * 3)
  private readonly at = new Float32Array((COLUMNS + 1) * 2 * 2)
  private readonly material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
    uniforms: { size: { value: new THREE.Vector2(2, 0.86) }, axles: { value: new THREE.Vector2(1.3, -1.3) }, track: { value: 0.74 }, blur: { value: 0 }, power: { value: 1 } },
    vertexShader: 'attribute vec2 at; varying vec2 p; void main() { p = at; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec2 size, axles; uniform float track, blur, power; varying vec2 p;
      void main() {
        vec2 q = abs(p) - size + .4;
        float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .4;
        float body = 1. - smoothstep(-.5 - blur, .46 + blur, d);
        float z = (abs(p.y) - track) / .2;
        vec2 x = (p.xx - axles) / .34;
        float tyre = max(exp(-x.x * x.x - z * z), exp(-x.y * x.y - z * z)) * exp(-blur * 3.);
        gl_FragColor = vec4(0., 0., 0., (1. - (1. - body * .92) * (1. - tyre * .8)) * power);
      }`,
  })

  constructor() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.place, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('at', new THREE.BufferAttribute(this.at, 2).setUsage(THREE.DynamicDrawUsage))
    const index: number[] = []
    for (let i = 0; i < COLUMNS; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3)
    g.setIndex(index)
    this.mesh = new THREE.Mesh(g, this.material)
    this.mesh.frustumCulled = false
  }

  fit({ tail, nose, wide, axles, track }: Footprint): void {
    const u = this.material.uniforms
    this.mid = (nose + tail) / 2
    u.size.value.set((nose - tail) / 2 - 0.08, wide - 0.06)
    u.axles.value.set(axles[0] - this.mid, axles[1] - this.mid)
    u.track.value = track
  }
  private mid = 0

  /** height — shu x dagi yer yoki ko'prik balandligi; lift — g'ildirak yerdan qancha uzildi, metr. */
  update(x: number, z: number, height: (x: number) => number, lift: number, power: number, turn = 0): void {
    const up = Math.max(0, lift)
    const u = this.material.uniforms
    u.power.value = power * Math.max(0, 1 - up * 0.36)
    u.blur.value = Math.min(0.8, up * 0.4)
    this.mesh.visible = u.power.value > 0.01
    if (!this.mesh.visible) return
    const [c, s] = [Math.cos(turn), Math.sin(turn)]
    const half = u.size.value.x + MARGIN
    const ground = height(x)
    for (let i = 0; i <= COLUMNS; i++)
      for (let k = 0; k < 2; k++) {
        const a = half * ((i / COLUMNS) * 2 - 1)
        const b = k ? DEEP : -DEEP
        const dx = (a + this.mid) * c + b * s
        const v = i * 2 + k
        this.place.set([dx, height(x + dx) - ground, b * c - (a + this.mid) * s], v * 3)
        this.at.set([a, b], v * 2)
      }
    this.mesh.position.set(x, ground + 0.012, z)
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.at.needsUpdate = true
  }

  dispose(): void {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
