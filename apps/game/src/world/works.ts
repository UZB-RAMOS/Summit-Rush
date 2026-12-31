import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { noiseTexture } from './noise.ts'
import { SKIN } from './skin.ts'

/** Zavod idishlari turi: kolonna, neft ombori, mo'ri, shar idish. */
export const enum Can { Column, Tank, Stack, Sphere }

/** Temir idishlar: choklar, zang izlari, narvon, chiroq qatorlari. Shakli oddiy silindr yoki shar, qolganini shader chizadi. */
export function steelMaterial(night: { value: number }, day: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, day, noise: { value: noiseTexture() }, white: SKIN.white, wet: SKIN.wet })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 own; flat varying vec4 vOwn; flat varying vec2 vBig; varying vec3 vLocal; varying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOwn = own; vLocal = position; vUp = normal.y; vBig = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz));')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        flat varying vec4 vOwn; flat varying vec2 vBig; varying vec3 vLocal; varying float vUp; uniform sampler2D noise; uniform float night, day, white, wet; vec3 lamp_ = vec3(0.);
        float sh(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float seed = vOwn.x, kind = vOwn.y, sunk = vOwn.z, R = vBig.x;
        float a = atan(vLocal.z, vLocal.x), u = a * R, high = kind > 2.5 ? 2. * vBig.y : vBig.y - sunk, v = kind > 2.5 ? (vLocal.y + 1.) * vBig.y : (vLocal.y + .5) * vBig.y - sunk;
        float pu = fwidth(vLocal.x) * R + fwidth(vLocal.z) * R, pv = fwidth(v), px = max(pu, pv), near = clamp(1.4 - px * 5., 0., 1.);
        vec3 c = diffuseColor.rgb;
        // Shar idishda dog'lar qutbga yig'ilib qolmaydi: naqsh uch tomondan tushadi.
        vec2 flat_ = kind > 2.5 ? (abs(vLocal.x) > abs(vLocal.z) ? vLocal.zy : vLocal.xy) * R : vec2(u, v);
        vec4 n = texture2D(noise, flat_ * .05 + seed), f = texture2D(noise, flat_ * .33 + seed);
        c *= (.5 + .3 * n.r + .26 * f.g) * .9;
        // Zang choklardan pastga oqib tushgan.
        float rust = smoothstep(.5, .8, texture2D(noise, vec2(flat_.x * .42 + seed * 3., v * .03)).r * .7 + n.g * .4);
        c = mix(c, vec3(.17, .07, .03), rust * (kind > 2.5 ? .12 : kind > 1.5 ? .35 : .6));
        if (kind < .5) {
          // Kolonna: yaltiroq qoplama belbog'lari, har 5 metrda maydoncha va chiroqlari.
          c *= 1. - .4 * near * smoothstep(.46, .5, abs(fract(v / 1.15) - .5));
          float y = mod(v, 5.2), rail = max(step(abs(y - .95), .04), step(abs(y - .5), .03)) * near;
          c = mix(c, vec3(.55, .42, .06), rail * .8);
          float at = (fract(u / 1.9 + seed) - .5) * 1.9, d = length(vec2(at, y - 2.6)); bool warm = sh(vec2(floor(v / 5.2), seed * 7.)) > .4;
          vec3 tone = warm ? vec3(1., .66, .3) : vec3(.62, .88, 1.);
          lamp_ += tone * (smoothstep(.13 + px, .1, d) * 3.2 + (c + .01) * exp(-d * 1.05) * 1.7) * night * step(v, high - .6);
          // Narvon.
          float l = abs(a - 1.1) * R; c = mix(c, vec3(.05), near * step(l, .3) * max(step(.24, l), step(.7, fract(v / .3))));
        } else if (kind < 1.5) {
          // Neft ombori: payvand choklari, aylanma zina, tepasida to'siq.
          vec2 w = vec2(u / 3.2 + .5 * mod(floor(v / 1.8), 2.), v / 1.8); c *= 1. - .38 * near * max(smoothstep(.485, .5, abs(fract(w.x) - .5)), smoothstep(.475, .5, abs(fract(w.y) - .5)));
          float climb = fract((a / 6.2832 + .5) * 1. - v / high * .55 + seed), step_ = abs(climb - .5) * 6.2832 * R;
          c = mix(c, vec3(.06, .055, .05), near * step(step_, .55) * .85); c = mix(c, vec3(.6, .46, .08), near * step(abs(step_ - .55), .05));
          c = mix(c, vec3(.5, .08, .05), smoothstep(high - 1.5 - pv, high - 1.5, v) * smoothstep(high - .9 + pv, high - .9, v));
          float at = (fract(u / 5. + seed) - .5) * 5., d = length(vec2(at, v - high + .3));
          lamp_ += vec3(1., .7, .36) * (smoothstep(.16 + px, .12, d) * 3. + (c + .02) * exp(-length(vec2(at * .7, max(high - .3 - v, 0.) * .42)) * 1.1) * 1.5) * night;
        } else if (kind < 2.5) {
          // Mo'ri: qizil-oq belbog'lar, uchida qizil chiroqlar.
          float band = step(.5, fract((high - v) / 5.6)); c = mix(c * vec3(.95, .93, .9), c * vec3(.85, .14, .09), 1. - band);
          float at = (fract(u / (R * 1.5708)) - .5) * R * 1.5708, d = min(length(vec2(at, v - high + .8)), length(vec2(at, v - high * .55)));
          lamp_ += vec3(1., .1, .05) * (smoothstep(.16 + px, .1, d) * 4. + exp(-d * 2.4) * .5) * mix(.25, 1., night);
        } else {
          // Shar idish: meridian choklari, beli atrofida maydoncha.
          c *= 1. - .3 * near * smoothstep(.485, .5, abs(fract(a / 6.2832 * 12.) - .5)); c = mix(c, vec3(.5, .4, .08), step(abs(v - high * .5), .09) * near);
          float at = (fract(u / 3. + seed) - .5) * 3., d = length(vec2(at, v - high * .5 - .35));
          lamp_ += vec3(1., .72, .4) * (smoothstep(.14 + px, .1, d) * 3. + (c + .01) * exp(-d * 1.) * 1.3) * night;
        }
        // Pastdan projektor nuri, yonidan osmon shu'lasi.
        lamp_ += (c + .01) * vec3(1., .56, .26) * night * (.09 + .42 * exp(-max(v, 0.) * .24));
        c *= mix(1., 1.75, day) * (1. - .2 * wet);
        diffuseColor.rgb = mix(c, vec3(.78, .83, .91), white * .85 * smoothstep(.25, .75, vUp));
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lamp_;')
  }
  m.customProgramCacheKey = () => 'street-steel'
  return m
}

/** Tayanch o'qining balandligi. */
const PIVOT = 3.4
/** Vertex shaderga qo'shiladi: to'sin o'q atrofida asta tebranadi. */
export const NOD = { pars: '', code: `
  { float a_ = .17 * sin(nod * .95 + instanceMatrix[3].x * .7 + instanceMatrix[3].z), c_ = cos(a_), s_ = sin(a_); vec2 q_ = transformed.xy - vec2(0., ${PIVOT.toFixed(1)}); transformed.xy = vec2(q_.x * c_ - q_.y * s_, q_.x * s_ + q_.y * c_ + ${PIVOT.toFixed(1)}); }` }

/** Neft chayqagichi: turg'un asosi va tebranadigan to'sini. */
export function pumpjack(): { base: THREE.BufferGeometry; beam: THREE.BufferGeometry } {
  const box = (w: number, h: number, d: number, x: number, y: number, z = 0, turn = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(turn).translate(x, y, z)
  const leg = (x: number, z: number) => {
    const way = new THREE.Vector3(-x, PIVOT, -z * 0.8)
    return new THREE.BoxGeometry(0.16, way.length(), 0.16).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(x / 2, PIVOT / 2, z * 0.6)
  }
  const wheel = (r: number, d: number, x: number, y: number, z: number) => new THREE.CylinderGeometry(r, r, d, 18).rotateX(Math.PI / 2).translate(x, y, z)
  const base = mergeGeometries([
    box(6.2, 0.24, 1.8, -0.2, 0.1), leg(1, 0.75), leg(1, -0.75), leg(-0.9, 0.75), leg(-0.9, -0.75), box(0.9, 0.12, 0.9, 0.05, 1.7), box(1.25, 1.1, 0.9, -2.2, 0.78), box(0.8, 0.7, 0.7, -3, 0.56),
    wheel(0.62, 0.16, -2.2, 1.45, 0.62), wheel(0.62, 0.16, -2.2, 1.45, -0.62), wheel(0.22, 1.1, 0, PIVOT, 0),
    new THREE.CylinderGeometry(0.16, 0.2, 1.15, 10).translate(2.86, 0.55, 0), box(0.7, 0.12, 0.16, 2.86, 0.85), new THREE.CylinderGeometry(0.03, 0.03, 1.6, 6).translate(2.86, 1.9, 0),
  ])
  const beam = mergeGeometries([
    box(5.3, 0.38, 0.3, 0.05, PIVOT + 0.16), box(0.34, 1.7, 0.36, 2.72, PIVOT - 0.2, 0, 0.12), box(0.3, 1.1, 0.34, 2.5, PIVOT - 0.02, 0, 0.42),
    box(0.1, 2, 0.1, -2.3, PIVOT - 0.95, 0.5), box(0.1, 2, 0.1, -2.3, PIVOT - 0.95, -0.5), box(0.16, 0.16, 1.2, -2.3, PIVOT + 0.02),
  ])
  return { base, beam }
}
