import * as THREE from 'three'
import { SKIN } from '../world/skin.ts'
import { DECAL_GLSL } from './decal.ts'
import { PANEL_GLSL } from './panels.ts'

export const LAMPS = 7

/**
 * Studiya chiroqlari: uzun to'rtburchak panellar. Shader har piksel uchun aks nurini hisoblab, uni
 * shu panellar bilan kesishtiradi, shuning uchun chiziqlar tiniq va uzluksiz chiqadi.
 */
export class StripLights {
  private readonly centre = Array.from({ length: LAMPS }, () => new THREE.Vector3())
  private readonly long = Array.from({ length: LAMPS }, () => new THREE.Vector3(1, 0, 0))
  private readonly wide = Array.from({ length: LAMPS }, () => new THREE.Vector3(0, 0, 1))
  readonly power = new Float32Array(LAMPS)
  readonly uniforms = {
    lampC: { value: this.centre.map((v) => v.clone()) },
    lampU: { value: this.long.map((v) => v.clone()) },
    lampV: { value: this.wide.map((v) => v.clone()) },
    lampI: { value: new Float32Array(LAMPS) },
    /** 0 — «Yengil» grafika: chiroqlar aksi hisoblanmaydi. */
    sheen: { value: 1 },
    skyTop: { value: new THREE.Color(0) },
    skyLow: { value: new THREE.Color(0) },
    skySoil: { value: new THREE.Color(0) },
  }

  /** Lakda aks etadigan osmon va yer: ufq chizig'i kuzov egriligini ko'rsatib turadi. Studiyada qora. */
  setSky(top: THREE.ColorRepresentation, low: THREE.ColorRepresentation, soil: THREE.ColorRepresentation, power: number): void {
    this.uniforms.skyTop.value.set(top).multiplyScalar(power)
    this.uniforms.skyLow.value.set(low).multiplyScalar(power)
    this.uniforms.skySoil.value.set(soil).multiplyScalar(power)
  }

  set(i: number, centre: [number, number, number], long: [number, number, number], wide: [number, number, number], power: number): void {
    this.centre[i].set(...centre)
    this.long[i].set(...long)
    this.wide[i].set(...wide)
    this.power[i] = power
  }

  /** Uniformlarga yozadi. `mirror` berilsa, pol ostidagi aks uchun panellar ham ag'dariladi. */
  upload(mirror?: THREE.Matrix4): void {
    const u = this.uniforms
    for (let i = 0; i < LAMPS; i++) {
      u.lampC.value[i].copy(this.centre[i])
      u.lampU.value[i].copy(this.long[i])
      u.lampV.value[i].copy(this.wide[i])
      if (mirror) {
        u.lampC.value[i].applyMatrix4(mirror)
        reflectVector(u.lampU.value[i], mirror)
        reflectVector(u.lampV.value[i], mirror)
      }
      u.lampI.value[i] = this.power[i]
    }
  }
}

function reflectVector(v: THREE.Vector3, m: THREE.Matrix4): void {
  const e = m.elements
  v.set(e[0] * v.x + e[4] * v.y + e[8] * v.z, e[1] * v.x + e[5] * v.y + e[9] * v.z, e[2] * v.x + e[6] * v.y + e[10] * v.z)
}

export const LAMP_GLSL = /* glsl */ `
uniform vec3 lampC[${LAMPS}]; uniform vec3 lampU[${LAMPS}]; uniform vec3 lampV[${LAMPS}]; uniform float lampI[${LAMPS}];
// x — tiniq aks (lak), y — yoyilgan aks (lak ostidagi metall)
vec2 stripReflection(vec3 p, vec3 r, float sharp, float broad) {
  vec2 sum = vec2(0.);
  for (int i = 0; i < ${LAMPS}; i++) {
    if (lampI[i] <= 0.) continue;
    vec3 n = normalize(cross(lampU[i], lampV[i]));
    float t = dot(lampC[i] - p, n) / (dot(r, n) + 1e-5);
    if (t <= 0.) continue;
    vec3 q = p + r * t - lampC[i];
    float a = abs(dot(q, lampU[i])) / dot(lampU[i], lampU[i]);
    float w = length(lampV[i]);
    float b = abs(dot(q, lampV[i])) / (w * w);
    float s1 = sharp * t / w, soft = max(1., s1), s2 = broad * t / w;
    float ends = 1. - smoothstep(.72, 1.08, a);
    float k1 = (1. - smoothstep(max(0., 1. - s1), 1. + s1, b)) * ends / soft;
    float k2 = exp(-b * b / (1. + s2 * s2)) / (1. + s2 * .35) * ends;
    sum += vec2(k1, k2) * lampI[i];
  }
  return sum;
}`

/** Kuzov va oynadagi suv: yirik tomchilar turadi, yon tomonda jilg'alar oqadi. xy — yuza og'ishi, z — tomchi qalinligi. */
const WET_GLSL = /* glsl */ `
uniform float wet, wetTime;
vec3 beads(vec2 q, float size, float fall) {
  q *= size; q.y += fall;
  vec2 cell = floor(q), at = fract(q) - .5;
  vec3 h = fract(sin(vec3(dot(cell, vec2(127.1, 311.7)), dot(cell, vec2(269.5, 183.3)), dot(cell, vec2(419.2, 371.9)))) * 43758.5453);
  vec2 d = at - (h.xy - .5) * .44;
  float r = mix(.07, .25, h.z * h.z);
  float k = (1. - smoothstep(r * .55, r, length(d))) * step(.45, fract(h.x * 7.7 + h.y));
  return vec3(d / max(r, .05) * k, k);
}
vec3 water(vec3 p, vec3 n) {
  vec3 w = abs(n);
  bool side = w.z > .62;
  vec2 q = side ? p.xy : w.y > w.x ? p.xz : p.zy;
  float far = length(fwidth(q));
  vec3 a = beads(q, 15., 0.) * clamp(1.8 - far * 30., 0., 1.);
  vec3 b = beads(q + 7.3, 34., 0.) * clamp(1.7 - far * 80., 0., 1.) * .8;
  vec3 c = vec3(0.);
  // Jilg'a: tor ustunlar bo'ylab pastga oqadi.
  if (w.y < .75) {
    float col = floor(q.x * 11.), seed = fract(sin(col * 91.7) * 4375.5);
    float bendy = fract(q.x * 11. + .16 * sin(q.y * 21. + seed * 40.)) - .5;
    float run = fract(q.y * 1.1 + wetTime * (.25 + .5 * seed) + seed * 7.);
    float body = smoothstep(.17, .03, abs(bendy)) * smoothstep(0., .06, run) * smoothstep(.62, .08, run) * step(.5, seed) * .7;
    c = vec3(bendy * 4. * body, 0., body);
  }
  return a + b + c;
}`

export interface Finish {
  /** Tiniq aks kuchi va yoyilgan aks kuchi. */
  coat: number
  base: number
  sharp: number
  broad: number
  /** Metall zarralar (lak ostida). */
  flake?: number
  /** Eshik, kapot va qopqoq tirqishlari xaritasi (panels.ts). */
  gaps?: THREE.Texture
  /** Osmon aksi kuchi. */
  sky?: number
  /** Shaffof material: aks tushgan joy xira bo'ladi. */
  glass?: boolean
}

interface Dials {
  finA: { value: THREE.Vector4 }
  finFlake: { value: number }
  finSky: { value: number }
  /** Sadaf bo'yoqning ikkinchi rangi, a — kuchi. */
  finShift: { value: THREE.Vector4 }
  /** Kuzov naqshi va u yoqilganmi. */
  decal: { value: THREE.Texture | null }
  decalOn: { value: number }
}
const dials = new WeakMap<THREE.Material, Dials>()

/** Tayyor materialning pardozini o'zgartiradi: shader qayta yig'ilmaydi, mashina qayta qurilmaydi. */
export function refinish(material: THREE.Material, { shift, ...f }: { coat: number; base: number; sharp: number; broad: number; flake?: number; sky?: number; shift?: THREE.Color | null }): void {
  const d = dials.get(material)!
  d.finA.value.set(f.coat, f.base, f.sharp, f.broad)
  d.finFlake.value = f.flake ?? 0
  d.finSky.value = f.sky ?? 0
  d.finShift.value.set(shift?.r ?? 0, shift?.g ?? 0, shift?.b ?? 0, shift ? 1 : 0)
}

/** Kuzovga naqsh qo'yadi yoki olib tashlaydi. */
export function decorate(material: THREE.Material, map: THREE.Texture | null): void {
  const d = dials.get(material)!
  d.decal.value = map
  d.decalOn.value = +!!map
}

/** Standart yoki fizik materialga studiya chiroqlarining aksini qo'shadi. */
export function applyStrips<T extends THREE.MeshStandardMaterial>(material: T, lights: StripLights, finish: Finish): T {
  const own: Dials = {
    finA: { value: new THREE.Vector4(finish.coat, finish.base, finish.sharp, finish.broad) },
    finFlake: { value: finish.flake ?? 0 }, finSky: { value: finish.sky ?? 0 }, finShift: { value: new THREE.Vector4() },
    decal: { value: null }, decalOn: { value: 0 },
  }
  dials.set(material, own)
  const damp = !!finish.gaps || !!finish.glass
  material.onBeforeCompile = (shader) => {
    // Raqamlar uniformda: hamma mashina bitta dasturni ishlatadi, garajda almashtirganda qotib qolmaydi.
    Object.assign(shader.uniforms, lights.uniforms, own, damp ? { wet: SKIN.wet, wetTime: SKIN.wetTime } : null, { panels: { value: finish.gaps ?? null } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal, vLocalN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vLocalN = normal;')
    let fragment = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal, vLocalN;\nuniform vec4 finA; uniform float finFlake, finSky; uniform vec4 finShift; uniform vec3 skyTop, skyLow, skySoil; uniform float sheen; ${finish.gaps ? `uniform sampler2D panels, decal; uniform float decalOn;${DECAL_GLSL}${PANEL_GLSL}` : ''}\n${LAMP_GLSL}\n${damp ? WET_GLSL : ''}
float hash31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }`)
    if (finish.gaps)
      fragment = fragment.replace('#include <color_fragment>', `#include <color_fragment>
  float gapLine = 0.;
  {
    vec2 gap = panelGap(panels, vLocal, vLocalN);
    gapLine = gap.x;
    float turned = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    diffuseColor.rgb = mix(diffuseColor.rgb, finShift.rgb, finShift.a * smoothstep(.12, .72, turned));
    if (decalOn > 0.) diffuseColor.rgb = withDecal(diffuseColor.rgb, decal, vLocal, abs(vLocalN.z));
    // Kuzov pasti yerga yaqin: osmon nuri kam tushadi. Tirqish qora qalam chizig'i emas, soya bo'lib ko'rinadi.
    diffuseColor.rgb *= (1. - .86 * gapLine) * (1. - .16 * gap.y) * (1. - .22 * smoothstep(.45, -.2, vLocal.y));
  }`)
    fragment = fragment.replace('#include <opaque_fragment>', `
  {
    vec3 camRight = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
    vec3 camUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    vec3 camBack = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
    vec3 pv = -vViewPosition;
    vec3 pw = cameraPosition + camRight * pv.x + camUp * pv.y + camBack * pv.z;
    vec3 nv = normalize(nonPerturbedNormal);
    vec3 nw = normalize(camRight * nv.x + camUp * nv.y + camBack * nv.z);
    vec3 view = normalize(pw - cameraPosition);
    float bead = 0.;
    vec3 drop = vec3(0.);
    ${damp ? `if (wet > .02) {
      drop = water(vLocal, vLocalN) * min(1., wet * 1.2);
      bead = min(1., drop.z);
      nw = normalize(nw + (camRight * drop.x + camUp * drop.y) * .55);
    }` : ''}
    float facing = clamp(-dot(view, nw), 0., 1.);
    float fres = .055 + .945 * pow(1. - facing, 5.);
    // Egri qirrada normal bir pikselda keskin buriladi: aks shu miqdorda yoyiladi, uzuq chiziq chiqmaydi.
    float bend = min(length(fwidth(nw)) * 1.6, 1.5);
    vec3 bounce = reflect(view, nw);
    vec2 hit = sheen < .5 ? vec2(0.) : stripReflection(pw, bounce, finA.z + bend, finA.w);
    // Ufq chizig'i biroz yoyiq: qirralar ko'rinadi, lekin yassi eshikda siniq-siniq dog' bo'lib qolmaydi.
    float over = smoothstep(-.17 - bend * .3, .20 + bend * .3, bounce.y);
    // Ildiz noldan emas, ufqdan sal pastdan boshlanadi: aynan ufqda u keskin sakrab, eshikda uzuq-uzuq yorqin chiziq qoldirardi.
    vec3 heaven = mix(skySoil, mix(skyLow, skyTop, sqrt(clamp(bounce.y * .8 + .2, 0., 1.))), over);
    ${finish.gaps ? 'hit *= 1. - .97 * gapLine;' : ''}
    vec3 strip = vec3(1., .985, .96) * hit.x * finA.x * (.16 + fres);
    vec3 under = diffuse * hit.y * finA.y;
    ${finish.flake ? `
    // Metall zarralar: uzoqdan ko'rilganda so'nadi, shunda miltillamaydi.
    float size = length(fwidth(vLocal)) * 420.;
    float grain = hash31(floor(vLocal * 420.));
    under *= 1. + finFlake * (pow(grain, 6.) * 5. - .7) * clamp(1.6 - size, 0., 1.);` : ''}
    ${damp ? `if (wet > .02) {
      // Ho'l lak to'qroq va yaltiroqroq; har tomchining tepasida osmon, tagida soya.
      outgoingLight *= 1. - wet * (.14 + .16 * bead);
      strip *= 1. + .35 * wet;
      // Tomchi linzadek: tepa cheti yorug', pasti soyali.
      float rim = clamp(drop.y * 1.1 + .12, 0., 1.);
      outgoingLight += (skyLow * .22 + strip * .5) * rim * bead * wet;
      ${finish.glass ? 'diffuseColor.a = min(1., diffuseColor.a + bead * wet * .12);' : ''}
    }` : ''}
    outgoingLight += strip + under + heaven * finSky * (.012 + .8 * fres)${finish.gaps ? ' * (1. - .9 * gapLine)' : ''};
    ${finish.glass ? 'diffuseColor.a = clamp(diffuseColor.a + dot(strip, vec3(.5)), 0., 1.);' : ''}
  }
  #include <opaque_fragment>`)
    shader.fragmentShader = fragment
  }
  material.customProgramCacheKey = () => `strips-${+!!finish.gaps}${+!!finish.flake}${+!!finish.glass}`
  return material
}
