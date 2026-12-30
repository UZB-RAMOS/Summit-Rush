import type * as THREE from 'three'
import { reliefTexture } from './relief.ts'

/**
 * Ob-havo yuzaga ta'siri: ho'l bo'lish, qor qoplashi va shamolda egilish.
 * Raqamlar hamma material uchun bitta, shuning uchun kadrda bir marta yoziladi.
 */
export const SKIN = { wet: { value: 0 }, white: { value: 0 }, pool: { value: 0 }, night: { value: 0 }, wind: { value: 0 }, wetTime: { value: 0 }, windTime: { value: 0 }, drift: { value: 0 }, driftColor: { value: [0.8, 0.85, 0.93] } }

const SNOW = 'vec3(.8, .85, .93)'

/** Tunda ko'z yashil va sariqni ajratmaydi: barg va o't kumushrang ko'k tusga kiradi. */
export const DUSK = 'diffuseColor.rgb = mix(diffuseColor.rgb, dot(diffuseColor.rgb, vec3(.3, .55, .15)) * vec3(.62, .8, 1.02), night * .55);'

/** Yuza relyefi: `size` — rasm shuncha metrda takrorlanadi, `deep` — chuqurligi, `long` — y bo'ylab cho'zilishi (yog'och tolasi). */
export interface Rough { size: number; deep: number; long?: number }

/** sway — balandligi oshgan sari shamolda egiladi (barg, o't, bayroq). snow — ustini qor qoplaydi. */
export function weathered<T extends THREE.MeshStandardMaterial | THREE.MeshLambertMaterial>(material: T, { sway = 0, snow = 1, rough }: { sway?: number; snow?: number; rough?: Rough } = {}): T {
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    Object.assign(shader.uniforms, SKIN)
    if (sway) shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float wind, windTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  {
    #ifdef USE_INSTANCING
    float foot = instanceMatrix[3].x * .31 + instanceMatrix[3].z * .17;
    #else
    float foot = 0.;
    #endif
    float bend = pow(max(position.y, 0.) * ${sway.toFixed(3)}, 1.5);
    float gust = sin(windTime * 1.7 + foot) * .6 + sin(windTime * 4.3 + foot * 2.7 + position.y * .6) * .4;
    transformed.x -= bend * wind * (.55 + .45 * gust);
    transformed.z += bend * wind * .25 * sin(windTime * 2.9 + foot * 1.9);
  }`)
    if (rough) {
      shader.uniforms.relief = { value: reliefTexture() }
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vFace;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
  #ifdef USE_INSTANCING
  vSpot = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz; vFace = mat3(instanceMatrix) * normal;
  #else
  vSpot = (modelMatrix * vec4(position, 1.)).xyz; vFace = mat3(modelMatrix) * normal;
  #endif`)
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float wet, white, night;${rough ? '\nuniform sampler2D relief; varying vec3 vSpot, vFace;' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  ${rough ? `{
    // Uch tomondan yopishtiriladi: yuza qayoqqa qarasa, o'sha tomonning rasmi ko'proq ko'rinadi.
    vec3 k = pow(abs(normalize(vFace)), vec3(4.)), q = vSpot * vec3(1., ${(1 / (rough.long ?? 1)).toFixed(3)}, 1.) * ${(1 / rough.size).toFixed(4)};
    k /= k.x + k.y + k.z;
    vec2 a = texture2D(relief, q.zy).ba * 2. - 1., b = texture2D(relief, q.xz).ba * 2. - 1., c = texture2D(relief, q.xy).ba * 2. - 1.;
    vec3 lean = vec3(0., a.x, a.y) * k.x + vec3(b.y, 0., b.x) * k.y + vec3(c.y, c.x, 0.) * k.z;
    normal = normalize(normal + (viewMatrix * vec4(lean, 0.)).xyz * ${rough.deep.toFixed(2)});
    diffuseColor.rgb *= 1.05 - ${(0.5 * Math.min(1, rough.deep)).toFixed(2)} * length(lean);
  }` : ''}
  {
    diffuseColor.rgb *= 1. - .3 * wet;
    ${DUSK}
    float up = dot(normalize(normal), viewMatrix[1].xyz);
    diffuseColor.rgb = mix(diffuseColor.rgb, ${SNOW}, smoothstep(1.3 - .75 * white, 1.7 - .75 * white, up * .75 + .6) * white * ${snow.toFixed(2)});
  }`)
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${key()}|skin-${sway}-${snow}-${rough ? `${rough.size}-${rough.deep}-${rough.long ?? 1}` : 0}`
  return material
}
