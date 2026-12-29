import * as THREE from 'three'

const MAX = 320

/** G'ildirakdan chiqadigan chang: bitta chizish chaqiruvi, oldindan ajratilgan xotira. */
export class Dust {
  readonly points: THREE.Points
  private readonly pos = new Float32Array(MAX * 3)
  private readonly vel = new Float32Array(MAX * 3)
  private readonly look = new Float32Array(MAX * 2) // shaffoflik, o'lcham
  private readonly tint = new Float32Array(MAX * 3)
  private readonly age = new Float32Array(MAX).fill(9)
  /** Zichlik va o'lcham ko'paytirgichi: rangli tutun changdan quyuqroq. */
  private readonly body = new Float32Array(MAX)
  private next = 0

  constructor() {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('look', new THREE.BufferAttribute(this.look, 2).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('tint', new THREE.BufferAttribute(this.tint, 3).setUsage(THREE.DynamicDrawUsage))
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { scale: { value: 900 }, light: { value: new THREE.Color(1, 1, 1) } },
      vertexShader: `attribute vec2 look; attribute vec3 tint; uniform float scale; uniform vec3 light; varying float a; varying vec3 c;
        void main(){ a=look.x; c=tint*light; vec4 p=modelViewMatrix*vec4(position,1.); gl_Position=projectionMatrix*p; gl_PointSize=look.y*scale/-p.z; }`,
      fragmentShader: `varying float a; varying vec3 c;
        void main(){ float d=length(gl_PointCoord-.5)*2.; float k=pow(max(0.,1.-d),1.6)*a; if(k<.01) discard; gl_FragColor=vec4(c,k);
        #include <colorspace_fragment>
        }`,
    }))
    this.points.frustumCulled = false
  }

  /** Bir metrlik nuqta bir metr masofada necha piksel. */
  scale = 900
  setScale(viewportHeight: number, fovDeg: number): void {
    this.scale = viewportHeight / (2 * Math.tan((fovDeg * Math.PI) / 360))
    ;(this.points.material as THREE.ShaderMaterial).uniforms.scale.value = this.scale
  }

  setLight(light: THREE.Color): void {
    ;(this.points.material as THREE.ShaderMaterial).uniforms.light.value.copy(light)
  }

  emit(x: number, y: number, vx: number, vy: number, color: THREE.Color, body = 1, z = 0): void {
    const i = this.next
    this.next = (i + 1) % MAX
    this.pos.set([x, y, z + (Math.random() < 0.5 ? -1 : 1) * 0.7 + (Math.random() - 0.5) * 0.3], i * 3)
    this.vel.set([vx + (Math.random() - 0.5) * 1.6, vy + Math.random() * 1.4, (Math.random() - 0.5) * 1.2], i * 3)
    this.tint.set([color.r, color.g, color.b], i * 3)
    this.age[i] = 0
    this.body[i] = body
  }

  update(dt: number): void {
    for (let i = 0; i < MAX; i++) {
      const t = (this.age[i] += dt)
      if (t > 0.9) { this.look[i * 2] = 0; continue }
      for (let k = 0; k < 3; k++) {
        this.vel[i * 3 + k] *= 1 - 2.4 * dt
        this.pos[i * 3 + k] += this.vel[i * 3 + k] * dt
      }
      this.look[i * 2] = 0.34 * this.body[i] * (1 - t / 0.9)
      this.look[i * 2 + 1] = (0.35 + t * 1.7) * (0.6 + 0.4 * this.body[i])
    }
    const a = this.points.geometry.attributes
    a.position.needsUpdate = a.look.needsUpdate = a.tint.needsUpdate = true
  }
}
