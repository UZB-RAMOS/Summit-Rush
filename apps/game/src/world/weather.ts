import * as THREE from 'three'
import { hash } from './noise.ts'

export type Falling = 'snow' | 'rain' | 'hail' | 'sand' | 'leaves' | 'petals' | 'fireflies' | 'pollen'
/** Zarra xossalari: tezlik (m/s), shamol qo'shadigan tezlik, uzunlik (s) yoki o'lcham (m), rang, tebranish, eng ko'p soni. */
const KINDS: Record<Falling, { v: [number, number, number]; gale: [number, number, number]; size: number; color: number; alpha: number; line: boolean; sway: number; count: number; add?: boolean; leaf?: boolean }> = {
  snow: { v: [-1.6, -2.3, 0.3], gale: [-15, -1.2, 1.4], size: 0.075, color: 0xf2f6ff, alpha: 0.9, line: false, sway: 0.55, count: 1700 },
  rain: { v: [-2, -17, 0.4], gale: [-7, -2, 1], size: 0.03, color: 0xcfe0ee, alpha: 0.34, line: true, sway: 0, count: 1400 },
  hail: { v: [-1.6, -19, 0.3], gale: [-6, -1, 0.8], size: 0.07, color: 0xf7faff, alpha: 1, line: false, sway: 0, count: 800 },
  sand: { v: [-4, -0.4, 0.4], gale: [-19, -0.5, 1.2], size: 0.05, color: 0xf2cf9a, alpha: 0.6, line: true, sway: 0.25, count: 900 },
  leaves: { v: [-2, -0.9, 0.2], gale: [-10, -0.2, 0.8], size: 0.2, color: 0xc9913a, alpha: 1, line: false, sway: 1.1, count: 170, leaf: true },
  petals: { v: [-0.7, -0.6, 0.25], gale: [-8, -0.3, 0.8], size: 0.1, color: 0xffdfe3, alpha: 0.95, line: false, sway: 1.0, count: 150, leaf: true },
  fireflies: { v: [0.12, 0.05, 0], gale: [0, 0, 0], size: 0.17, color: 0xb6ff6a, alpha: 0.95, line: false, sway: 1.3, count: 46, add: true },
  pollen: { v: [0.5, 0.07, 0.1], gale: [-3, 0, 0], size: 0.045, color: 0xfff6d8, alpha: 0.6, line: false, sway: 0.7, count: 50 },
}
const BOX = [46, 22, 24]
const PALE = new THREE.Color(0.8, 0.86, 0.95)

/**
 * Yog'in, chang va barglar: joylar videokartada hisoblanadi, protsessorga ish tushmaydi.
 * Zarralar kamera atrofidagi qutida aylanadi va dunyoga nisbatan qoladi, shuning uchun tezlik sezilib turadi.
 */
export class WeatherField {
  readonly object: THREE.LineSegments<THREE.BufferGeometry, THREE.ShaderMaterial> | THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly uniforms
  private readonly ends: number
  private readonly count: number

  /** density — grafika darajasi bo'yicha zarralar ulushi; tint — xaritaning o'z changi yoki bargi. */
  constructor(readonly kind: Falling, density: number, tint?: number) {
    const k = KINDS[kind]
    const count = (this.count = Math.round(k.count * density))
    const ends = (this.ends = k.line ? 2 : 1)
    const seed = new Float32Array(count * ends * 4)
    for (let i = 0; i < count; i++) for (let e = 0; e < ends; e++) seed.set([hash(i, 1), hash(i, 2), hash(i, 3), e], (i * ends + e) * 4)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * ends * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.uniforms = {
      centre: { value: new THREE.Vector3() }, time: { value: 0 }, scale: { value: 900 }, color: { value: new THREE.Color(tint ?? k.color) }, alpha: { value: k.alpha },
      v: { value: new THREE.Vector3(...k.v) }, drift: { value: new THREE.Vector3() }, size: { value: k.size }, sway: { value: k.sway }, blink: { value: +(kind === 'fireflies') }, wall: { value: 1e3 }, rush: { value: new THREE.Vector3() }, light: { value: new THREE.Color(1, 1, 1) },
    }
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: k.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 seed; uniform vec3 centre, v, drift, rush; uniform float time, scale, size, sway, blink, wall; varying float a, turn, own;
        const vec3 box = vec3(${BOX.map((b) => b.toFixed(1)).join(', ')});
        void main(){
          // Tezlik joyga bog'liq emas: aks holda zarralar bir lahza bitta chiziqqa yig'ilib qolardi.
          float quick = .75 + .5 * fract(seed.x * 7.31 + seed.y * 3.7 + seed.z * 5.3), t = time * quick;
          vec3 p = seed.xyz * box + drift * quick;
          p += sway * vec3(sin(t * 1.3 + seed.x * 40.), .4 * sin(t * 1.7 + seed.z * 50.), cos(t * 1.1 + seed.y * 30.));
          p = mod(p - centre + box * .5, box) - box * .5;
          // Quti chetida so'nadi: zarra birdan paydo bo'lmaydi.
          vec3 edge = smoothstep(vec3(.5), vec3(.4), abs(p) / box);
          a = edge.x * edge.y * edge.z * (blink > 0. ? smoothstep(.1, .9, sin(time * 1.6 + seed.x * 60.)) : 1.);
          turn = t * (2. + 3. * seed.z) + seed.x * 6.28; own = seed.z;
          p += centre;
          ${k.line ? 'p -= (v - rush) * size * seed.w; a *= 1. - seed.w * .85;' : ''}
          vec4 m = viewMatrix * vec4(p, 1.);
          // Kameraga tegib turgan zarra yirik oq dog' bo'lib chiqmasin.
          a *= smoothstep(2.5, 8., -m.z) * step(p.z, wall);
          gl_Position = projectionMatrix * m;
          gl_PointSize = max(1.5, size * (.6 + .7 * seed.z) * scale / -m.z);
        }`,
      fragmentShader: `uniform vec3 color, light; uniform float alpha; varying float a, turn, own;
        void main(){ float k = a * alpha; vec3 c = color;
          ${k.leaf ? `
          // Barg: aylanadi va ag'dariladi, uchi o'tkir.
          vec2 q = (gl_PointCoord - .5) * 2.; float s = sin(turn), o = cos(turn); q = vec2(q.x * o - q.y * s, q.x * s + q.y * o);
          float flip = .3 + .7 * abs(cos(turn * .7 + own * 9.));
          if (abs(q.y) > .52 * flip * (1. - q.x * q.x)) discard;
          c = ${kind === 'petals' ? 'mix(c, c * vec3(1., .74, .8), step(.55, own))' : 'mix(c, c.gbr * vec3(1.1, 1.3, .5), step(.6, own) * .55)'} * (.62 + .5 * flip);` : k.line ? '' : 'k *= exp(-dot(gl_PointCoord - .5, gl_PointCoord - .5) * 14.) * smoothstep(1., .8, length(gl_PointCoord - .5) * 2.);'}
          if (k < .01) discard; gl_FragColor = vec4(c * light, k);
        #include <colorspace_fragment>
        }`,
    })
    this.object = k.line ? new THREE.LineSegments(g, material) : new THREE.Points(g, material)
    this.object.frustumCulled = false
    this.object.renderOrder = 4
    this.object.visible = false
  }

  /** Shu z dan bu yog'iga (bino ichiga) yog'maydi. */
  shelter(z: number): void { this.uniforms.wall.value = z }

  /**
   * power — quyuqligi (0 — umuman yo'q), wind — shamol, light — atrofning yorug'ligi: tunda yomg'ir ham qorong'i.
   * rush — kamera tezligi, m/s: tez yurganda yomg'ir tik emas, oynaga qarab uchadi.
   */
  update(x: number, y: number, time: number, dt: number, scale: number, power: number, wind: number, light: THREE.Color, rush: THREE.Vector3): void {
    const { uniforms: u, object } = this
    const k = KINDS[this.kind]
    const [vx, vy, vz] = [0, 1, 2].map((i) => k.v[i] + k.gale[i] * wind)
    u.v.value.set(vx, vy, vz)
    u.rush.value.copy(rush)
    // Shamol o'zgarganda zarralar sakramaydi: yo'l qadam-baqadam yig'iladi.
    u.drift.value.addScaledVector(u.v.value, dt)
    object.visible = power > 0.01
    if (!object.visible) return
    object.geometry.setDrawRange(0, Math.ceil(this.count * Math.min(1, 0.25 + 0.75 * power)) * this.ends)
    u.alpha.value = k.alpha * Math.min(1, power * 2.2)
    u.centre.value.set(x, y + 5, 0)
    u.time.value = time
    u.scale.value = scale
    // Yog'in atrofdan sal yorug'roq: tunda ham ko'rinadi.
    if (!k.add) u.light.value.copy(light).lerp(PALE, 0.35)
  }

  dispose(): void {
    this.object.geometry.dispose()
    this.object.material.dispose()
  }
}

/** Sachratqi: yo'l balandligi shuncha nuqtada beriladi, orasini videokarta o'zi topadi. */
const FLOOR = 33
const WIDE = 48
const STEP = WIDE / (FLOOR - 1)

/** Yo'lga urilgan tomchi halqalari va sakragan do'l donalari. */
export class Splashes {
  readonly object: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
  private readonly uniforms = {
    time: { value: 0 }, scale: { value: 900 }, x0: { value: 0 }, centre: { value: 0 }, floorY: { value: new Float32Array(FLOOR) },
    hop: { value: 0 }, alpha: { value: 0 }, light: { value: new THREE.Color(1, 1, 1) },
  }
  private readonly count: number

  constructor(density: number) {
    this.count = Math.round(560 * density)
    const seed = new Float32Array(this.count * 3)
    for (let i = 0; i < this.count; i++) seed.set([hash(i, 11), hash(i, 12), hash(i, 13)], i * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.count * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 3))
    this.object = new THREE.Points(g, new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false,
      vertexShader: `attribute vec3 seed; uniform float time, scale, x0, centre, hop, floorY[${FLOOR}]; varying float a, f;
        float h1(float n){ return fract(sin(n) * 43758.5453); }
        void main(){
          float life = mix(.26, .5, hop), at = time / life + seed.x * 9., n = floor(at); f = at - n;
          float id = seed.x * 917. + n * 1.37;
          // Dunyodagi joyi bir sikl davomida o'zgarmaydi: mashina yurganda sachratqi ortda qoladi.
          float x = mod(h1(id) * ${WIDE.toFixed(1)} - centre, ${WIDE.toFixed(1)}) + centre - ${(WIDE / 2).toFixed(1)};
          float z = mix(-8.6, 7.4, h1(id + 3.1));
          float cell = clamp((x - x0) / ${STEP.toFixed(4)}, 0., ${(FLOOR - 1.001).toFixed(3)});
          int i = int(cell);
          float y = mix(floorY[i], floorY[i + 1], cell - float(i));
          x += hop * f * (h1(id + 5.) - .7) * .5;
          y += hop * 4. * (.1 + .3 * seed.y) * f * (1. - f) + .03;
          vec4 m = viewMatrix * vec4(x, y, z, 1.);
          a = smoothstep(.5, .4, abs(x - centre) / ${WIDE.toFixed(1)}) * mix(1. - f, 1. - f * f, hop);
          gl_Position = projectionMatrix * m;
          gl_PointSize = max(1.5, mix(.04 + .2 * f, .055, hop) * scale / -m.z);
        }`,
      fragmentShader: `uniform float hop, alpha; uniform vec3 light; varying float a, f;
        void main(){
          vec2 q = (gl_PointCoord - .5) * 2.;
          float ring = length(q * vec2(1., 2.8));
          float k = mix(smoothstep(.3, .0, abs(ring - .66)) * .46, smoothstep(1., .5, length(q)), hop) * a * alpha;
          if (k < .02) discard; gl_FragColor = vec4(vec3(.86, .92, 1.) * light, k);
        #include <colorspace_fragment>
        }`,
    }))
    this.object.frustumCulled = false
    this.object.renderOrder = 4
    this.object.visible = false
  }

  /** hail — do'l ulushi: halqa o'rniga sakragan dona chiziladi. */
  update(x: number, floor: (x: number) => number, time: number, scale: number, power: number, hail: number, light: THREE.Color): void {
    this.object.visible = power > 0.02
    if (!this.object.visible) return
    const u = this.uniforms
    const from = Math.floor((x - WIDE / 2) / STEP) * STEP
    if (from !== u.x0.value || time === 0) for (let i = 0; i < FLOOR; i++) u.floorY.value[i] = floor(from + i * STEP)
    u.x0.value = from
    u.centre.value = x
    u.time.value = time
    u.scale.value = scale
    u.hop.value = Math.round(hail)
    u.alpha.value = Math.min(1, power) * 0.8
    u.light.value.copy(light)
    this.object.geometry.setDrawRange(0, Math.ceil(this.count * Math.min(1, power)))
  }

  dispose(): void {
    this.object.geometry.dispose()
    this.object.material.dispose()
  }
}
