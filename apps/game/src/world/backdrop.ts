import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { hash, noiseTexture, wave } from './noise.ts'
import { PICTURES, PICTURE_SIZE, pictureUrl } from './pictures.ts'
import type { Profile, Theme } from './theme.ts'

const TEXELS = 2048
/** Qatlam shakli shuncha metrdan keyin takrorlanadi. */
const PERIOD = 720

/** Ufq chizig'i balandligi, 0…1; t — davr ulushi. */
function outline(kind: Profile, seed: number): (t: number) => number {
  if (kind === 'ridge')
    return (t) => {
      let sum = 0
      let k = 0.58
      for (const cells of [7, 15, 31, 67, 139]) {
        sum += (1 - Math.abs(2 * wave(t, cells, seed + cells) - 1)) * k
        k *= 0.46
      }
      return Math.min(1, sum ** 1.35 * 0.98)
    }
  if (kind === 'hills') return (t) => 0.25 + 0.55 * wave(t, 9, seed) + 0.2 * wave(t, 23, seed + 1)
  if (kind === 'dunes') return (t) => {
    // Shamol tomoni yotiq, pana tomoni tik.
    const p = t * 13 + 0.5 * wave(t, 5, seed)
    const f = p - Math.floor(p)
    return (0.35 + 0.65 * hash(Math.floor(p) % 13, seed)) * (f < 0.72 ? Math.sin((f / 0.72) * Math.PI * 0.5) : Math.cos(((f - 0.72) / 0.28) * Math.PI * 0.5))
  }
  if (kind === 'mesa') return (t) => {
    const v = wave(t, 16, seed) + 0.1 * wave(t, 90, seed + 3)
    const step = (from: number, w: number) => soft(Math.min(1, Math.max(0, (v - from) / w)))
    return 0.05 + 0.1 * wave(t, 21, seed + 5) + 0.42 * step(0.42, 0.05) + 0.4 * step(0.66, 0.05) + 0.03 * wave(t, 160, seed + 7)
  }
  const list: [at: number, half: number, high: number][] = []
  const each = (count: number, f: (i: number, r: (k: number) => number) => [number, number]) => {
    for (let i = 0; i < count; i++) {
      const r = (k: number) => hash(i, seed * 31 + k)
      const [half, high] = f(i, r)
      list.push([(i + r(1)) / count, half / PERIOD, high])
    }
  }
  if (kind === 'city') {
    each(64, (_, r) => [4 + r(2) * 9, 0.12 + r(3) * 0.3]) // binolar va rezervuarlar
    each(26, (_, r) => [1.1 + r(2) * 1.3, 0.35 + r(3) * 0.6]) // minoralar
    each(20, (_, r) => [0.45, 0.6 + r(3) * 0.4]) // quvurlar
  } else if (kind === 'trunks') each(74, (_, r) => [0.45 + r(2) * 0.95, 0.75 + r(3) * 0.25])
  else each(kind === 'pines' ? 190 : 120, (_, r) => (kind === 'pines' ? [2 + r(2) * 2.2, 0.45 + r(3) * 0.55] : [4 + r(2) * 5, 0.45 + r(3) * 0.55]))
  const floor = kind === 'city' ? 0.06 : kind === 'trunks' ? 0 : 0.3
  return (t) => {
    let h = floor + (kind === 'trunks' ? 0 : 0.08 * wave(t, 40, seed))
    for (const [at, half, high] of list) {
      const d = Math.abs(((t - at + 1.5) % 1) - 0.5) / half
      if (d >= 1) continue
      const k = kind === 'pines' ? 1 - d ** 0.8 * 0.92 : kind === 'grove' ? 0.55 + 0.45 * Math.sqrt(1 - d * d) : 1
      h = Math.max(h, high * k)
    }
    return h
  }
}
const soft = (t: number) => t * t * (3 - 2 * t)

function half(image: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [PICTURE_SIZE[0] / 2, PICTURE_SIZE[1] / 2]
  const g = c.getContext('2d')!
  g.imageSmoothingQuality = 'high'
  g.drawImage(image, 0, 0, c.width, c.height)
  return c
}

const linear = (hex: number) => new THREE.Color(hex)
const LAYERS = 3

/**
 * Osmon va ufq: bitta to'liq ekran shaderi. Osmon hisoblanadi, o'rmon va tog'lar ikki qatlamli rasm;
 * har qatlam o'z masofasida hisoblangani uchun kamera yurganda parallaks to'g'ri chiqadi.
 * Rasm yuklanguncha uning o'rnida sodda balandlik chiziqlari turadi, keyin rasm asta ochiladi.
 * Yerdan keyin chiziladi: yer yopgan piksellar hisoblanmaydi.
 */
export class Backdrop {
  readonly mesh: THREE.Mesh
  private readonly uniforms
  private readonly profile: THREE.DataTexture
  private readonly pictures: THREE.Texture[] = []
  private gone = false
  private ready = false

  constructor(theme: Theme, seed: number, map: MapId, sharp = true) {
    const { sky, layers } = theme
    const views = [PICTURES[map].far, PICTURES[map].near]
    const [wash, part, light] = theme.wash ?? [0, 0, 1]
    const data = new Uint16Array(TEXELS * LAYERS * 4)
    layers.forEach((l, i) => {
      const f = outline(l.kind, seed + i * 7 + 3)
      for (let x = 0; x < TEXELS; x++) data[(i * TEXELS + x) * 4] = THREE.DataUtils.toHalfFloat(f(x / TEXELS))
    })
    this.profile = new THREE.DataTexture(data, TEXELS, LAYERS, THREE.RGBAFormat, THREE.HalfFloatType)
    this.profile.wrapS = THREE.RepeatWrapping
    this.profile.magFilter = this.profile.minFilter = THREE.LinearFilter
    this.profile.needsUpdate = true
    const pad = <T>(f: (l: Theme['layers'][number]) => T, empty: T) => Array.from({ length: LAYERS }, (_, i) => (layers[i] ? f(layers[i]) : empty))
    this.uniforms = {
      inverse: { value: new THREE.Matrix4() }, eye: { value: new THREE.Vector3() }, level: { value: 0 }, time: { value: 0 },
      top: { value: linear(sky.top) }, horizon: { value: linear(sky.horizon) }, sun: { value: new THREE.Color(...sky.sun) }, sunDir: { value: new THREE.Vector3(...sky.sunDir).normalize() },
      extra: { value: new THREE.Vector4(sky.disc, sky.clouds, sky.stars, sky.aurora) }, flares: { value: sky.flares }, day: { value: +theme.day },
      shape: { value: this.profile }, noise: { value: noiseTexture() },
      size: { value: pad((l) => new THREE.Vector4(l.distance, l.height, l.base, l.haze), new THREE.Vector4(100, 0, -999, 1)) },
      tone: { value: pad((l) => linear(l.color), linear(0)) },
      cap: { value: pad((l) => linear(l.cap?.[0] ?? l.color), linear(0)) },
      capFrom: { value: pad((l) => l.cap?.[1] ?? 9, 9) },
      lit: { value: pad((l) => (l.kind === 'city' ? 1 : 0), 0) },
      farMap: { value: null as THREE.Texture | null }, nearMap: { value: null as THREE.Texture | null }, open: { value: 0 },
      frame: { value: views.map((v) => new THREE.Vector4(v.distance, v.period, v.base - (v.sink ?? 0), v.height)) }, haze: { value: views.map((v) => v.haze) },
      wash: { value: new THREE.Vector4(...linear(wash).toArray(), part) }, light: { value: light },
    }
    void this.load(map, sharp)
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthWrite: false,
      vertexShader: `uniform mat4 inverse; varying vec3 ray;
        void main(){ vec4 p = inverse * vec4(position.xy, 1., 1.); ray = p.xyz / p.w; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `
        uniform vec3 eye, top, horizon, sun, sunDir, tone[${LAYERS}], cap[${LAYERS}]; uniform vec4 extra, size[${LAYERS}]; uniform float level, time, flares, day, capFrom[${LAYERS}], lit[${LAYERS}];
        uniform sampler2D shape, noise, farMap, nearMap; uniform vec4 frame[2], wash; uniform float haze[2], open, light; varying vec3 ray;
        float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        // Zavod mash'alalari: minora, alanga va uning osmondagi shu'lasi.
        vec3 torch(vec3 col, float X, float Y, float foot, float tall, vec3 iron){
          float span = 88., k = floor(X / span);
          vec2 at = vec2((k + .3 + .4 * h21(vec2(k, 3.))) * span, foot + tall * (.78 + .16 * h21(vec2(k, 5.))));
          vec2 p = vec2(X, Y) - at;
          float sway = texture2D(noise, vec2(time * .22 + k * .37, p.y * .02 - time * .4)).g - .5;
          p.x -= sway * max(p.y, 0.) * .9;
          float flame = smoothstep(1., .25, length(p / vec2(1.2 + max(p.y, 0.) * .14, 4.2) - vec2(0., .75)));
          col += vec3(1., .42, .1) * (exp(-length(p) * .08) * .34 + exp(-length(p) * .3) * .5) * (.85 + sway * .6);
          col = mix(col, iron, step(abs(X - at.x), .45) * step(Y, at.y));
          return mix(col, vec3(2.6, 1.5, .5), flame);
        }
        // Rasm qatlami: rang alfaga ko'paytirib saqlangan, aks holda barglar chetida qora hoshiya chiqadi.
        vec3 picture(vec3 col, sampler2D map, vec4 f, float veil, float mist, vec2 q){
          float away = f.x + eye.z;
          float X = eye.x + q.x * away, Y = eye.y + q.y * away - level;
          float v = (Y - f.z) / f.w;
          // Rasm tagidan pastda (jarga qaralganda) chetki qator tik chiziq bo'lib cho'zilmasin: o'sha yerning o'rtacha rangi turadi.
          float under = clamp((.03 - v) * 30., 0., 1.);
          vec4 t = texture2D(map, vec2(X / f.y, max(v, .004)), under * 7.);
          float a = max(t.a, step(.5, under)) * step(v, .998);
          vec3 c = t.rgb / pow(max(t.a, .06), 2.2);
          c = mix(c, wash.rgb * (.35 + 1.3 * dot(c, vec3(.3, .5, .2))), wash.w) * light;
          veil = clamp(veil + exp(-max(Y - f.z - f.w * .1, 0.) * .13) * mist * (1. - veil), 0., 1.);
          return mix(col, mix(c, horizon, veil), a);
        }
        void main(){
          vec3 way = ray - eye;
          vec3 d = normalize(way);
          vec2 q = way.xy / max(1e-3, -way.z);
          float e = max(d.y, 0.);
          vec3 col = mix(horizon, top, 1. - exp(-e * 5.5));
          float near = max(dot(d, sunDir), 0.);
          col += sun * (pow(near, 9.) * .16 + pow(near, 90.) * .3) * (.35 + .65 * day);
          vec2 roof = d.xz / (e + .16);
          if (extra.y > 0.) {
            vec2 uv = roof * .11 + vec2(eye.x * .0004 + time * .0012, 0.);
            float c = texture2D(noise, uv).r * .65 + texture2D(noise, uv * 2.7 + .3).g * .35;
            float thick = smoothstep(.5, .74, c) * extra.y * smoothstep(.0, .12, e);
            vec3 bright = mix(horizon * 1.1 + sun * .22, sun * 1.05, day);
            col = mix(col, mix(bright, mix(horizon, top, .35), smoothstep(.6, .85, c)), thick * mix(.45, .85, day));
          }
          if (extra.z > 0.) {
            vec2 g = vec2(atan(d.x, -d.z), d.y) * 150.;
            float r = h21(floor(g));
            col += vec3(.8, .9, 1.) * step(.988, r) * smoothstep(.45, .1, length(fract(g) - .5)) * (r - .985) * 60. * extra.z * smoothstep(.05, .3, e);
          }
          if (extra.w > 0.) {
            // Shimol yog'dusi: tik pardalar, pasti yorqin.
            float bend = texture2D(noise, vec2(q.x * .16 + time * .002, .2)).r;
            float y = q.y - .035 - bend * .09;
            float fold = texture2D(noise, vec2(q.x * .9 + bend * 1.4, time * .004)).g;
            float sheet = smoothstep(0., .035, y) * exp(-max(y, 0.) * 11.) * smoothstep(.3, .75, fold + bend * .25);
            col += mix(vec3(.08, .75, .42), vec3(.32, .2, .75), clamp(y * 7., 0., 1.)) * sheet * .5 * extra.w;
          }
          if (extra.x > 0.) {
            float off = acos(min(dot(d, sunDir), 1.));
            float aa = fwidth(off);
            // Oyda dog'lar bor, quyosh tekis yorug'.
            float spots = mix(.7 + .5 * texture2D(noise, d.xy * 5.).r, 1., day);
            col += sun * mix(.7, 2.6, day) * spots * (1. - smoothstep(extra.x - aa, extra.x + aa, off));
          }
          vec3 air = col;
          if (open < 1.) for (int i = 0; i < ${LAYERS}; i++) {
            float far = size[i].x + eye.z;
            float X = eye.x + q.x * far, Y = eye.y + q.y * far - level;
            float row = (float(i) + .5) / ${LAYERS}.;
            float u = X / ${PERIOD}.;
            float raw = texture2D(shape, vec2(u, row)).r;
            float line = size[i].z + raw * size[i].y;
            float gap = line - Y;
            float inside = clamp(gap / max(fwidth(Y) * 1.5, 1e-3) + .5, 0., 1.);
            if (flares > 0. && i == 0) col = torch(col, X, Y, size[i].z, size[i].y, tone[0] * .6);
            if (inside <= 0.) continue;
            float grain = texture2D(noise, vec2(X, Y * 1.6) * .012).r;
            // Yonbag'ir burmalari: ikki qiya shovqin farqi bir tomonni yoritib, bir tomonni soyalaydi.
            vec2 fold = vec2(X, gap) / max(size[i].y, 14.);
            float crease = texture2D(noise, vec2(fold.x * .3 + fold.y * .16, fold.y * .1)).g - texture2D(noise, vec2(fold.x * .3 - fold.y * .16, fold.y * .1 + .5)).r;
            vec3 c = tone[i] * (.82 + .36 * grain) * (1. + clamp(crease * 1.7 * min(1., size[i].y / 12.), -.45, .5) * (1. - lit[i]));
            float rel = (Y - size[i].z) / max(size[i].y, 1.) + (grain - .5) * .22;
            c = mix(c, cap[i] * (.86 + .2 * grain + crease * .5), smoothstep(capFrom[i], capFrom[i] + .07, rel + crease * .3));
            if (lit[i] > 0.) {
              vec2 cell = floor(vec2(X, Y) / vec2(2.4, 2.9)), f = fract(vec2(X, Y) / vec2(2.4, 2.9));
              float on = step(.86, h21(cell)) * step(.3, f.x) * step(f.x, .72) * step(.32, f.y) * step(f.y, .66) * step(1.6, gap) * step(2., Y);
              c += mix(vec3(1.5, .82, .3), vec3(.9, 1.1, 1.3), step(.8, h21(cell + 7.))) * on * .8;
            }
            float veil = clamp(size[i].w + exp(-max(Y - size[i].z, 0.) * .09) * .4 * (1. - size[i].w), 0., 1.);
            col = mix(col, mix(c, horizon, veil), inside);
          }
          if (open > 0.) {
            if (flares > 0.) { float away = frame[0].x + 40. + eye.z; air = torch(air, eye.x + q.x * away, eye.y + q.y * away - level, 0., 62., tone[0] * .6); }
            air = picture(air, farMap, frame[0], haze[0], .3, q);
            air = picture(air, nearMap, frame[1], haze[1], .1, q);
            col = mix(col, air, open);
          }
          gl_FragColor = vec4(col, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.mesh = new THREE.Mesh(g, material)
    this.mesh.frustumCulled = false
    this.mesh.renderOrder = 1
    this.mesh.onBeforeRender = (_r, _s, camera) => {
      this.uniforms.inverse.value.multiplyMatrices(camera.matrixWorld, (camera as THREE.PerspectiveCamera).projectionMatrixInverse)
      this.uniforms.eye.value.setFromMatrixPosition(camera.matrixWorld)
    }
  }

  private async load(map: MapId, sharp: boolean): Promise<void> {
    const urls = [pictureUrl(map, 'far'), pictureUrl(map, 'near')]
    if (!urls[0] || !urls[1]) return
    try {
      const images = await Promise.all((urls as string[]).map((u) => new THREE.ImageLoader().loadAsync(u)))
      if (this.gone) return
      const [far, near] = images.map((image) => {
        // Kuchsiz telefonda yarim o'lcham: xotira to'rt barobar kam.
        const t = new THREE.Texture(sharp ? image : half(image))
        t.colorSpace = THREE.SRGBColorSpace
        t.premultiplyAlpha = true
        t.wrapS = THREE.RepeatWrapping
        t.anisotropy = 4
        t.needsUpdate = true
        this.pictures.push(t)
        return t
      })
      this.uniforms.farMap.value = far
      this.uniforms.nearMap.value = near
      this.ready = true
    } catch { /* tarmoq uzildi: sodda manzara qolaveradi */ }
  }

  /** level — atrofdagi yerning o'rtacha balandligi: ufq yo'l bilan birga ko'tariladi. */
  update(level: number, time: number): void {
    this.uniforms.level.value = level
    this.uniforms.time.value = time
    if (this.ready && this.uniforms.open.value < 1) this.uniforms.open.value = Math.min(1, this.uniforms.open.value + 0.04)
  }

  dispose(): void {
    this.gone = true
    for (const t of this.pictures) t.dispose()
    this.profile.dispose()
    this.mesh.geometry.dispose()
    ;(this.mesh.material as THREE.Material).dispose()
  }
}

/** Kuzovda aks etadigan osmon. */
export function skyEnvironment(renderer: THREE.WebGLRenderer, theme: Theme): THREE.Texture {
  const { sky, verge } = theme
  const pmrem = new THREE.PMREMGenerator(renderer)
  const scene = new THREE.Scene()
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: linear(sky.top) }, horizon: { value: linear(sky.horizon) }, soil: { value: linear(verge[0]).lerp(new THREE.Color(0x55585c), 0.8) }, sun: { value: new THREE.Color(...sky.sun) }, sunDir: { value: new THREE.Vector3(theme.key.from[0], theme.key.from[1], theme.key.from[2]).normalize() }, day: { value: +theme.day } },
    vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform vec3 top, horizon, soil, sun, sunDir; uniform float day;
      void main(){ vec3 d = normalize(p); vec3 c = mix(horizon, top, 1. - exp(-max(d.y, 0.) * 3.2));
        c = mix(c, soil * mix(.35, .6, day), smoothstep(.02, -.06, d.y));
        c += sun * (pow(max(dot(d, sunDir), 0.), 160.) * mix(1.2, 9., day) + pow(max(dot(d, sunDir), 0.), 8.) * .25);
        gl_FragColor = vec4(c, 1.); }`,
  }))
  scene.add(dome)
  const map = pmrem.fromScene(scene, 0.01).texture
  dome.geometry.dispose()
  dome.material.dispose()
  pmrem.dispose()
  return map
}
