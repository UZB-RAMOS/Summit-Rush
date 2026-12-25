import * as THREE from 'three'
import { LAMP_GLSL, type StripLights } from '../car/strips.ts'
import { noiseTexture } from './noise.ts'
import type { Theme } from './theme.ts'

export const ROAD = 3.1
export const EDGE = ROAD + 0.16

export interface GroundUniforms {
  carReflection: { value: THREE.Texture | null }
  resolution: { value: THREE.Vector2 }
  mirrorOn: { value: number }
  car: { value: THREE.Vector3 }
  /** Mashina yo'nalishi (cos, sin): faralar nuri shu tomonga tushadi. */
  heading: { value: THREE.Vector2 }
  /** Chet chiroqlari yorqinligi: garajda matnni kesib o'tmasligi uchun pasayadi. */
  glow: { value: number }
  time: { value: number }
}

/** Yer: studiyaning jilolangan poli yoki xarita sirti. Mashina aksi va chiroq chiziqlari bitta dasturda. */
export function groundMaterial(lights: StripLights, own: GroundUniforms, theme: Theme | null): THREE.MeshStandardMaterial {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: theme ? 0.95 : 0.62, metalness: 0, envMapIntensity: theme ? 0.5 : 0.25 })
  const sky = theme?.sky
  const uniforms = {
    noise: { value: noiseTexture() },
    beam: { value: theme?.beam ?? 0 },
    blotch: { value: new THREE.Color(theme?.verge[2] ?? 0) },
    skyTop: { value: new THREE.Color(sky?.top ?? 0) }, skyHorizon: { value: new THREE.Color(sky?.horizon ?? 0) },
    sunColor: { value: new THREE.Color(...(sky?.sun ?? [0, 0, 0])) }, sunDir: { value: new THREE.Vector3(...(sky?.sunDir ?? [0, 1, 0])).normalize() },
    crust: { value: +(theme?.ground.salt !== undefined) },
  }
  m.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, lights.uniforms, own, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 floorLook; attribute float pattern; varying vec4 vLook; varying vec3 vWorld; flat varying float vPattern;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = floorLook; vPattern = pattern; vWorld = (modelMatrix * vec4(position, 1.)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec4 vLook; varying vec3 vWorld; flat varying float vPattern;
uniform sampler2D carReflection, noise; uniform vec2 resolution, heading; uniform float mirrorOn, glow, time, beam, crust; uniform vec3 car, blotch, skyTop, skyHorizon, sunColor, sunDir;
${LAMP_GLSL}
bool is(float id) { return abs(vPattern - id) < .5; }
float fhash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(fhash(i), fhash(i+vec2(1,0)), f.x), mix(fhash(i+vec2(0,1)), fhash(i+vec2(1,1)), f.x), f.y); }`)
      .replace('#include <color_fragment>', theme ? `#include <color_fragment>
  {
    float az = abs(vWorld.z), px = fwidth(vWorld.x), pz = fwidth(vWorld.z);
    float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.5).toFixed(2)}, az);
    vec4 wide = texture2D(noise, vWorld.xz * .013), mid = texture2D(noise, vWorld.xz * .12), fine = texture2D(noise, vWorld.xz * .55);
    vec3 c = diffuseColor.rgb;
    c = mix(c, blotch, (1. - road) * smoothstep(.42, .62, wide.r + (mid.r - .5) * .3) * .8);
    float natural = is(0.) ? 1. : 1. - road;
    c *= mix(1., .52 + .5 * mid.r + .42 * fine.r + .18 * fine.b, natural);
    // Tuproq yo'ldagi ikki g'ildirak izi.
    float rut = exp(-pow((az - .78 + (mid.g - .5) * .25) * 3.4, 2.));
    if (is(0.)) c *= 1. - .3 * rut * road;
    if (road > 0.) {
      if (is(1.)) {
        c *= .82 + .34 * fine.b;
        c *= 1. - .22 * smoothstep(.5, .62, mid.r);
        float dash = (1. - smoothstep(.055, .055 + pz, az)) * step(fract(vWorld.x / 6.), .4);
        c = mix(c, vec3(.62, .6, .54), dash * .85);
      } else if (is(2.)) {
        float at = vWorld.x / .36, id = floor(at), f = abs(fract(at) - .5);
        c *= .62 + .62 * fhash(vec2(id, 4.)) + .22 * (texture2D(noise, vec2(id * .31, vWorld.z * .5)).b - .5);
        c *= 1. - .85 * smoothstep(.44 - px * 1.4, .47, f) * min(1., .05 / px);
      } else if (is(3.)) {
        vec2 g = vec2(vWorld.x + vWorld.z, vWorld.x - vWorld.z) * 3.2;
        float tread = max(smoothstep(.34, .46, abs(fract(g.x) - .5)) * step(.5, fract(g.y * .5)), smoothstep(.34, .46, abs(fract(g.y) - .5)) * step(.5, fract(g.x * .5)));
        c *= 1. + tread * .7 * clamp(1.4 - px * 14., 0., 1.);
        c *= 1. - .6 * smoothstep(2.93 - px, 2.97, abs(fract(vWorld.x / 6.) - .5) * 6.);
        c = mix(c, step(.5, fract((vWorld.x + vWorld.z) * .9)) * vec3(.62, .4, .04), smoothstep(${(ROAD - 0.36).toFixed(2)}, ${(ROAD - 0.33).toFixed(2)}, az) * .8);
      } else if (is(4.)) {
        float line = smoothstep(.09, .0, texture2D(noise, vWorld.xz * .05).a) + .5 * smoothstep(.07, .0, mid.a);
        c = mix(c * (.75 + .5 * mid.r), vec3(.55, .72, .86), clamp(line, 0., 1.) * .55);
      }
    }
    // Tuz qobig'i: ko'pburchak choklar yo'lda ham, atrofda ham bir xil davom etadi.
    if (crust > 0. && !(is(6.) && road > 0.)) c = mix(c, vec3(.9, .87, .85), smoothstep(.2, .02, texture2D(noise, vWorld.xz * .085).a) * .5) * (.93 + .1 * fine.b);
    diffuseColor.rgb = c;
  }` : '#include <color_fragment>')
      .replace('#include <opaque_fragment>', `
  {
    float gloss = vLook.x;               // 1 — jilolangan yoki ho'l, 0 — tuproq
    float az = abs(vWorld.z);
    float road = 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.06).toFixed(2)}, az);
    ${theme ? '' : `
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
      float ahead = dot(rel, heading), off = dot(rel, vec2(-heading.y, heading.x)) + .25;
      float wide = .55 + max(ahead, 0.) * .17;
      float cone = smoothstep(1.6, 3.6, ahead) * exp(-max(ahead, 0.) * .062) * exp(-off * off / (wide * wide)) * exp(-az * az / (wide * wide * 5.));
      outgoingLight += (diffuseColor.rgb + .012) * vec3(1., .93, .79) * cone * beam * 3.4;
    }
    // Studiya chiroqlarining yoyilgan aksi.
    vec3 view = normalize(vWorld - cameraPosition);
    vec3 n = normalize(vec3(-dFdx(vWorld.y) / max(abs(dFdx(vWorld.x)), 1e-4) * sign(dFdx(vWorld.x)), 1., 0.));
    ${theme ? `
    vec2 bob = (texture2D(noise, vWorld.xz * .21 + time * vec2(.021, .013)).rg + texture2D(noise, vWorld.xz * .47 - time * vec2(.017, .024)).gr - 1.);
    float ripple = is(6.) ? .1 : is(1.) ? .035 : .015;
    n = normalize(n + vec3(bob.x, 0., bob.y) * ripple * road);` : ''}
    float fres = .04 + .96 * pow(1. - clamp(-dot(view, n), 0., 1.), 5.);
    vec3 bounce = mirrorRay(view, n);
    vec2 hit = stripReflection(vWorld, bounce, .5, 1.2);
    outgoingLight += vec3(1., .985, .96) * (hit.x * .5 + hit.y * .3) * fres * (gloss * road * .3 + ${theme ? '0.' : '.012'});
    ${theme ? `
    if (gloss * road > .05) {
      float puddle = is(6.) ? 1. : is(1.) ? .3 + .7 * smoothstep(.4, .58, texture2D(noise, vWorld.xz * .05).r) : .7;
      vec3 up = mix(skyHorizon, skyTop, 1. - exp(-max(bounce.y, 0.) * 5.5));
      float glint = max(dot(bounce, sunDir), 0.);
      up += sunColor * (pow(glint, 14.) * .3 + pow(glint, 420.) * (is(6.) || is(4.) ? 5. : 1.));
      outgoingLight = mix(outgoingLight, up, clamp(fres * (is(6.) ? 2.6 : 1.5) + (is(6.) ? .16 : 0.), 0., .92) * gloss * road * puddle);
    }` : ''}
    // Pol ostidagi ikkinchi kamera: uzoqlashgan sari xiralashgan mashina aksi.
    if (mirrorOn > 0. && road > 0.) {
      vec2 uv = gl_FragCoord.xy / resolution;
      float away = max(0., vWorld.z - .4);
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
  #include <opaque_fragment>`)
      .replace('void main() {', 'vec3 mirrorRay(vec3 v, vec3 n){ return v - 2. * dot(v, n) * n; }\nvoid main() {')
  }
  m.customProgramCacheKey = () => (theme ? 'map-ground' : 'studio-floor')
  return m
}
