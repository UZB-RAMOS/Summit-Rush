import * as THREE from 'three'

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
  /** Shaffof material: aks tushgan joy xira bo'ladi. */
  glass?: boolean
}

/** Shaderdagi eshik chizig'i kesmalari soni. */
export const GAP_SEGMENTS = 14

/** Standart yoki fizik materialga studiya chiroqlarining aksini qo'shadi. */
export function applyStrips<T extends THREE.MeshStandardMaterial>(material: T, lights: StripLights, finish: Finish): T {
  material.onBeforeCompile = (shader) => {
    // Raqamlar uniformda: hamma mashina bitta dasturni ishlatadi, garajda almashtirganda qotib qolmaydi.
    Object.assign(shader.uniforms, lights.uniforms, {
      finA: { value: new THREE.Vector4(finish.coat, finish.base, finish.sharp, finish.broad) },
      finFlake: { value: finish.flake ?? 0 },
      gapSeg: { value: Array.from({ length: GAP_SEGMENTS }, (_, i) => finish.gaps?.[i] ?? new THREE.Vector4(0, 9, 0, 9.1)) },
    })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLocal;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position;')
    let fragment = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal;\nuniform vec4 finA; uniform float finFlake; ${finish.gaps ? `uniform vec4 gapSeg[${GAP_SEGMENTS}];` : ''}\n${LAMP_GLSL}\n
float hash31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float seg(vec2 p, vec2 a, vec2 b){ vec2 e = b - a, q = p - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }`)
    if (finish.gaps)
      fragment = fragment.replace('#include <color_fragment>', `#include <color_fragment>
  float gapLine = 0.;
  if (abs(vLocal.z) > .55) {
    vec2 g = vLocal.xy;
    float d = 9.;
    for (int i = 0; i < ${GAP_SEGMENTS}; i++) d = min(d, seg(g, gapSeg[i].xy, gapSeg[i].zw));
    float aa = max(fwidth(d), .0008);
    gapLine = (1. - smoothstep(.0028, .0028 + aa * 1.5, d)) * min(1., .0045 / aa);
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
    vec2 hit = stripReflection(pw, reflect(view, nw), finA.z + bend, finA.w);
    ${finish.gaps ? 'hit *= 1. - .97 * gapLine;' : ''}
    vec3 strip = vec3(1., .985, .96) * hit.x * finA.x * (.16 + fres);
    vec3 under = diffuse * hit.y * finA.y;
    ${finish.flake ? `
    // Metall zarralar: uzoqdan ko'rilganda so'nadi, shunda miltillamaydi.
    float size = length(fwidth(vLocal)) * 420.;
    float grain = hash31(floor(vLocal * 420.));
    under *= 1. + finFlake * (pow(grain, 6.) * 5. - .7) * clamp(1.6 - size, 0., 1.);` : ''}
    outgoingLight += strip + under;
    ${finish.glass ? 'diffuseColor.a = clamp(diffuseColor.a + dot(strip, vec3(.5)), 0., 1.);' : ''}
  }
  #include <opaque_fragment>`)
    shader.fragmentShader = fragment
  }
  material.customProgramCacheKey = () => `strips-${+!!finish.gaps}${+!!finish.flake}${+!!finish.glass}`
  return material
}
