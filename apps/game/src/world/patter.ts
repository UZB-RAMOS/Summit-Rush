import * as THREE from 'three'
import { hash } from './noise.ts'

/** Mashinaga tepadan qaraladigan balandlik xaritasi: eni × bo'yi. */
const [COLS, ROWS] = [128, 64]
/** Qaysi balandlikdan qancha pastga qaraladi, metr (kuzov o'qida). */
const [TOP, DEEP] = [3.4, 4]

/**
 * Tom va kapotga urilgan tomchilar, sakragan do'l. Kuzovning shakli bir marta tepadan suratga olinadi,
 * keyin har tomchi qayerga tushishini videokarta o'zi topadi: 30 ta mashinaning birortasiga alohida sozlash kerak emas.
 */
export class Patter {
  readonly object: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly count: number
  private readonly target: THREE.WebGLRenderTarget
  private readonly uniforms
  private scanned: THREE.BufferGeometry | null = null

  constructor(density: number) {
    this.count = Math.round(300 * density)
    const seed = new Float32Array(this.count * 3)
    for (let i = 0; i < this.count; i++) seed.set([hash(i, 21), hash(i, 22), hash(i, 23)], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.count * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3))
    const depth = new THREE.DepthTexture(COLS, ROWS, THREE.FloatType)
    this.target = new THREE.WebGLRenderTarget(COLS, ROWS, { depthTexture: depth, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })
    this.uniforms = {
      tops: { value: depth }, body: { value: new THREE.Matrix4() }, box: { value: new THREE.Vector3() },
      time: { value: 0 }, scale: { value: 900 }, hop: { value: 0 }, alpha: { value: 0 }, trail: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) },
    }
    this.object = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 seed; uniform sampler2D tops; uniform mat4 body; uniform vec3 box; uniform float time, scale, hop, trail; varying float a, f, spin;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          float life = mix(.17, .36, hop) * (.8 + .5 * seed.y), at = time / life + seed.x * 9., n = floor(at); f = at - n;
          float id = seed.x * 731. + n * 1.71;
          vec2 uv = vec2(h1(id), h1(id + 3.1));
          float far = texture2D(tops, uv).r;
          gl_PointSize = 0.; gl_Position = vec4(2., 2., 2., 1.); a = 0.; spin = id;
          if (far < .995) {
            vec3 p = vec3(mix(box.x, box.y, uv.x), ${TOP.toFixed(1)} - far * ${DEEP.toFixed(1)}, mix(box.z, -box.z, uv.y));
            p.y += .012 + mix(.05, .75 * (.3 + .7 * seed.z), hop) * 4. * f * (1. - f);
            // Shamol va tezlik sachratqini orqaga uchiradi.
            p.x -= trail * f * life;
            p.z += hop * f * (h1(id + 5.) - .5) * .7;
            vec4 m = viewMatrix * body * vec4(p, 1.);
            a = mix(pow(1. - f, 1.6), 1. - f * f * f, hop);
            gl_Position = projectionMatrix * m;
            gl_PointSize = max(1.4, mix(.045 + .15 * f, .05, hop) * scale / -m.z);
          }
        }`,
      fragmentShader: `uniform float hop, alpha; uniform vec3 light; varying float a, f, spin;
        void main(){
          vec2 q = (gl_PointCoord - .5) * 2.;
          float l = length(q), w = atan(q.y, q.x);
          // Sachragan tomchi: mayda tojcha, o'rtasida yorug' nuqta.
          float crown = smoothstep(.34, .0, abs(l - .62)) * smoothstep(-.1, .8, sin(w * 5. + spin)) * step(-.35, -q.y);
          float k = mix(max(crown, smoothstep(.4, .0, l) * (1. - f) * 1.4), smoothstep(1., .5, l), hop) * a * alpha;
          if (k < .02) discard; gl_FragColor = vec4(vec3(.9, .95, 1.) * light, min(k, 1.));
        #include <colorspace_fragment>
        }`,
    }))
    this.object.frustumCulled = false
    this.object.renderOrder = 5
    this.object.visible = false
  }

  /** Kuzovni tepadan suratga oladi: mashina almashgandagina. */
  private scan(renderer: THREE.WebGLRenderer, shape: THREE.BufferGeometry): void {
    this.scanned = shape
    shape.computeBoundingBox()
    const { min, max } = shape.boundingBox!
    const half = Math.max(-min.z, max.z)
    this.uniforms.box.value.set(min.x, max.x, half)
    const mid = (min.x + max.x) / 2
    const eye = new THREE.OrthographicCamera(min.x - mid, max.x - mid, half, -half, 0, DEEP)
    eye.position.set(mid, TOP, 0)
    eye.up.set(0, 0, -1)
    eye.lookAt(mid, 0, 0)
    const scene = new THREE.Scene()
    const plain = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })
    scene.add(new THREE.Mesh(shape, plain))
    const before = renderer.getRenderTarget()
    renderer.setRenderTarget(this.target)
    renderer.clear()
    renderer.render(scene, eye)
    renderer.setRenderTarget(before)
    plain.dispose()
  }

  /** hail — do'l ulushi; speed — m/s; body — kuzovning dunyodagi o'rni. */
  update(renderer: THREE.WebGLRenderer, shape: THREE.BufferGeometry | null, body: THREE.Matrix4, time: number, scale: number, power: number, hail: number, speed: number, light: THREE.Color): void {
    this.object.visible = !!shape && power > 0.04
    if (!shape || !this.object.visible) return
    if (this.scanned !== shape) this.scan(renderer, shape)
    const u = this.uniforms
    u.body.value.copy(body)
    u.time.value = time
    u.scale.value = scale
    u.hop.value = Math.round(hail)
    u.trail.value = Math.min(9, Math.max(0, speed) * 0.35)
    u.alpha.value = Math.min(1, 0.35 + power) * (hail > 0.5 ? 1 : 0.85)
    u.light.value.copy(light)
    this.object.geometry.setDrawRange(0, Math.ceil(this.count * Math.min(1, power) * (hail > 0.5 ? 0.4 : 1)))
  }

  dispose(): void {
    this.object.geometry.dispose()
    this.object.material.dispose()
    this.target.depthTexture?.dispose()
    this.target.dispose()
  }
}
