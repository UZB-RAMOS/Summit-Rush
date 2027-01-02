import type { MapId } from '@sr/content'
import * as THREE from 'three'
import { hash, noiseTexture, wave } from './noise.ts'
import type { Tier } from './ground.ts'
import { PICTURES, pictureUrl } from './pictures.ts'
import { PHASES, type Climate, type Look, type Phase } from './climate.ts'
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

const linear = (hex: number) => new THREE.Color(hex)
const LAYERS = 3

/** Yon kamerada kamalaklar shuncha metrda bitta: bir vaqtda ekranda bittasi ko'rinadi. */
const SIDE_EVERY = 1700
/** Orqa kamera va salonda: birinchisining o'rni, oralig'i va qaysi uzoqlikda ko'rinishi, metr. */
const AHEAD = { first: 980, every: 1000, seen: [1200, 1010], gone: [340, 210], r: 215 } as const

/**
 * Mashina `at` metrda bo'lganda qaysi kamalak ko'rinadi. U yo'lning ma'lum joyida turadi: yaqinlashgan sari kattalashadi,
 * juda yaqin borilsa erib ketadi, oldinda esa keyingisi paydo bo'ladi. power — 0…1.
 */
export function rainbowAt(at: number, round: boolean): { x: number; y: number; z: number; r: number; power: number } {
  if (!round) return { x: 300, y: -52, z: -820, r: 235, power: 1 }
  const { first, every, seen, gone, r } = AHEAD
  const k = Math.max(0, Math.ceil((at + gone[1] - first) / every))
  const x = first + k * every
  const far = x - at
  const ramp = (a: number, b: number) => { const t = Math.min(1, Math.max(0, (far - a) / (b - a))); return t * t * (3 - 2 * t) }
  // Navbat bilan yo'lning u yoki bu tomonida turadi.
  return { x, y: -r * 0.25, z: k % 2 ? 62 : -62, r, power: ramp(seen[0], seen[1]) * ramp(gone[1], gone[0]) }
}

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

  constructor(theme: Theme, seed: number, map: MapId, tier: Tier = 1, private readonly round = false) {
    const { sky, layers } = theme
    const views = [PICTURES[map].far, PICTURES[map].near]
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
      frame: { value: views.map((v) => new THREE.Vector4(v.distance, v.period, v.base - (v.sink ?? 0), v.height)) }, haze: { value: views.map((v) => v.haze * (tier === 2 ? 0.5 : 0.8)) },
      wash: { value: new THREE.Vector4(0, 0, 0, 0) }, light: { value: 1 },
      cover: { value: 0 }, bow: { value: 0 }, arc: { value: new THREE.Vector4() }, murk: { value: 0 }, white: { value: 0 }, gale: { value: new THREE.Vector2() }, storm: { value: new THREE.Vector3() }, dusk: { value: 0 },
    }
    // «Yengil»da rasm yuklanmaydi: manzara tekis bo'yalgan qatlamlardan iborat.
    const flat = !tier
    if (!flat) void this.load(map)
    const material = new THREE.ShaderMaterial({
      uniforms: this.uniforms, depthWrite: false,
      vertexShader: `uniform mat4 inverse; varying vec3 ray;
        void main(){ vec4 p = inverse * vec4(position.xy, 1., 1.); ray = p.xyz / p.w; gl_Position = vec4(position.xy, 1., 1.); }`,
      fragmentShader: `
        uniform vec3 eye, top, horizon, sun, sunDir, tone[${LAYERS}], cap[${LAYERS}]; uniform vec4 extra, size[${LAYERS}]; uniform float level, time, flares, day, dusk, capFrom[${LAYERS}], lit[${LAYERS}];
        uniform sampler2D shape, noise, farMap, nearMap; uniform vec4 frame[2], wash; uniform float haze[2], open, light, cover, bow, murk, white; uniform vec2 gale; uniform vec3 storm; uniform vec4 arc; varying vec3 ray;
        // Osmonni to'sgan narsalar: 0 — ochiq osmon, 1 — tog' yoki daraxt. Alfaga yoziladi, quyosh nurlari shundan topiladi.
        float shut = 0.;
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
        // Kun vaqti va qor: uzoqdagi rasm o'z yorug'ida chizilgan, shu yerda qayta bo'yaladi.
        vec3 toned(vec3 c){
          float lum = dot(c, vec3(.3, .5, .2));
          c = mix(c, wash.rgb * (.35 + 1.3 * lum), wash.w) * light;
          return mix(c, mix(horizon, vec3(dot(horizon, vec3(.3, .5, .2))), .5) * (.42 + 1.1 * lum), white * .55);
        }
        // Chaqmoq: singan tik chiziq va bitta shoxi.
        float zig(float y, float s){ return (texture2D(noise, vec2(s * 7.3, y * .9)).r - .5) * .3 + (texture2D(noise, vec2(s * 3.1 + .5, y * 5.)).g - .5) * .06; }
        vec3 spark(vec2 q){
          float x = (storm.z - .5) * .72, y = q.y;
          float d = abs(q.x - x - zig(y, storm.z));
          float d2 = abs(q.x - x - zig(.16, storm.z) - (zig(y, storm.z + .37) - zig(.16, storm.z + .37)) * 1.6 - (.16 - y) * .55);
          float a = smoothstep(.0032, .0008, d) * 3.2 + exp(-d * 46.) * .55 + step(y, .16) * step(.045, y) * (smoothstep(.0022, .0004, d2) * 1.8 + exp(-d2 * 80.) * .25);
          return vec3(.78, .85, 1.) * a * storm.y;
        }
        // Kamalak ranglari: 0 — tashqi qizil, 1 — ichki binafsha.
        vec3 rays7(float t){
          vec3 c = clamp(vec3(1.55 - abs(t - .1) * 4.2, 1.3 - abs(t - .43) * 3.9, 1.35 - abs(t - .74) * 4.4), 0., 1.);
          return c + vec3(.42, .0, .1) * smoothstep(.78, .98, t);
        }
        // Kamalak dunyodagi o'z joyida turadi: arc — markazi (x, y, yo'l o'qidan uzoqligi) va radiusi, metrda.
        vec3 arch(vec3 col, vec3 way, float up){
          ${round
            ? `if (way.x < 1e-3) return col;
          vec3 p = eye + way * ((arc.x - eye.x) / way.x);
          vec2 q = vec2(p.z - arc.z, p.y - level - arc.y);`
            : `if (way.z > -1e-3) return col;
          vec3 p = eye + way * ((arc.z - eye.z) / way.z);
          vec2 q = vec2(mod(p.x - arc.x + ${(SIDE_EVERY / 2).toFixed(1)}, ${SIDE_EVERY.toFixed(1)}) - ${(SIDE_EVERY / 2).toFixed(1)}, p.y - level - arc.y);`}
          float r = length(q) / arc.w;
          float t = (1. - r) / .085, t2 = (r - 1.2) / .11;
          float a = smoothstep(-.12, .22, t) * smoothstep(1.16, .74, t), b = smoothstep(0., .3, t2) * smoothstep(1., .7, t2) * .26;
          // Ichkarisi sal yorug'roq, ikki yoy orasi sal qoraroq: haqiqiy osmonda ham shunday.
          float base = smoothstep(-.02, .05, up);
          col *= 1. + bow * base * (.085 * smoothstep(1., .9, r) - .06 * smoothstep(1., 1.04, r) * smoothstep(1.24, 1.18, r));
          float lum = dot(horizon, vec3(.3, .5, .2));
          vec3 hue = a > b ? rays7(clamp(t, 0., 1.)) : rays7(clamp(t2, 0., 1.));
          float k = max(a, b) * bow * base;
          return col * (1. - k * .5) + hue * (lum * .74 + .011) * k;
        }
        ${tier === 2 ? `// To'p bulut: to'rt xil yiriklikdagi shovqin. Quyosh tomoni yorug', narigi tomoni soya.
        float puff(vec2 p){ return textureLod(noise, p, 0.).r * .52 + textureLod(noise, p * 2. + .17, 0.).g * .26 + textureLod(noise, p * 5. + .4, 0.).r * .14 + textureLod(noise, p * 11. + .7, 0.).g * .08; }
        vec3 heaps(vec3 col, vec3 d, float near){
          vec2 p = vec2(atan(d.z, d.x) / 6.28319 * 3. + time * .0007 + eye.x * .00006, d.y * 1.5 + .2);
          float body = puff(p), den = body - mix(.62, .455, extra.y) - .16 * smoothstep(.3, .75, d.y);
          float a = smoothstep(0., .055, den) * smoothstep(.0, .07, d.y);
          if (a <= 0.) return col;
          vec2 to = vec2(dot(sunDir.xz, normalize(vec2(-d.z, d.x))) * .6, sunDir.y + .35 - d.y);
          float lit = clamp(.5 + (body - puff(p + normalize(to) * .022)) * 8., 0., 1.), core = smoothstep(.02, .2, den);
          vec3 shade = mix(horizon, top, .5) * mix(.85, 1.02, day), bright = mix(horizon * 1.25 + sun * .2, mix(horizon, sun, .6) * 1.18, day);
          vec3 c = mix(shade, bright, lit * (1. - .35 * core)) + sun * pow(near, 7.) * (1. - core) * .5;
          return mix(col, mix(c, horizon, .55 * exp(-d.y * 13.)), a * mix(.7, .96, day));
        }` : ''}
        // Rasm qatlami: rang alfaga ko'paytirib saqlangan, aks holda barglar chetida qora hoshiya chiqadi.
        vec3 picture(vec3 col, sampler2D map, vec4 f, float veil, float mist, vec2 q){
          float away = f.x + ${round ? '0.' : 'eye.z'};
          float X = ${round ? 'q.x / 6.28319 * f.y * max(1., floor(6.28319 * away / f.y + .5))' : 'eye.x + q.x * away'}, Y = eye.y + q.y * away - level;
          float v = (Y - f.z) / f.w;
          // Rasm tagidan pastda (jarga qaralganda) chetki qator tik chiziq bo'lib cho'zilmasin: o'sha yerning o'rtacha rangi turadi.
          float under = clamp((.03 - v) * 30., 0., 1.);
          vec4 t = texture2D(map, vec2(X / f.y, max(v, .004)), under * 7.);
          float a = max(t.a, step(.5, under)) * step(v, .998);
          shut = max(shut, a);
          vec3 c = t.rgb / pow(max(t.a, .06), 2.2);
          c = toned(c);
          veil = clamp(veil + exp(-max(Y - f.z - f.w * .1, 0.) * .13) * mist * (1. - veil), 0., 1.);
          veil = mix(veil, 1., murk * clamp(.55 + .27 * murk * murk + f.x * .0014, 0., .97));
          return mix(col, mix(c, horizon, veil), a);
        }
        void main(){
          vec3 way = ray - eye;
          vec3 d = normalize(way);
          vec2 q = ${round ? 'vec2(atan(d.z, d.x), d.y / max(length(d.xz), 1e-3))' : 'way.xy / max(1e-3, -way.z)'};
          float e = max(d.y, 0.);
          vec3 col = mix(horizon, top, 1. - exp(-e * ${tier === 2 ? 'mix(5.5, 8.5, day)' : '5.5'}));
          float near = max(dot(d, sunDir), 0.);
          col += sun * (pow(near, 9.) * .16 + pow(near, 90.) * .3) * (.35 + .65 * day);
          vec2 roof = d.xz / (e + .16);
          // Quyosh ufqda: uning tomoni olovrang, tepasi pushti, qarama-qarshi tomoni binafsha.
          float face = pow(max(dot(normalize(d.xz + 1e-4), normalize(sunDir.xz + 1e-4)) * .5 + .5, 0.), 3.);
          if (dusk > 0.) {
            col = mix(col, mix(vec3(.3, .2, .42), vec3(.95, .34, .24), face), dusk * .5 * exp(-pow((e - .17) / .14, 2.)));
            col += mix(vec3(.16, .07, .12), vec3(1., .36, .08), face) * dusk * exp(-e * 13.) * (.08 + .34 * face);
            ${tier ? `// Baland yupqa bulutlar tagidan yonadi.
            vec2 w = vec2(roof.x * .05 + roof.y * .13 + time * .0006, roof.y * .03 - roof.x * .012);
            float wisp = smoothstep(.5, .82, texture2D(noise, w).r * .6 + texture2D(noise, w * vec2(3.1, 4.3) + .4).g * .4) * smoothstep(.03, .16, e) * smoothstep(.95, .4, e);
            col = mix(col, mix(vec3(.62, .3, .42), vec3(1.5, .62, .3), face), wisp * dusk * .62);` : ''}
          }
          ${tier === 2 ? 'if (extra.y > 0. && cover < .9) col = heaps(col, d, near);' : ''}
          if (extra.y > 0. && ${tier === 1}) {
            vec2 uv = roof * .11 + vec2(eye.x * .0004 + time * .0012, 0.);
            float c = texture2D(noise, uv).r * .65 + texture2D(noise, uv * 2.7 + .3).g * .35;
            float thick = smoothstep(.5, .74, c) * extra.y * smoothstep(.0, .12, e);
            vec3 bright = mix(horizon * 1.1 + sun * .22, sun * 1.05, day);
            col = mix(col, mix(bright, mix(horizon, top, .35), smoothstep(.6, .85, c)), thick * mix(.45, .85, day));
          }
          if (cover > 0.) {
            // Tutash bulut: ikki qatlam har xil tezlikda suzadi, chaqmoq ichidan yoritadi.
            vec2 uv = roof * .075 + vec2(eye.x * .0004 + gale.y, time * .0009);
            float lump = texture2D(noise, uv).r * .62 + texture2D(noise, uv * 2.6 + vec2(gale.y * .6, .37)).g * .38;
            col = mix(col, mix(horizon, top, smoothstep(0., .34, e)) * (.5 + 1.02 * lump), cover * smoothstep(-.01, .05, e) * .92);
            ${tier === 2 ? `{
              // Tutash bulutning ham bag'ri bor: pastki qatlamlar qoramtir, qirralari yorug'.
              vec2 p = vec2(atan(d.z, d.x) / 6.28319 * 4. + time * .0012 + gale.y * .3, d.y * 2.6);
              col *= 1. + clamp((puff(p) - puff(p + vec2(.012, .03))) * 5.5, -.3, .34) * cover * smoothstep(.0, .09, e);
            }` : ''}
            col += vec3(.5, .58, .82) * storm.x * (.12 + 1.3 * smoothstep(.36, .66, lump));
          }
          if (storm.y > 0.) col += spark(q);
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
            float aa = fwidth(off), ball = extra.x * (1. + .7 * dusk);
            // Oyda dog'lar bor va cheti qoramtir, atrofida shu'la; quyosh tekis yorug'.
            vec2 face = vec2(dot(d, normalize(vec3(-sunDir.z, 0., sunDir.x))), d.y - sunDir.y) / extra.x;
            float seas = smoothstep(.36, .64, texture2D(noise, face * .16 + .31).r), pits = texture2D(noise, face * .55 + .13).g;
            float moon = (1.08 - .5 * seas - .22 * pits) * (.45 + .55 * sqrt(max(1. - dot(face, face), 0.)));
            // Botayotgan quyosh yirik, tagi qizaradi.
            vec3 disc = mix(vec3(1.), mix(vec3(2.1, .62, .2), vec3(2.3, 1.75, .95), smoothstep(-ball, ball, d.y - sunDir.y)), dusk);
            col += sun * disc * mix(moon, 2.6, day) * (1. - smoothstep(ball - aa, ball + aa, off));
            col += sun * (1. - day) * (exp(-off * 26.) * .1 + exp(-off * 7.) * .05);
          }
          vec3 air = col;
          if (open < 1.) for (int i = 0; i < ${LAYERS}; i++) {
            float far = size[i].x + ${round ? '0.' : 'eye.z'};
            float X = ${round ? `q.x / 6.28319 * ${PERIOD}. * max(1., floor(6.28319 * far / ${PERIOD}. + .5))` : 'eye.x + q.x * far'}, Y = eye.y + q.y * far - level;
            float row = (float(i) + .5) / ${LAYERS}.;
            float u = X / ${PERIOD}.;
            float raw = texture2D(shape, vec2(u, row)).r;
            float line = size[i].z + raw * size[i].y;
            float gap = line - Y;
            float inside = clamp(gap / max(fwidth(Y) * 1.5, 1e-3) + .5, 0., 1.);
            if (flares > 0. && i == 0) col = torch(col, X, Y, size[i].z, size[i].y, tone[0] * .6);
            if (inside <= 0.) continue;
            shut = max(shut, inside * (1. - open));
            float grain = ${flat ? '.5' : 'texture2D(noise, vec2(X, Y * 1.6) * .012).r'};
            // Yonbag'ir burmalari: ikki qiya shovqin farqi bir tomonni yoritib, bir tomonni soyalaydi.
            vec2 fold = vec2(X, gap) / max(size[i].y, 14.);
            float crease = ${flat ? '0.' : 'texture2D(noise, vec2(fold.x * .3 + fold.y * .16, fold.y * .1)).g - texture2D(noise, vec2(fold.x * .3 - fold.y * .16, fold.y * .1 + .5)).r'};
            vec3 c = tone[i] * (.82 + .36 * grain) * (1. + clamp(crease * 1.7 * min(1., size[i].y / 12.), -.45, .5) * (1. - lit[i]));
            float rel = (Y - size[i].z) / max(size[i].y, 1.) + (grain - .5) * .22${flat ? ' + (abs(fract(X * .027) - .5) + abs(fract(X * .071) - .5) * .5 - .37) * .34' : ''};
            c = mix(c, cap[i] * (.86 + .2 * grain + crease * .5), smoothstep(capFrom[i], capFrom[i] + .07, rel + crease * .3));
            if (lit[i] > 0.) {
              vec2 cell = floor(vec2(X, Y) / vec2(2.4, 2.9)), f = fract(vec2(X, Y) / vec2(2.4, 2.9));
              float on = step(.86, h21(cell)) * step(.3, f.x) * step(f.x, .72) * step(.32, f.y) * step(f.y, .66) * step(1.6, gap) * step(2., Y);
              c += mix(vec3(1.5, .82, .3), vec3(.9, 1.1, 1.3), step(.8, h21(cell + 7.))) * on * .8;
            }
            c = toned(c);
            float veil = clamp(size[i].w + exp(-max(Y - size[i].z, 0.) * .09) * .4 * (1. - size[i].w), 0., 1.);
            veil = mix(veil, 1., murk * clamp(.55 + size[i].x * .0014, 0., .97));
            col = mix(col, mix(c, horizon, veil), inside);
          }
          if (open > 0.) {
            if (flares > 0.) { float away = frame[0].x + 40.${round ? '' : ' + eye.z'}; air = torch(air, ${round ? '' : 'eye.x + '}q.x * away, eye.y + q.y * away - level, 0., 62., tone[0] * .6); }
            air = picture(air, farMap, frame[0], haze[0], .3, q);
            if (bow > 0.) air = arch(air, way, d.y);
            air = picture(air, nearMap, frame[1], haze[1], .1, q);
            col = mix(col, air, open);
          }
          else if (bow > 0.) col = arch(col, way, d.y);
          gl_FragColor = vec4(col, clamp(shut, 0., 1.));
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

  private async load(map: MapId): Promise<void> {
    const urls = [pictureUrl(map, 'far'), pictureUrl(map, 'near')]
    if (!urls[0] || !urls[1]) return
    try {
      const images = await Promise.all((urls as string[]).map((u) => new THREE.ImageLoader().loadAsync(u)))
      if (this.gone) return
      const [far, near] = images.map((image) => {
        const t = new THREE.Texture(image)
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

  /** Shu lahzadagi osmon va ob-havo. */
  apply(o: Look, dt: number): void {
    const u = this.uniforms
    u.top.value.copy(o.top); u.horizon.value.copy(o.horizon); u.sun.value.copy(o.sun); u.sunDir.value.copy(o.sunDir)
    u.extra.value.set(o.disc, o.clouds, o.stars, o.aurora)
    u.flares.value = o.flares
    u.day.value = o.day
    u.dusk.value = o.dusk
    u.wash.value.set(o.wash.r, o.wash.g, o.wash.b, o.part)
    u.light.value = o.light
    u.cover.value = o.air.cover; this.bow = o.air.bow; u.murk.value = o.murk; u.white.value = o.air.white
    u.gale.value.set(o.air.wind, u.gale.value.y + dt * (0.0012 + 0.011 * o.air.wind))
    u.storm.value.set(o.flash, o.bolt, o.boltAt)
  }

  /** Ko'zgudek suvga uzoq tog'lar rasmi ham aks etishi uchun beriladi. */
  lend(to: { farMap: { value: THREE.Texture | null }; farFrame: { value: THREE.Vector4 }; farHaze: { value: THREE.Vector4 } }): void {
    const u = this.uniforms
    to.farMap.value = u.farMap.value
    to.farFrame.value.copy(u.frame.value[0])
    to.farHaze.value.set(u.haze.value[0], u.level.value, u.light.value, u.murk.value)
  }

  private bow = 0
  /** level — atrofdagi yerning o'rtacha balandligi: ufq yo'l bilan birga ko'tariladi. at — mashinaning x o'rni: oldindagi kamalak shundan topiladi. */
  update(level: number, time: number, at: number): void {
    const { arc, bow } = this.uniforms
    const { x, y, z, r, power } = rainbowAt(at, this.round)
    arc.value.set(x, y, z, r)
    bow.value = this.bow * power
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

/**
 * Kuzovda aks etadigan osmon. Kunning to'rt manzarasi xarita ochilganda bir martadan suratga olinadi (og'ir ish, parda ortida),
 * yo'lda esa ular faqat aralashtiriladi va ob-havo rangiga bo'yaladi: bu yengil, kadrlar silkinmaydi.
 */
export class SkyDome {
  private readonly pmrem: THREE.PMREMGenerator
  private readonly scene = new THREE.Scene()
  private readonly uniforms = {
    top: { value: new THREE.Color() }, horizon: { value: new THREE.Color() }, soil: { value: new THREE.Color() }, sun: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, day: { value: 1 }, neon: { value: 0 }, warm: { value: 0 },
  }
  private readonly shots = new Map<Phase, THREE.WebGLRenderTarget>()
  private readonly out: THREE.WebGLCubeRenderTarget
  private readonly eye: THREE.CubeCamera
  private readonly blend = new THREE.Scene()
  private readonly mix = {
    a: { value: null as THREE.Texture | null }, b: { value: null as THREE.Texture | null }, k: { value: 0 }, lod: { value: 0 }, tint: { value: new THREE.Color() }, veil: { value: 0 },
  }
  private age = 0
  private city = false

  constructor(private readonly renderer: THREE.WebGLRenderer) {
    this.pmrem = new THREE.PMREMGenerator(renderer)
    this.scene.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 24), new THREE.ShaderMaterial({
      side: THREE.BackSide, uniforms: this.uniforms,
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 p; uniform vec3 top, horizon, soil, sun, sunDir; uniform float day, neon, warm;
        void main(){ vec3 d = normalize(p); vec3 c = mix(horizon, top, 1. - exp(-max(d.y, 0.) * 3.2));
          c = mix(c, soil * mix(.35, .6, day), smoothstep(.02, -.06, d.y));
          c += sun * (pow(max(dot(d, sunDir), 0.), 160.) * mix(1.2, 9., day) + pow(max(dot(d, sunDir), 0.), 8.) * .25);
          if (neon > 0.) {
            // Neon ko'cha: ikki yonda rangli lavhalar va do'kon oynalari kuzovda aks etadi.
            float a = atan(d.z, d.x) * 5.4, id = floor(a), f = fract(a), r = fract(sin(id * 91.7) * 4375.5);
            vec3 hue = mix(clamp(abs(mod(r * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.), vec3(1., .55, .2), warm);
            float side = smoothstep(.12, .4, abs(d.z)), sign = smoothstep(.22, .3, f) * smoothstep(.62, .54, f) * smoothstep(.12, .16, d.y) * smoothstep(.62 - .3 * r, .5 - .3 * r, d.y);
            c += neon * side * (mix(hue, vec3(1.), .12) * sign * 2.3 + vec3(1., .66, .36) * .8 * smoothstep(-.01, .02, d.y) * smoothstep(.1, .06, d.y) * step(.25, fract(a * .5 + r)));
          }
          gl_FragColor = vec4(c, 1.); }`,
    })))
    // Natija ham xuddi shunday qatlamli surat: uning shakli generatorning o'zidan olinadi.
    this.out = this.pmrem.fromScene(this.scene, 0.01) as THREE.WebGLCubeRenderTarget
    this.eye = new THREE.CubeCamera(1, 10, this.out)
    this.blend.add(new THREE.Mesh(new THREE.BoxGeometry(5, 5, 5), new THREE.ShaderMaterial({
      side: THREE.BackSide, blending: THREE.NoBlending, depthTest: false, depthWrite: false, uniforms: this.mix,
      vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying vec3 d; uniform samplerCube a, b; uniform float k, lod, veil; uniform vec3 tint;
        void main(){ vec3 c = mix(textureLod(a, d, lod).rgb, textureLod(b, d, lod).rgb, k);
          gl_FragColor = vec4(mix(c, dot(c, vec3(.3, .5, .2)) * tint, veil), 1.); }`,
    })))
  }

  /** Kunning hamma manzarasini suratga oladi: xarita almashganda. */
  prime(climate: Climate, soil: THREE.Color, city = false, warm = 0): void {
    const u = this.uniforms
    this.city = city
    u.warm.value = warm
    for (const phase of PHASES) {
      const o = climate.clear(phase)
      u.top.value.copy(o.top); u.horizon.value.copy(o.horizon); u.sun.value.copy(o.sun); u.day.value = o.day
      u.soil.value.copy(soil)
      u.neon.value = city ? 1 - o.day : 0
      u.sunDir.value.copy(o.keyFrom).normalize()
      this.shots.get(phase)?.dispose()
      this.shots.set(phase, this.pmrem.fromScene(this.scene, 0.01))
    }
  }

  /** Shu lahzadagi aks. every — yangilash oralig'i, soniya: kuchsiz telefonda siyrakroq; 0 — darrov. */
  take(o: Look, every: number, dt: number): THREE.Texture {
    this.age += dt
    if (every && this.age < every) return this.out.texture
    this.age = 0
    const { mix, eye, out, renderer } = this
    mix.a.value = this.shots.get(o.from)!.texture
    mix.b.value = this.shots.get(o.to)!.texture
    mix.k.value = o.mixed
    mix.veil.value = o.veil * (this.city ? 0.3 : 1)
    mix.tint.value.copy(o.horizon).multiplyScalar(0.6).add(TOP.copy(o.top).multiplyScalar(0.4)).multiplyScalar(1 / o.bare)
    const shadows = renderer.shadowMap.autoUpdate
    renderer.shadowMap.autoUpdate = false
    for (let lod = 0; lod < out.texture.mipmaps.length; lod++) {
      const size = out.width >> lod
      mix.lod.value = lod
      eye.activeMipmapLevel = lod
      out.viewport.set(0, 0, size, size)
      eye.update(renderer, this.blend)
    }
    out.viewport.set(0, 0, out.width, out.height)
    renderer.shadowMap.autoUpdate = shadows
    return out.texture
  }
}
const TOP = new THREE.Color()
