import * as THREE from 'three'
import { DECAL_GLSL } from './decal.ts'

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

export interface Finish {
  /** Tiniq aks kuchi va yoyilgan aks kuchi. */
  coat: number
  base: number
  sharp: number
  broad: number
  /** Metall zarralar (lak ostida). */
  flake?: number
  /** Eshik tirqishlari: yon ko'rinishdagi kesmalar (x1, y1, x2, y2). */
  gaps?: THREE.Vector4[]
  /** Kapot va qopqoq tirqishlari: tepadan ko'rinishda (x, |z|). */
  seams?: THREE.Vector4[]
  /** Osmon aksi kuchi. */
  sky?: number
  /** Shaffof material: aks tushgan joy xira bo'ladi. */
  glass?: boolean
}

/** Shaderdagi eshik chizig'i kesmalari soni. */
export const GAP_SEGMENTS = 18
export const SEAM_SEGMENTS = 18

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
  material.onBeforeCompile = (shader) => {
    // Raqamlar uniformda: hamma mashina bitta dasturni ishlatadi, garajda almashtirganda qotib qolmaydi.
    Object.assign(shader.uniforms, lights.uniforms, own, {
      seamSeg: { value: Array.from({ length: SEAM_SEGMENTS }, (_, i) => finish.seams?.[i] ?? new THREE.Vector4(0, 9, 0, 9.1)) },
      gapSeg: { value: Array.from({ length: GAP_SEGMENTS }, (_, i) => finish.gaps?.[i] ?? new THREE.Vector4(0, 9, 0, 9.1)) },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal; varying float vUp; varying float vWide;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vUp = normal.y; vWide = abs(normal.z);')
    let fragment = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal; varying float vUp;\nuniform vec4 finA; uniform float finFlake, finSky; uniform vec4 finShift; uniform vec3 skyTop, skyLow, skySoil; ${finish.gaps ? `uniform vec4 gapSeg[${GAP_SEGMENTS}]; uniform vec4 seamSeg[${SEAM_SEGMENTS}]; varying float vWide; uniform sampler2D decal; uniform float decalOn;${DECAL_GLSL}` : ''}\n${LAMP_GLSL}\n
float hash31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }`)
    if (finish.gaps)
      fragment = fragment.replace('#include <color_fragment>', `#include <color_fragment>
  float gapLine = 0.;
  {
    float d = 9.;
    if (vUp > .62) { vec2 g = vec2(vLocal.x, abs(vLocal.z)); for (int i = 0; i < ${SEAM_SEGMENTS}; i++) d = min(d, seg(g, seamSeg[i].xy, seamSeg[i].zw)); }
    else if (abs(vLocal.z) > .55) for (int i = 0; i < ${GAP_SEGMENTS}; i++) d = min(d, seg(vLocal.xy, gapSeg[i].xy, gapSeg[i].zw));
    float aa = max(fwidth(d), .0008);
    gapLine = (1. - smoothstep(.0028, .0028 + aa * 1.5, d)) * min(1., .0045 / aa);
    float turned = 1. - abs(dot(normalize(vNormal), normalize(vViewPosition)));
    diffuseColor.rgb = mix(diffuseColor.rgb, finShift.rgb, finShift.a * smoothstep(.12, .72, turned));
    if (decalOn > 0.) diffuseColor.rgb = withDecal(diffuseColor.rgb, decal, vLocal, vWide);
    diffuseColor.rgb *= 1. - .95 * gapLine;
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
    float facing = clamp(-dot(view, nw), 0., 1.);
    float fres = .055 + .945 * pow(1. - facing, 5.);
    // Egri qirrada normal bir pikselda keskin buriladi: aks shu miqdorda yoyiladi, uzuq chiziq chiqmaydi.
    float bend = min(length(fwidth(nw)) * 1.6, 1.5);
    vec3 bounce = reflect(view, nw);
    vec2 hit = stripReflection(pw, bounce, finA.z + bend, finA.w);
    // Ufq chizig'i keskin: kuzovning har bir qirrasi shu chiziqda ko'rinadi.
    float over = smoothstep(-.02 - bend * .3, .035 + bend * .3, bounce.y);
    vec3 heaven = mix(skySoil, mix(skyLow, skyTop, sqrt(clamp(bounce.y, 0., 1.))), over);
    ${finish.gaps ? 'hit *= 1. - .97 * gapLine;' : ''}
    vec3 strip = vec3(1., .985, .96) * hit.x * finA.x * (.16 + fres);
    vec3 under = diffuse * hit.y * finA.y;
    ${finish.flake ? `
    // Metall zarralar: uzoqdan ko'rilganda so'nadi, shunda miltillamaydi.
    float size = length(fwidth(vLocal)) * 420.;
    float grain = hash31(floor(vLocal * 420.));
    under *= 1. + finFlake * (pow(grain, 6.) * 5. - .7) * clamp(1.6 - size, 0., 1.);` : ''}
    outgoingLight += strip + under + heaven * finSky * (.012 + .8 * fres)${finish.gaps ? ' * (1. - .9 * gapLine)' : ''};
    ${finish.glass ? 'diffuseColor.a = clamp(diffuseColor.a + dot(strip, vec3(.5)), 0., 1.);' : ''}
  }
  #include <opaque_fragment>`)
    shader.fragmentShader = fragment
  }
  material.customProgramCacheKey = () => `strips-${+!!finish.gaps}${+!!finish.flake}${+!!finish.glass}`
  return material
}
