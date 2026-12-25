import * as THREE from 'three'
import { hash } from './noise.ts'
import type { Weather } from './theme.ts'

/** Zarra xossalari: tezlik (m/s), uzunlik (s) yoki o'lcham (m), rang, tebranish. */
const KINDS: Record<Weather, { v: [number, number, number]; size: number; color: number; alpha: number; line: boolean; sway: number; add?: boolean }> = {
  snow: { v: [-4.2, -2.6, 0.4], size: 0.075, color: 0xdfeaff, alpha: 0.85, line: false, sway: 0.55 },
  rain: { v: [-3.4, -17, 0.6], size: 0.036, color: 0x9fb6c8, alpha: 0.34, line: true, sway: 0 },
  sand: { v: [-19, -0.7, 1.2], size: 0.05, color: 0xf2cf9a, alpha: 0.4, line: true, sway: 0.25 },
  fireflies: { v: [0.12, 0.05, 0], size: 0.17, color: 0xb6ff6a, alpha: 0.95, line: false, sway: 1.3, add: true },
  pollen: { v: [0.5, 0.07, 0.1], size: 0.045, color: 0xfff6d8, alpha: 0.6, line: false, sway: 0.7 },
}
const BOX = [46, 22, 24]

/**
 * Yog'in va chang: joylar videokartada hisoblanadi, protsessorga ish tushmaydi.
 * Zarralar kamera atrofidagi qutida aylanadi va dunyoga nisbatan qoladi, shuning uchun tezlik sezilib turadi.
 */
export class WeatherField {
  readonly object: THREE.Object3D
  private readonly uniforms

  constructor(kind: Weather, count: number) {
    const k = KINDS[kind]
    const ends = k.line ? 2 : 1
    const seed = new Float32Array(count * ends * 4)
    for (let i = 0; i < count; i++) for (let e = 0; e < ends; e++) seed.set([hash(i, 1), hash(i, 2), hash(i, 3), e], (i * ends + e) * 4)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * ends * 3), 3))
    g.setAttribute('seed', new THREE.BufferAttribute(seed, 4))
    this.uniforms = {
      centre: { value: new THREE.Vector3() }, time: { value: 0 }, scale: { value: 900 }, color: { value: new THREE.Color(k.color) }, alpha: { value: k.alpha },
      v: { value: new THREE.Vector3(...k.v) }, size: { value: k.size }, sway: { value: k.sway }, blink: { value: +(kind === 'fireflies') },
    }
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, transparent: true, depthWrite: false, blending: k.add ? THREE.AdditiveBlending : THREE.NormalBlending,
      vertexShader: `attribute vec4 seed; uniform vec3 centre, v; uniform float time, scale, size, sway, blink; varying float a;
        const vec3 box = vec3(${BOX.map((b) => b.toFixed(1)).join(', ')});
        void main(){
          float t = time * (.75 + .5 * seed.y);
          vec3 p = seed.xyz * box + v * t;
          p += sway * vec3(sin(t * 1.3 + seed.x * 40.), .4 * sin(t * 1.7 + seed.z * 50.), cos(t * 1.1 + seed.y * 30.));
          p = mod(p - centre + box * .5, box) - box * .5;
          // Quti chetida so'nadi: zarra birdan paydo bo'lmaydi.
          vec3 edge = smoothstep(vec3(.5), vec3(.4), abs(p) / box);
          a = edge.x * edge.y * edge.z * (blink > 0. ? smoothstep(.1, .9, sin(time * 1.6 + seed.x * 60.)) : 1.);
          p += centre;
          ${k.line ? 'p -= v * size * seed.w; a *= 1. - seed.w * .85;' : ''}
          vec4 m = viewMatrix * vec4(p, 1.);
          // Kameraga tegib turgan zarra yirik oq dog' bo'lib chiqmasin.
          a *= smoothstep(2., 5., -m.z);
          gl_Position = projectionMatrix * m;
          gl_PointSize = max(1.5, size * scale / -m.z);
        }`,
      fragmentShader: `uniform vec3 color; uniform float alpha; varying float a;
        void main(){ float k = a * alpha; ${k.line ? '' : 'k *= smoothstep(1., .25, length(gl_PointCoord - .5) * 2.);'} if (k < .01) discard; gl_FragColor = vec4(color, k);
        #include <colorspace_fragment>
        }`,
    })
    this.object = k.line ? new THREE.LineSegments(g, material) : new THREE.Points(g, material)
    this.object.frustumCulled = false
    this.object.renderOrder = 4
  }

  update(x: number, y: number, time: number, scale: number): void {
    this.uniforms.centre.value.set(x, y + 5, 0)
    this.uniforms.time.value = time
    this.uniforms.scale.value = scale
  }

  dispose(): void {
    const o = this.object as THREE.Points<THREE.BufferGeometry, THREE.Material>
    o.geometry.dispose()
    o.material.dispose()
  }
}
