import { LANE, ROAD_HALF } from '@sr/sim'
import * as THREE from 'three'
import { LAMP_GLSL, type StripLights } from '../car/strips.ts'
import { noiseTexture } from './noise.ts'
import { reliefTexture, TILE } from './relief.ts'
import type { Look } from './climate.ts'
import { SKIN } from './skin.ts'
import type { Theme } from './theme.ts'

/** Qoplamaning yarim eni; fizikadagi yo'l bilan bir xil. */
export const ROAD = ROAD_HALF
/** Yo'l bo'yidagi narsalar tor yo'lga moslab joylangan: hammasi shuncha metr chetga suriladi. */
export const ASIDE = ROAD - 3.1
export const EDGE = ROAD + 0.16

/** Grafika darajasi: 0 — «Yengil», 1 — «Oʻrtacha», 2 — «Qiyin». Har biri olamni o'zicha quradi. */
export type Tier = 0 | 1 | 2

export interface GroundUniforms {
  carReflection: { value: THREE.Texture | null }
  resolution: { value: THREE.Vector2 }
  mirrorOn: { value: number }
  car: { value: THREE.Vector3 }
  /** Mashina yo'nalishi (cos, sin) va yonga burilish tangensi: faralar nuri shu tomonga tushadi. */
  heading: { value: THREE.Vector3 }
  /** Chet chiroqlari yorqinligi: garajda matnni kesib o'tmasligi uchun pasayadi. */
  glow: { value: number }
  time: { value: number }
  /** Osmon aksi va faralar: kun vaqti va ob-havoga qarab o'zgaradi. */
  beam: { value: number }
  skyTop: { value: THREE.Color }
  skyHorizon: { value: THREE.Color }
  sunColor: { value: THREE.Color }
  sunDir: { value: THREE.Vector3 }
  /** Uzoq manzara rasmi: ko'lga aks etadi. */
  farMap: { value: THREE.Texture | null }
  farFrame: { value: THREE.Vector4 }
  farHaze: { value: THREE.Vector4 }
}

export function lightGround(u: GroundUniforms, o: Look): void {
  u.glow.value = o.spill
  u.beam.value = o.beam
  u.skyTop.value.copy(o.top)
  u.skyHorizon.value.copy(o.horizon)
  u.sunColor.value.copy(o.sun)
  u.sunDir.value.copy(o.sunDir)
}

/** «Yengil» grafikaning yeri: rasmsiz, aksariyati uchlarda hisoblanadi. Yo'l chiziqlari, faralar, ho'l va qor qoladi: yurishga kerak. */
function plainGround(own: GroundUniforms): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own, SKIN)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 floorLook; attribute float pattern; varying vec3 vLed; varying vec3 vWorld; flat varying float vPattern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLed = floorLook.yzw; vPattern = pattern; vWorld = (modelMatrix * vec4(position, 1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLed, vWorld; flat varying float vPattern; uniform vec3 car, heading, skyHorizon; uniform float glow, beam, wet, white;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float az = abs(vWorld.z), road = step(az, ${ROAD.toFixed(2)});
  {
    // Dala ikki tusda bo'yalgan: tekis rang ham jonli ko'rinadi.
    float band = sin(vWorld.x * .19 + sin(vWorld.z * .21) * 1.7) + sin(vWorld.z * .33 - vWorld.x * .07) * .8, soft = fwidth(band) + .02;
    diffuseColor.rgb *= 1. + (1. - road) * (.1 * smoothstep(-soft, soft, band) - .1 * smoothstep(-soft, soft, -band - .95) - .22 * exp(-max(az - ${EDGE.toFixed(2)}, 0.) * 1.6));
    // Eski asfalt kulrang: qum va qorda ham yo'l daladan ajralib turadi.
    if (vPattern < .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.105, .1, .096), road * .72);
    float lane = floor(az / ${LANE.toFixed(2)} + .5) * ${LANE.toFixed(2)}, rim = step(${LANE.toFixed(2)} * 1.5, lane);
    float pz = fwidth(vWorld.z), line = (1. - smoothstep(.075, .085 + pz, abs(az - lane))) * min(1., .2 / max(pz, .001)) * step(lane, ${LANE.toFixed(2)} * 2.2) * max(rim, step(abs(fract(vWorld.x / 9.) - .5) * 9., 1.6)) * road;
    diffuseColor.rgb = mix(diffuseColor.rgb, abs(vPattern - 5.) < .5 ? vec3(.62, .25, .05) : vec3(.68, .67, .62), line * (abs(vPattern - 8.) < .5 ? 0. : .85));
    diffuseColor.rgb *= 1. - wet * .32;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.76, .81, .89), white * mix(.9, .55, road));
  }`)
      .replace('#include <opaque_fragment>', `
  // Tunda qora asfaltga ufq rangi tushadi: yo'l qop-qora bo'lib qolmaydi.
  outgoingLight += skyHorizon * road * .09;
  outgoingLight += vLed * exp(-abs(az - ${EDGE.toFixed(2)}) * 1.9) * .1 * glow;
  if (beam > 0.) {
    vec2 rel = vWorld.xy - car.xy;
    float ahead = dot(rel, heading.xy), wide = .55 + max(ahead, 0.) * .17, aside = vWorld.z - car.z - max(ahead, 0.) * heading.z;
    outgoingLight += (diffuseColor.rgb + .012) * vec3(1., .93, .79) * smoothstep(1.6, 3.6, ahead) * exp(-max(ahead, 0.) * .062 - aside * aside / (wide * wide * 5.)) * beam * 3.4;
  }
  #include <opaque_fragment>`)
  }
  m.customProgramCacheKey = () => 'map-ground-plain'
  return m
}

/** Yer: studiyaning jilolangan poli yoki xarita sirti. Mashina aksi va chiroq chiziqlari bitta dasturda. */
/** `tier` — 0: tekis bo'yalgan sodda yer, 1: to'liq, 2: ustidan bulut soyasi ham suzib o'tadi. */
export function groundMaterial(lights: StripLights, own: GroundUniforms, theme: Theme | null, tier: Tier = 1, pool = 0, bloom = 0): THREE.MeshStandardMaterial | THREE.MeshLambertMaterial {
  if (theme && !tier) return plainGround(own)
  const fine = tier > 0
  const relief = !!theme && fine
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: theme ? 0.95 : 0.62, metalness: 0, envMapIntensity: theme ? 0.5 : 0.25 })
  const uniforms = {
    noise: { value: noiseTexture() },
    blotch: { value: new THREE.Color(theme?.verge[2] ?? 0) },
    crust: { value: +(theme?.ground.salt !== undefined) },
    ...(relief ? { relief: { value: reliefTexture() } } : {}),
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lights.uniforms, own, SKIN, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 floorLook; attribute float pattern; varying vec4 vLook; varying vec3 vWorld; flat varying float vPattern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = floorLook; vPattern = pattern; vWorld = (modelMatrix * vec4(position, 1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vLook; varying vec3 vWorld; flat varying float vPattern;
uniform sampler2D carReflection, noise; uniform vec2 resolution; uniform vec3 heading; uniform float mirrorOn, glow, time, beam, crust, wet, white, pool, night, drift, windTime; uniform vec3 driftColor, car, blotch, skyTop, skyHorizon, sunColor, sunDir;
${LAMP_GLSL}
float snowCover = 0., pond = 0.;
${pool ? `uniform sampler2D farMap; uniform vec4 farFrame, farHaze; float flood = 0., weed = 0.;
// Yo'l yonidagi sayoz suv: qayerda quruq, qayerda ko'zgudek.
float pooled(vec3 w, float road){ vec4 a = texture2D(noise, w.xz * .011), b = texture2D(noise, w.xz * .06); return smoothstep(${(0.62 - pool * 0.4).toFixed(2)}, ${(0.72 - pool * 0.4).toFixed(2)}, a.r * .7 + b.g * .3) * (1. - road) * (1. - white * .9); }
vec3 mirrored(vec3 d, vec3 sky){ float away = farFrame.x, X = atan(d.z, d.x) / 6.28319 * farFrame.y * max(1., floor(6.28319 * away / farFrame.y + .5)), Y = cameraPosition.y + max(d.y, .001) / max(length(d.xz), 1e-3) * away - farHaze.y, v = (Y - farFrame.z) / farFrame.w; vec4 t = texture2D(farMap, vec2(X / farFrame.y, clamp(v, .004, 1.)), 1.); return mix(sky, mix(t.rgb / pow(max(t.a, .06), 2.2) * farHaze.z, skyHorizon, clamp(farHaze.x + farHaze.w, 0., 1.)), t.a * step(v, .998)); }` : ''}
// Yuzaning og'ishi (x, z) va xiraligi: rang bosqichida topiladi, yorug'lik bosqichida ishlatiladi.
vec2 bump = vec2(0.); float dull = 1.;
${relief ? 'uniform sampler2D relief;' : ''}
bool is(float id) { return abs(vPattern - id) < .5; }
float fhash(vec2 p);
float small_(vec2 p){ return .5 * fhash(floor(p / .07)) * clamp(1.6 - length(fwidth(p)) * 14., 0., 1.); }
float fhash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', theme ? `#include <color_fragment>
  {
    float az = abs(vWorld.z), px = fwidth(vWorld.x), pz = fwidth(vWorld.z);
    float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.5).toFixed(2)}, az);
    vec4 wide = texture2D(noise, vWorld.xz * .013), mid = texture2D(noise, vWorld.xz * .12), fine = texture2D(noise, vWorld.xz * .55);
    vec3 c = diffuseColor.rgb;
    c = mix(c, blotch, (1. - road) * smoothstep(.42, .62, wide.r + (mid.r - .5) * .3) * .8);
    float natural = is(0.) || is(8.) ? 1. : 1. - road;
    c *= mix(1., .52 + .5 * mid.r + .42 * fine.r + .18 * fine.b, natural);
    // Har qatorda ikki g'ildirak izi.
    float inLane = abs(fract(az / ${LANE.toFixed(2)}) - .5) * ${LANE.toFixed(2)};
    float rut = exp(-pow((inLane - .8 + (mid.g - .5) * .2) * 2.8, 2.));
    if (is(0.) && road > 0.) {
      // Eski asfalt: ustini shu yerning tuprog'i, qumi yoki qori bosgan, chetda va yamoqlarda qalinroq.
      float grey = dot(c, vec3(.3, .55, .15));
      vec3 tar = mix(vec3(.082, .08, .078), vec3(grey), .3) * (.8 + .36 * fine.b);
      tar *= 1. - .25 * smoothstep(.55, .63, mid.r);
      // Yoriqlar.
      tar *= 1. - .5 * smoothstep(.045, .0, texture2D(noise, vWorld.xz * .07).a) * clamp(1.5 - px * 12., 0., 1.);
      float dusty = smoothstep(.38, .8, wide.g * .7 + mid.b * .3 + .28 * smoothstep(5.4, 7.2, az)) * .62 + .14;
      dusty *= 1. - .5 * rut;
      c = mix(c, mix(tar, mix(c, vec3(grey), .3), dusty), road);
    }
    ${tier === 2 ? `if (road > 0. && (is(0.) || is(1.))) {
      // Yo'lning yoshi: yamoqlar, qora mum bilan yopilgan yoriqlar, shina izlari va chetga to'kilgan shag'al.
      float row = floor(vWorld.z / ${LANE.toFixed(2)}), mid_ = (fract(vWorld.z / ${LANE.toFixed(2)}) - .5) * ${LANE.toFixed(2)}, close = clamp(1.6 - px * 9., 0., 1.);
      float at = vWorld.x / 27. + row * .37, id = fhash(vec2(floor(at), row + 7.));
      vec2 box_ = vec2((fract(at) - .5) * 27., mid_) / vec2(1.6 + 4. * fract(id * 17.), .7 + .55 * fract(id * 31.));
      float rim_ = max(abs(box_.x), abs(box_.y)) + (fine.g - .5) * .06, patch_ = step(.62, id) * (1. - smoothstep(.97, 1., rim_));
      c = mix(c, c * .62 + vec3(.004), patch_ * .75);
      c *= 1. - .45 * step(.62, id) * smoothstep(.07, .0, abs(rim_ - 1.)) * close;
      float seam_ = texture2D(noise, vWorld.xz * vec2(.017, .031)).g, tar_ = smoothstep(1.6, .6, abs(seam_ - .5) / max(fwidth(seam_), .0011));
      c = mix(c, vec3(.018), tar_ * .72 * smoothstep(.46, .56, mid.b) * close);
      float when = vWorld.x / 41. + row * .61, sid = fhash(vec2(floor(when), row + 3.)), along = fract(when);
      float bend_ = (sid - .5) * .9 * sin(along * 3.1416), tyre = min(abs(mid_ - bend_ - .74), abs(mid_ - bend_ + .74));
      c *= 1. - .55 * step(.5, sid) * smoothstep(.13, .07, tyre) * smoothstep(.06, .3, along) * smoothstep(.95, .55, along) * (.55 + .6 * fine.r);
      c = mix(c, blotch * .6 + c * .45, smoothstep(.75, .05, ${ROAD.toFixed(2)} - az + (fine.r - .5) * .9) * smoothstep(.35, .6, fine.b * .6 + mid.g * .4) * .85);
    }` : ''}
    if (road > 0.) {
      if (is(1.)) {
        c *= .82 + .34 * fine.b;
        c *= 1. - .22 * smoothstep(.5, .62, mid.r);
        c *= 1. - .16 * rut;
      } else if (is(2.)) {
        float at = vWorld.x / .36, id = floor(at), f = abs(fract(at) - .5);
        c *= .62 + .62 * fhash(vec2(id, 4.)) + .22 * (texture2D(noise, vec2(id * .31, vWorld.z * .5)).b - .5);
        c *= 1. - .85 * smoothstep(.44 - px * 1.4, .47, f) * min(1., .05 / px);
        bump.x += (fract(at) - .5 > 0. ? 1. : -1.) * smoothstep(.36, .48, f) * .55 * min(1., .05 / px);
        bump += (vec2(fhash(vec2(id, 9.)), fhash(vec2(id, 11.))) - .5) * vec2(.16, .05);
        dull = .72 + .24 * fhash(vec2(id, 13.));
      } else if (is(3.)) {
        vec2 g = vec2(vWorld.x + vWorld.z, vWorld.x - vWorld.z) * 3.2;
        float tread = max(smoothstep(.34, .46, abs(fract(g.x) - .5)) * step(.5, fract(g.y * .5)), smoothstep(.34, .46, abs(fract(g.y) - .5)) * step(.5, fract(g.x * .5)));
        c *= 1. + tread * .7 * clamp(1.4 - px * 14., 0., 1.);
        c *= 1. - .6 * smoothstep(2.93 - px, 2.97, abs(fract(vWorld.x / 6.) - .5) * 6.);
        c = mix(c, step(.5, fract((vWorld.x + vWorld.z) * .9)) * vec3(.62, .4, .04), smoothstep(${(ROAD - 0.36).toFixed(2)}, ${(ROAD - 0.33).toFixed(2)}, az) * .8);
      } else if (is(4.)) {
        float line = smoothstep(.09, .0, texture2D(noise, vWorld.xz * .05).a) + .5 * smoothstep(.07, .0, mid.a);
        c = mix(c * (.75 + .5 * mid.r), vec3(.55, .72, .86), clamp(line, 0., 1.) * .55);
      } else if (is(7.)) {
        // Pishiq g'isht yo'lka: qatorlar yarim g'ishtga surilgan, har g'isht o'z rangida.
        float row = floor(vWorld.z / .24), shift = mod(row, 2.) * .26;
        vec2 cell = vec2((vWorld.x + shift) / .52, vWorld.z / .24), f = abs(fract(cell) - .5);
        float id = fhash(vec2(floor(cell.x), row));
        float near = clamp(1.6 - px * 22., 0., 1.);
        c *= mix(1., .74 + .5 * id, .35 + .65 * near);
        c = mix(c, c * vec3(1.12, .82, .66), step(.8, id) * .7);
        c *= 1. - .5 * near * max(smoothstep(.5 - .045, .5, f.x), smoothstep(.5 - .1, .5, f.y));
        // Har g'isht cheti yumaloqlangan, o'zi bir oz qiyshiq yotadi.
        bump += (step(.5, fract(cell)) * 2. - 1.) * vec2(smoothstep(.42, .5, f.x), smoothstep(.34, .5, f.y)) * .6 * near;
        bump += (vec2(fhash(vec2(id, 5.)), fhash(vec2(id, 6.))) - .5) * .14 * near;
        dull = .58 + .36 * fhash(vec2(id, 7.));
        // Har 15 metrda koshin naqsh: sakkiz qirrali yulduz va moviy halqa.
        vec2 s = vec2((fract(vWorld.x / 15.) - .5) * 15., vWorld.z);
        vec2 a = abs(s), d = abs(vec2(s.x + s.y, s.x - s.y)) * .7071;
        float star = min(max(a.x, a.y), max(d.x, d.y)), ring = length(s);
        float e = pz + .012;
        c = mix(c, vec3(.02, .16, .24), smoothstep(1.75 + e, 1.75 - e, ring));
        c = mix(c, vec3(.03, .42, .47), smoothstep(1.62 + e, 1.62 - e, ring) * smoothstep(1.3 - e, 1.3 + e, ring));
        c = mix(c, vec3(.72, .64, .46), smoothstep(1.02 + e, 1.02 - e, star));
        c = mix(c, vec3(.04, .3, .44), smoothstep(.86 + e, .86 - e, star));
        c = mix(c, vec3(.78, .5, .12), smoothstep(.42 + e, .42 - e, star));
      }
      // Trassa chiziqlari: to'rt qator orasida uzuq, ikki chetida tutash. Bo'yoq g'ildirak yurgan joyda yeyilgan.
      float lane = floor(az / ${LANE.toFixed(2)} + .5) * ${LANE.toFixed(2)}, off = abs(az - lane);
      float rim = step(${LANE.toFixed(2)} * 1.5, lane), thick = mix(.065, .085, rim);
      float line = (1. - smoothstep(thick, thick + pz + .008, off)) * min(1., thick * 2.2 / max(pz, .001));
      float seg = abs(fract(vWorld.x / 9.) - .5) * 9., dash = mix(1. - smoothstep(1.6 - px * .5, 1.6 + px * .5 + .02, seg), .36, smoothstep(2., 6., px));
      line *= mix(dash, 1., rim) * step(lane, ${LANE.toFixed(2)} * 2.2) * (is(8.) ? 0. : 1.);
      if (is(7.)) line *= smoothstep(1.75, 1.85, length(vec2((fract(vWorld.x / 15.) - .5) * 15., vWorld.z)));
      float worn = smoothstep(.2, .55, fine.g * .55 + mid.r * .45);
      c = mix(c, vec3(.68, .67, .62), line * (is(2.) || is(3.) ? .42 : is(6.) ? .35 : is(5.) ? .0 : .82) * mix(.55, 1., worn));
      // Oq tuzda chiziq to'q sariq bo'yoqdan.
      if (is(5.)) c = mix(c, vec3(.62, .25, .05), line * .8 * mix(.5, 1., worn));
    }
    // Tuz qobig'i: ko'pburchak choklar yo'lda ham, atrofda ham bir xil davom etadi.
    if (crust > 0. && !(is(6.) && road > 0.)) c = mix(c, vec3(.96, .93, .91), smoothstep(.2, .02, texture2D(noise, vWorld.xz * .085).a) * .62) * (.93 + .1 * fine.b);
    // Ho'l yer qorayadi. Qor avval dalaga, keyin yo'lga yotadi; g'ildirak izida va yo'l o'rtasida yupqaroq.
    c *= 1. - wet * mix(.42, .3, road);
    if (white > 0.) {
      // Yo'lda qor tekis yotadi, faqat g'ildirak izlari uzluksiz ko'rinib turadi.
      float heap = mix(wide.r * .5 + mid.g * .5 + fine.b * .18, .43 + (wide.r - .5) * .22 + (mid.g - .5) * .1 + fine.b * .1 - (.05 + .4 * rut), road);
      snowCover = smoothstep(1.02 - white, 1.3 - white, heap + .22) * min(1., white * 2.);
      c = mix(c, vec3(.76, .81, .89) * (.9 + .16 * fine.r), snowCover * mix(.96, .8, road));
      ${tier === 2 ? `if (road > 0.) {
        // Shina izlarida qor ezilib, ho'l asfalt ochiladi; qator oralarida u uyulib qoladi.
        float worn_ = smoothstep(.3, .75, rut) * smoothstep(.2, .5, fine.r * .4 + mid.g * .6) * mix(.3, 1., fhash(vec2(floor(vWorld.z / ${LANE.toFixed(2)}), 2.))) * smoothstep(.28, .6, texture2D(noise, vWorld.xz * vec2(.012, .09)).g + .08) * road * white;
        c = mix(c, mix(vec3(.12, .13, .15), vec3(.42, .46, .52), fine.b * .7), worn_ * .78);
        snowCover *= 1. - worn_ * .85;
        float ridge_ = smoothstep(.45, .0, abs(inLane - 1.62)) + smoothstep(1., .1, ${ROAD.toFixed(2)} - az);
        c = mix(c, vec3(.84, .88, .95), clamp(ridge_, 0., 1.) * snowCover * .5);
        bump.y += (fine.g - .5) * .5 * clamp(ridge_, 0., 1.);
      }` : ''}
    }
    c = mix(c, dot(c, vec3(.3, .55, .15)) * vec3(.62, .8, 1.02), night * .62 * (1. - road) * (1. - snowCover));
    if (drift > 0.) {
      // Kuchli shamol yer ustida qor yoki qumni ilon izi qilib surib o'tadi.
      vec2 way = vec2(vWorld.x + windTime * 11., vWorld.z - windTime * .8);
      float curl = texture2D(noise, way * .021).g - .5;
      float veil = texture2D(noise, vec2(way.x * .011, way.y * .1 + curl * .55)).r * .62 + texture2D(noise, vec2(way.x * .034, way.y * .26 + curl * 1.1)).g * .38;
      c = mix(c, driftColor, smoothstep(.45, .66, veil) * drift * .8);
    }
    ${pool ? `flood = pooled(vWorld, 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 1.6).toFixed(2)}, az));
    ${theme?.ground.salt ? 'c = mix(c, c * vec3(.5, .46, .52), flood);' : `// Suv tekis joyda qoladi, tepalikka chiqmaydi. Ustida yashil suvo't pardasi suzib yuradi.
    flood *= 1. - smoothstep(${(ROAD + 27).toFixed(1)}, ${(ROAD + 33).toFixed(1)}, az + (wide.g - .5) * 14.);
    weed = smoothstep(.49, .62, texture2D(noise, vWorld.xz * .043 + .21).g * .7 + mid.b * .3 + (fine.r - .5) * .09) * flood;
    c = mix(c, c * vec3(.1, .125, .1), flood); c = mix(c, vec3(.072, .115, .024) * (.5 + fine.b * .9 + small_(vWorld.xz)), weed * .9);`}` : ''}
    ${bloom ? `if (road < .5 && !(snowCover > .8)) {
      // Bahorgi dala: qip-qizil lola va sariq gullar to'p-to'p ochiladi, uzoqdan rangli gilamdek ko'rinadi.
      float spread = smoothstep(.47, .66, wide.b * .62 + mid.g * .38) * smoothstep(${(ROAD + 5.2).toFixed(1)}, ${(ROAD + 8.5).toFixed(1)}, az) * ${bloom.toFixed(2)};
      vec2 q = vWorld.xz / .3, id = floor(q); float h = fhash(id); vec2 o = fract(q) - .5 - (vec2(fhash(id + 3.1), fhash(id + 7.7)) - .5) * .6;
      float close = clamp(1.5 - max(px, pz) * 3.4, 0., 1.), head = (1. - smoothstep(.14 + .12 * h, .2 + .12 * h, length(o))) * step(h, spread * .75);
      vec3 petal = mix(vec3(.62, .035, .02), vec3(.8, .52, .05), smoothstep(.5, .56, texture2D(noise, vWorld.xz * .021 + .4).r));
      petal = mix(petal, vec3(.82, .8, .74), step(.8, fhash(id + 13.)));
      c = mix(c, petal * (.75 + .5 * fhash(id + 17.)), mix(spread * .3, head * .95, close) * (1. - snowCover));
    }` : ''}
    // Yo'l qoplamasi o't bilan tutashgan joy: burchakka osmon nuri kam tushadi.
    c *= 1. - .34 * exp(-max(az - ${EDGE.toFixed(2)}, 0.) * 3.2) * step(${EDGE.toFixed(2)}, az) - .16 * exp(-max(${ROAD.toFixed(2)} - az, 0.) * 5.) * step(az, ${ROAD.toFixed(2)});
    ${relief ? `{
      vec4 small = texture2D(relief, vWorld.xz * ${(1 / TILE).toFixed(4)}) * 2. - 1., big = texture2D(relief, vWorld.zx * ${(1 / (TILE * 3.7)).toFixed(4)} + .37) * 2. - 1.;
      vec2 stone = small.xy, soil = small.zw * .62 + big.wz * .7;
      vec2 own = vec2(0.);
      float even = 1. - .5 * rut;
      if (road > 0.) {
        if (is(0.)) { own = (stone * .7 + big.xy * .3) * even + soil * .16; c *= 1. + (small.x * .55 + big.x * .3) * even; dull = .92 - .34 * rut * smoothstep(.25, .6, mid.g) - .1 * fine.r; }
        else if (is(1.)) { own = (stone * .85 + big.xy * .36) * even + big.wz * .1; c *= 1. + (small.x * .7 + big.x * .42) * even; dull = .86 - .3 * rut - .16 * smoothstep(.5, .7, mid.r); }
        else if (is(2.)) own = small.zw * vec2(.1, .22);
        else if (is(3.)) { own = small.zw * .1; dull = .5 + .3 * mid.r; }
        else if (is(4.)) { own = soil * .16; dull = .34 + .4 * mid.r; }
        else if (is(5.)) { own = soil * .26; dull = .8; }
        else if (is(7.)) own = stone * .16 + small.zw * .16;
        else if (is(8.)) own = soil * .8;
      }
      bump = mix(soil * (.78 - .46 * crust), bump + own, road);
      dull = mix(.96, dull, road);
      // Qor hamma narsani yumshatadi; ho'l yuza silliqroq yaltiraydi.
      bump = mix(bump, soil * .4, snowCover);
      dull = mix(dull, .8, snowCover) * (1. - .45 * wet * (1. - snowCover));
      // Chuqurchalar tubi qoramtir.
      c *= 1.05 - .3 * min(1., length(bump));
      // Notekis dala nurni sochib yuboradi, shuning uchun o'rtacha yorug'ligi qaytariladi; maysa va qum donalari rangda ham bir oz farqlanadi.
      c *= 1. - .1 * crust * (1. - road * .4) + (1. - road) * (.1 + .5 * small.z * (1. - snowCover) * (1. - .6 * crust) + .22 * big.x);
    }` : ''}
    ${tier === 2 ? `if (pool > 0. && road > 0. && !is(2.) && !is(4.) && !is(6.)) {
      // Ko'lmak: g'ildirak izi va yo'l chetidagi chuqurlarda yig'iladi, suv sathi tekis, cheti ho'l.
      float hole = texture2D(noise, vWorld.xz * vec2(.021, .052)).r * .56 + texture2D(noise, vWorld.xz * vec2(.075, .13) + .4).g * .36 + .05 * rut + .06 * smoothstep(2.2, .3, ${ROAD.toFixed(2)} - az) + (fine.r - .5) * .05;
      float brim = mix(.66, .495, pool), sharp = fwidth(hole) + .006;
      float damp = smoothstep(brim - .07, brim, hole) * road;
      pond = smoothstep(brim, brim + sharp * 1.6, hole) * road * (1. - snowCover);
      c *= 1. - .38 * damp * (1. - pond) - .5 * pond;
      dull = mix(dull * (1. - .35 * damp), .2, pond);
      bump *= 1. - .97 * pond;
    }` : ''}
    ${tier === 2 ? `{
      // Bulut soyasi dala va yo'l ustidan sekin suzadi.
      float cloud = texture2D(noise, vWorld.xz * .0045 + vec2(time * .004, 0.)).r * .7 + texture2D(noise, vWorld.xz * .013 + vec2(time * .006, .3)).g * .3;
      c *= 1. - .3 * smoothstep(.5, .66, cloud) * step(.05, sunDir.y);
    }` : ''}
    diffuseColor.rgb = c;
  }` : '#include <color_fragment>')
      .replace('#include <opaque_fragment>', `
  {
    float gloss = vLook.x;               // 1 — jilolangan yoki ho'l, 0 — tuproq
    float az = abs(vWorld.z);
    float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.06).toFixed(2)}, az);
    ${theme ? `
    gloss = max(gloss, wet * (is(1.) ? .95 : is(3.) ? .9 : is(2.) ? .7 : .45)) * (1. - snowCover * .92);
    gloss = max(gloss, pond);
    ${tier === 2 ? `if (white > 0. && night < 1.) {
      // Qor uchqunlari: faqat yaqinda, qaralgan burchakka qarab yonib-o'chadi.
      vec2 cell = vWorld.xz * 26., id = floor(cell);
      float far_ = length(vWorld - cameraPosition), on = step(.985, fhash(id)) * smoothstep(.3, .0, length(fract(cell) - .5));
      outgoingLight += (sunColor * .6 + .25) * on * pow(.5 + .5 * sin(fhash(id + 7.) * 90. + dot(cameraPosition, vec3(1.7, 3.1, 2.3)) * 2.), 6.) * snowCover * smoothstep(26., 6., far_) * 1.6;
    }` : ''}` : `
    // Plita choklari va yo'l o'rtasidagi chiziq.
    float px = fwidth(vWorld.x);
    float joint = abs(fract(vWorld.x / 6. + .5) - .5) * 6.;
    float seam = (1. - smoothstep(.012, .012 + px * 1.5, joint)) * min(1., .03 / max(px, .001)) * road * gloss;
    outgoingLight *= 1. - .6 * seam;
    float pz = fwidth(vWorld.z);
    float dash = (1. - smoothstep(.05, .05 + pz, az)) * step(fract(vWorld.x / 6.), .34) * gloss;
    outgoingLight = mix(outgoingLight, vec3(.2, .2, .195), dash * glow);
    // Tuproq donadorligi.
    float grit = fnoise(vWorld.xz * 5.) * .6 + fnoise(vWorld.xz * 17.) * .4;
    outgoingLight *= mix(.55 + .9 * grit, 1., max(gloss, 1. - road));
    // Mashina tepasidagi chiroqning poldagi dog'i: soya shu yorug'likda ko'rinadi.
    vec2 near = (vWorld.xz - vec2(car.x, .2)) / vec2(4.6, 3.1);
    outgoingLight += vec3(.078, .08, .084) * exp(-dot(near, near)) * (1.15 - .15 * glow) * (1. - .6 * seam);
    // Orqa panellar ostidagi xira yorug'lik: pol va devor chuqurligi ko'rinsin.
    outgoingLight += vec3(.030, .0305, .032) * exp(-abs(vWorld.z + 17.) * .16) * step(vWorld.z, 0.) * (.75 + .25 * cos(vWorld.x * .2856));`}
    // Chet chiroqlarining yo'lga tushgan nuri.
    vec3 led = vLook.yzw;
    float dz = az - ${EDGE.toFixed(2)};
    float spill = exp(-abs(dz) * 1.9) * .1 + exp(-abs(dz) * .55) * .022;
    outgoingLight += led * spill * glow * (.35 + .65 * road) * mix(1., .75, gloss);
    if (beam > 0.) {
      // Faralar: mashina qayoqqa qarasa, nur o'sha yoqqa tushadi.
      vec2 rel = vWorld.xy - car.xy;
      float ahead = dot(rel, heading.xy), off = dot(rel, vec2(-heading.y, heading.x)) + .25;
      float wide = .55 + max(ahead, 0.) * .17, aside = vWorld.z - car.z - max(ahead, 0.) * heading.z;
      float cone = smoothstep(1.6, 3.6, ahead) * exp(-max(ahead, 0.) * .062) * exp(-off * off / (wide * wide)) * exp(-aside * aside / (wide * wide * 5.));
      outgoingLight += (diffuseColor.rgb + .012) * vec3(1., .93, .79) * cone * beam * 3.4;
    }
    // Studiya chiroqlarining yoyilgan aksi. Xarita dalasi va quruq yo'l aks ettirmaydi: og'ir hisob u yerda o'tkazib yuboriladi.
    ${theme ? '' : 'float slopeX = dFdx(vWorld.x), slopeY = dFdx(vWorld.y);'}
    ${theme ? (pool ? 'if (max(gloss * road, flood) > .004) {' : 'if (gloss * road > .004) {') : '{'}
    vec3 view = normalize(vWorld - cameraPosition);
    ${theme ? 'vec3 n = inverseTransformDirection(normalize(vNormal), viewMatrix);' : 'vec3 n = normalize(vec3(-slopeY / max(abs(slopeX), 1e-4) * sign(slopeX), 1., 0.));'}
    ${theme ? `
    vec2 bob = (texture2D(noise, vWorld.xz * .21 + time * vec2(.021, .013)).rg + texture2D(noise, vWorld.xz * .47 - time * vec2(.017, .024)).gr - 1.);
    float ripple = mix(is(6.) ? .1 : is(1.) ? .035 : .015, .012 + .05 * wet, pond);
    n = normalize(n + vec3(bob.x, 0., bob.y) * ripple * ${pool ? 'max(road, .55)' : 'road'} * clamp(1.5 - length(fwidth(vWorld.xz)) * 1.6, .12, 1.));` : ''}
    float fres = .04 + .96 * pow(1. - clamp(-dot(view, n), 0., 1.), 5.);
    vec3 bounce = mirrorRay(view, n);
    vec2 hit = stripReflection(vWorld, bounce, .5, 1.2);
    outgoingLight += vec3(1., .985, .96) * (hit.x * .5 + hit.y * .3) * fres * (gloss * road * .3 + ${theme ? '0.' : '.012'});
    ${theme ? `
    if (gloss * road > .05) {
      float puddle = pond > .01 ? max(pond, .4) : is(6.) ? 1. : is(1.) ? .3 + .7 * smoothstep(.4, .58, texture2D(noise, vWorld.xz * .05).r) : .7;
      vec3 up = mix(skyHorizon, skyTop, 1. - exp(-max(bounce.y, 0.) * 5.5));
      ${tier === 2 ? `if (pond > .01) {
        // Suvda bulutlar ham ko'rinadi.
        vec2 roof = bounce.xz / (max(bounce.y, 0.) + .16);
        up = mix(up, mix(skyHorizon, vec3(1.), .25 * (1. - night)) * 1.15, smoothstep(.5, .66, texture2D(noise, roof * .16).r) * .7 * step(.02, dot(skyHorizon, vec3(.33))));
      }` : ''}
      float glint = max(dot(bounce, sunDir), 0.);
      up += sunColor * (pow(glint, 14.) * .3 + pow(glint, 420.) * (is(6.) || is(4.) ? 5. : 1.));
      outgoingLight = mix(outgoingLight, up, clamp(fres * (is(6.) ? 2.6 : 1.5) + (is(6.) ? .16 : 0.) + .2 * pond, 0., .92 - .4 * night * pond) * gloss * road * puddle);
    }
    ${pool ? `if (flood > .01) {
      vec3 up = mirrored(bounce, mix(skyHorizon, skyTop, 1. - exp(-max(bounce.y, 0.) * 5.5)));
      float glint = max(dot(bounce, sunDir), 0.);
      ${theme?.ground.salt ? `up += min(sunColor * (pow(glint, 24.) * .24 + pow(glint, 420.) * 2.6), vec3(.75));
      outgoingLight = mix(outgoingLight, up * .96, clamp(fres * 2.2 + .42, 0., .95) * flood);` : `// Atrof zich o'rmon: past burchakda suvda osmon emas, qorong'i daraxtlar aks etadi. Oy nuri mayda uchqun bo'lib sochiladi.
      up = mix(vec3(dot(up, vec3(.3, .5, .2))), up, .55) * mix(vec3(.36, .46, .4), vec3(.82, .98, .86), smoothstep(.12, .7, bounce.y));
      vec3 shine_ = sunColor * (pow(glint, 40.) * .22 + pow(glint, 300.) * 2.); shine_ *= min(1., .42 / max(shine_.g, .001));
      up += shine_ * smoothstep(.27, .5, texture2D(noise, vec2(vWorld.x * .37 + vWorld.z * .21, vWorld.z * .8 - vWorld.x * .13) + time * vec2(.05, .03)).g * texture2D(noise, vWorld.zx * vec2(.23, .16) - time * .02).r * 1.7);
      outgoingLight = mix(outgoingLight, up * .95, clamp(fres * 2.1 + .22, 0., .92) * flood * (1. - weed * .9));`}
    }` : ''}` : ''}
    }
    // Pol ostidagi ikkinchi kamera: uzoqlashgan sari xiralashgan mashina aksi.
    if (mirrorOn > 0. && road > 0.) {
      vec2 uv = gl_FragCoord.xy / resolution;
      float away = max(0., vWorld.z - car.z - .4);
      float radius = .0012 + .0045 * away * mix(2.2, 1., gloss);
      vec4 sum = vec4(0.);
      float blur = log2(max(1., radius * float(textureSize(carReflection, 0).y) * 1.1));
      float turn = fhash(gl_FragCoord.xy) * 6.283;
      for (int i = 0; i < 9; i++) {
        float a = turn + float(i) * 2.39996;
        float r = radius * sqrt((float(i) + .5) / 9.);
        sum += min(textureLod(carReflection, uv + vec2(cos(a) * resolution.y / resolution.x, sin(a)) * r, blur), vec4(.7)); // fara nuqtalari uchqun bo'lib sochilmasin
      }
      sum /= 9.;
      float fade = exp(-away * .55) * smoothstep(4.6, 2.2, abs(vWorld.x - car.x)) * mix(${theme ? '0.' : '.07'}, .42, gloss) * road * mirrorOn;
      outgoingLight = outgoingLight * (1. - sum.a * fade * .8) + sum.rgb * fade;
    }
  }
  #include <opaque_fragment>${tier === 2 && theme ? `
  // Yaltiroq yo'l belgisi alfada (1 dan katta): oxirgi ishlov shu piksellarga atrofning aksini qo'yadi.
  gl_FragColor.a = 1. + max(max(vLook.x, wet * .8), pond) * (1. - snowCover) * (1. - smoothstep(${(ROAD - 0.05).toFixed(2)}, ${ROAD.toFixed(2)}, abs(vWorld.z)));` : ''}`)
      .replace('void main() {', 'vec3 mirrorRay(vec3 v, vec3 n){ return v - 2. * dot(v, n) * n; }\nvoid main() {')
    if (relief) shader.fragmentShader = shader.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(dull, .2, 1.);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(bump.x, 0., bump.y, 0.)).xyz);')
  }
  m.customProgramCacheKey = () => (theme ? `map-ground-${tier}-${pool}-${bloom}` : 'studio-floor')
  return m
}
