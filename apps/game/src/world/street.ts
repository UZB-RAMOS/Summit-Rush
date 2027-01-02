import { GLOW } from './glow.ts'
import { built } from './blender.ts'
import type { Track } from '@sr/sim'
import * as THREE from 'three'
import type { Look } from './climate.ts'
import { ghostMaterial } from './ghost.ts'
import { ROAD } from './ground.ts'
import { arches, Fittings, FLOOR, SHOP, type Spot } from './houses.ts'
import { hash, noiseTexture } from './noise.ts'
import { MID } from './orchard.ts'
import { box, join, pole, type Paint } from './shapes.ts'
import { SKIN } from './skin.ts'
import { Mode, STYLES, type Style } from './styles.ts'
import { bank, bankMaterial, gondola, pillow, RIDE } from './winter.ts'
import { Can, NOD, pumpjack, steelMaterial } from './works.ts'

const { clamp } = THREE.MathUtils
/** Ko'cha bo'lagining uzunligi. */
const LONG = 60
/** Binolar yuzi yo'l chetidan shuncha narida; trotuar shu oraliqda. */
const FRONT = ROAD + 7.6
/** Bino tagi yerdan shuncha chuqurga kiradi: qiyalikda poydevor ochilib qolmaydi. */
const ROOT = 5

// ——— Yozuvlar: hammasi oddiy so'z, hech qaysi haqiqiy do'kon nomi yo'q.
const TALL = ['OSHXONA', 'DORIXONA', 'GULLAR', 'CHOYXONA', 'KITOBLAR', 'NONVOY', 'MEBEL', 'SOMSA', 'KABOB', 'MUSIQA', 'OPTIKA', 'KIYIM', 'SOATLAR', 'GILAM', 'KINO', 'TEXNIKA']
const WIDE = ['OSHXONA', 'SHIRINLIKLAR', 'DORIXONA 24', 'SARTAROSHXONA', 'GULLAR', 'POYABZAL', 'MEVA-SABZAVOT', 'QAHVAXONA', 'KITOB OLAMI', 'MILLIY TAOMLAR', 'ATELYE', 'ZARGARLIK', 'OYNA VA ESHIK', 'BOLALAR DUNYOSI', 'NON VA SUT', 'USTAXONA']
/** Eski shahar va bozorga mos so'zlar. */
const OLD = new Set(['OSHXONA', 'CHOYXONA', 'KITOBLAR', 'NONVOY', 'SOMSA', 'KABOB', 'GILAM', 'GULLAR', 'SHIRINLIKLAR', 'MEVA-SABZAVOT', 'MILLIY TAOMLAR', 'ZARGARLIK', 'NON VA SUT', 'USTAXONA'])

type Rect = [x: number, y: number, w: number, h: number]
interface Letters { map: THREE.Texture; tall: Rect[]; wide: Rect[] }

/**
 * Hamma yozuv bitta rasmda. Rang yo'q, faqat qatlamlar: qizil — harf, yashil — hoshiya, ko'k — atrofga taralgan nur.
 * Rangi va turi har lavhaning o'zida, shuning uchun bitta rasmdan yuzlab har xil lavha chiqadi.
 */
function letters(size: number): Letters {
  // Sinovda (brauzersiz) rasm chizilmaydi, faqat joylashuv hisoblanadi.
  const c = typeof document === 'undefined' ? null : document.createElement('canvas')
  if (c) c.width = c.height = size
  const g = c?.getContext('2d') ?? (new Proxy({}, { get: () => () => {}, set: () => true }) as CanvasRenderingContext2D)
  const k = size / 2048
  g.fillStyle = '#000'
  g.fillRect(0, 0, size, size)
  g.globalCompositeOperation = 'lighter'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  // Xira nur har safar butun rasm bo'ylab hisoblanib, videokartani soniyalab band qilardi: endi faqat lavhaning o'z joyida.
  const within = (x: number, y: number, w: number, h: number, draw: () => void) => {
    g.save()
    g.beginPath()
    g.rect(x * k, y * k, w * k, h * k)
    g.clip()
    draw()
    g.restore()
  }
  const write = (text: string, x: number, y: number, px: number, wide: number) => {
    g.font = `800 ${px * k}px "Roboto Condensed", "Bahnschrift", "Arial Narrow", Arial, sans-serif`
    g.shadowColor = '#00f'
    g.shadowBlur = 26 * k
    g.fillStyle = '#f00'
    for (let i = 0; i < 2; i++) g.fillText(text, x * k, y * k, wide * k)
    g.shadowBlur = 0
  }
  const frame = (x: number, y: number, w: number, h: number) => {
    g.shadowColor = '#00f'
    g.shadowBlur = 16 * k
    g.strokeStyle = '#0f0'
    g.lineWidth = 7 * k
    g.beginPath()
    g.roundRect((x + 10) * k, (y + 10) * k, (w - 20) * k, (h - 20) * k, 14 * k)
    g.stroke()
    g.shadowBlur = 0
  }
  const uv = (x: number, y: number, w: number, h: number): Rect => [x / 2048, 1 - (y + h) / 2048, w / 2048, h / 2048]
  const tall: Rect[] = []
  let [col, down] = [0, 0]
  for (const word of TALL) {
    const h = word.length * 112 + 44
    if (down + h > 2048) { col++; down = 0 }
    const x = col * 146
    const top = down
    within(x, top, 140, h, () => {
      frame(x, top, 140, h)
      ;[...word].forEach((ch, i) => write(ch, x + 70, top + 80 + i * 112, 116, 96))
    })
    tall.push(uv(x, down, 140, h))
    down += h + 8
  }
  const left = (col + 1) * 146 + 6
  const wide = WIDE.map((word, i): Rect => {
    const w = 2048 - left
    within(left, i * 128, w, 122, () => {
      frame(left, i * 128, w, 122)
      write(word, left + w / 2, i * 128 + 64, 92, w - 60)
    })
    return uv(left, i * 128, w, 122)
  })
  const map = c ? new THREE.CanvasTexture(c) : new THREE.Texture()
  map.anisotropy = 8
  return { map, tall, wide }
}

/** Yonma-yon do'konlarda bir xil yozuv takrorlanmaydi. */
function fresh(list: Rect[], at: number, lately: Rect[]): Rect {
  let i = (at * list.length) | 0
  while (lately.includes(list[i])) i = (i + 1) % list.length
  lately.push(list[i])
  if (lately.length > Math.min(6, list.length - 1)) lately.shift()
  return list[i]
}

const H2 = `float h2(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }`

const TILES = /* glsl */ `
// Koshin: sakkiz qirrali yulduzlar, lojuvard va feruza.
        vec3 tiles(vec2 p){
          vec2 c = fract(p) - .5, a = abs(c); float one = max(a.x, a.y), two = (a.x + a.y) * .7071, star = max(min(one, two) * 1.0, .0), id = h2(floor(p));
          float e = fwidth(p.x) + .01;
          vec3 k = mix(vec3(.02, .07, .24), vec3(.03, .3, .38), step(.5, id) * .5 + .15);
          k = mix(k, vec3(.02, .42, .46), smoothstep(.34 + e, .34 - e, star));
          k = mix(k, vec3(.75, .7, .56), smoothstep(.24 + e, .24 - e, star));
          k = mix(k, vec3(.02, .1, .34), smoothstep(.17 + e, .17 - e, star));
          return mix(k, vec3(.04, .2, .3), smoothstep(.25, 1.2, e * 2.));
        }`

/** Bino yuzi: g'isht yoki suvoq, qavatlar, oynalar ichi, birinchi qavatda ichi ko'rinib turgan do'kon. */
function facadeMaterial(night: { value: number }, day: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, day, noise: { value: noiseTexture() }, white: SKIN.white, wet: SKIN.wet })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec4 own, sign, tint; varying vec3 vSpot, vFace, vAt; flat varying vec3 vSize; flat varying vec4 vOwn, vSign, vTint;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSize = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        vSpot = position * vSize; vFace = normal; vOwn = own; vSign = sign; vTint = tint; vAt = (modelMatrix * instanceMatrix * vec4(position, 1.)).xyz;`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vSpot, vFace, vAt; flat varying vec3 vSize; flat varying vec4 vOwn, vSign, vTint; uniform sampler2D noise; uniform float night, day, white, wet; vec3 lamp_ = vec3(0.);
        ${H2}
        float band(float x, float a, float b, float w){ return smoothstep(a - w, a + w, x) * (1. - smoothstep(b - w, b + w, x)); }
        // Do'kon ichi: qarash chizig'i xonaning qaysi devoriga borib tegishi topiladi. Haqiqiy hajm, bitta ham qo'shimcha uchburchaksiz.
        vec3 inside(vec2 at, vec2 room, float deep, vec3 look, float id){
          vec3 t = vec3((look.x > 0. ? room.x - at.x : at.x) / max(abs(look.x), 1e-4), (look.y > 0. ? room.y - at.y : at.y) / max(abs(look.y), 1e-4), deep / max(look.z, 1e-4));
          float l = min(t.x, min(t.y, t.z)); vec3 hit = vec3(at, 0.) + look * l;
          vec3 warm = mix(vec3(1., .74, .42), mix(vec3(.72, .9, 1.), vec3(1., .86, .74), step(.5, fract(id * 7.3))), step(.42, fract(id * 3.7)));
          vec3 c;
          if (l == t.y) {
            float tube = band(fract(hit.x / 1.7), .34, .66, .04) * band(fract(hit.z / 2.1), .1, .9, .03);
            c = look.y > 0. ? warm * (.2 + 2.6 * tube) : warm * (.09 + .07 * step(.5, fract(floor(hit.x / .6) * .5 + floor(hit.z / .6) * .5)));
          } else {
            vec2 w = l == t.z ? hit.xy : vec2(hit.z + 9., hit.y);
            float kind = fract(id * 5.7), up = smoothstep(0., room.y, hit.y);
            if (l != t.z && kind >= .36) c = mix(warm, vec3(.8, .5, .3), .5) * (.16 + .42 * up) * (.85 + .3 * step(.5, fract(w.x / .8)));
            else if (kind < .36) {
              // Tokchalar: idish, quti, non, kitob.
              float rack = mix(.42, .62, fract(id * 9.1));
              vec2 shelf = vec2(w.x / mix(.13, .36, fract(id * 6.3)) + floor(w.y / rack) * .37, w.y / rack), cell = floor(shelf), f = fract(shelf);
              float tall = .45 + .45 * h2(cell + id * 31.), lit = .22 + .55 * smoothstep(.3, 1., f.y) * (.5 + .5 * up);
              vec3 goods = mix(vec3(.95, .42, .25), mix(vec3(.3, .6, .85), vec3(.92, .84, .5), h2(cell + 5.)), h2(cell + id * 17.));
              float item = step(f.y, tall) * band(f.x, .1, .9, .04) * step(.16, h2(cell + 9.)) * step(.3, w.y) * step(w.y, room.y * .72);
              c = mix(warm * warm * lit * .62, goods * warm * (.16 + .5 * h2(cell + 2.)) * (.7 + .5 * lit), item) * (1. - .6 * step(.9, f.y) * step(w.y, room.y * .74));
            } else if (kind < .66) {
              // Kiyimlar: ilgakda osilgan ko'ylaklar, tepasida yorug' devor.
              float at_ = w.x / .19, cell = floor(at_), f = fract(at_) - .5, cut = .55 + .5 * h2(vec2(cell, id * 7.));
              vec3 dye = mix(vec3(.75, .16, .2), mix(vec3(.16, .3, .6), vec3(.86, .8, .7), h2(vec2(cell, 3.))), h2(vec2(cell, id * 11.)));
              c = warm * (.2 + .5 * up);
              c = mix(c, dye * warm * (.34 + .3 * cos(f * 9.)), band(w.y, 1.75 - cut, 1.75, .02) * step(abs(f), .4));
              c = mix(c, vec3(.06), band(w.y, 1.76, 1.8, .01));
            } else {
              // Oshxona: yog'och devor, osma chiroqlar, stollar soyasi.
              float lamp = length((vec2(fract(w.x / 1.25) - .5, 0.) * 1.25 + vec2(0., w.y - 2.05)));
              c = vec3(.5, .27, .13) * (.35 + .3 * up) * (.8 + .3 * step(.5, fract(w.x / .32)));
              c += vec3(1., .66, .3) * (1.6 * smoothstep(.17, .1, lamp) + .5 * exp(-lamp * 2.2));
              c *= 1. - .85 * band(w.y, .0, .74, .02) * step(.25, fract(w.x / 1.5));
            }
            // Shiftdan tushgan yorug'lik.
            c += warm * .4 * exp(-pow((hit.y - room.y * .94) * 2.6, 2.));
            c *= .62 + .5 * h2(vec2(floor(w.x / 1.9), id * 9.));
          }
          // Peshtaxta va odam soyasi.
          float who = h2(vec2(id, 4.)) * room.x;
          vec2 q = vec2(at.x + look.x / look.z * 2.2 - who, at.y + look.y / look.z * 2.2);
          float man = max(1. - smoothstep(.13, .17, length((q - vec2(0., 1.58)) * vec2(1., .85))), band(q.x, -.23, .23, .03) * step(q.y, 1.38) * step(0., q.y));
          return mix(c, vec3(.03, .025, .03), man * step(.45, h2(vec2(id, 8.))) * .9) * exp(-hit.z * .05);
        }
        ${TILES}
        // Sex ichi: temir ustunlar, shiftda uzun chiroqlar, to'rda pech yoki turbina.
        vec3 hall(vec2 at, vec3 look, float id){
          vec2 room = vec2(5., 4.7); float deep = 13.;
          vec3 t = vec3((look.x > 0. ? room.x + 3. - at.x : at.x + 3.) / max(abs(look.x), 1e-4), (look.y > 0. ? 6.4 - at.y : at.y) / max(abs(look.y), 1e-4), deep / max(look.z, 1e-4));
          float l = min(t.x, min(t.y, t.z)); vec3 hit = vec3(at, 0.) + look * l;
          bool cold = fract(id * 3.7) > .55; vec3 lamp = cold ? vec3(.62, .86, 1.) : vec3(1., .7, .38), c;
          if (l == t.y) { float tube = band(fract(hit.x / 2.6), .4, .6, .03) * band(fract(hit.z / 3.4), .12, .88, .02); c = look.y > 0. ? lamp * (.05 + 2.8 * tube) + vec3(.02) * step(.9, fract(hit.z / 1.7)) : lamp * (.1 + .22 * band(fract(hit.x / 2.6), .3, .7, .2)) * (.7 + .3 * step(.5, fract(hit.z * .5))); }
          else {
            vec2 w = l == t.z ? hit.xy : vec2(hit.z + 9., hit.y); float up = smoothstep(0., 6., hit.y);
            c = lamp * (.1 + .3 * up) * (.8 + .2 * step(.5, fract(w.x / .5)));
            c *= 1. - .75 * step(.86, fract(w.x / 3.3)); c *= 1. - .6 * band(w.y, 3.1, 3.35, .02);
            if (l == t.z) {
              float at_ = w.x - 2.5 - 1.2 * sin(id * 40.);
              if (fract(id * 9.1) > .5) { // pech og'zi
                float d = length(vec2(at_, max(w.y - 1.5, 0.) * 1.1)); c = mix(c, vec3(.05, .04, .035), step(abs(at_), 2.) * step(w.y, 3.6));
                c += vec3(2.4, .85, .18) * smoothstep(1.02, .9, d) + vec3(1., .32, .06) * exp(-max(d - 1., 0.) * 1.5) * .8;
              } else { // yotgan katta silindr
                float r = abs(w.y - 1.7) / 1.35; if (r < 1. && abs(at_) < 2.6) c = lamp * (.12 + .5 * pow(max(0., 1. - abs(w.y - 2.25) / 1.1), 2.)) * (1. - .5 * step(.92, fract(at_ / .9))) * mix(vec3(1.), vec3(.5, .8, .75), .6);
              }
            }
          }
          float who = h2(vec2(id, 4.)) * room.x; vec2 q = vec2(at.x + look.x / look.z * 3. - who, at.y + look.y / look.z * 3.);
          float man = max(1. - smoothstep(.13, .17, length((q - vec2(0., 1.58)) * vec2(1., .85))), band(q.x, -.23, .23, .03) * step(q.y, 1.38) * step(0., q.y));
          return mix(c, vec3(.03, .025, .03), man * step(.4, h2(vec2(id, 8.))) * .9);
        }
        vec3 elsewhere(vec3 wall, float u, float v, float wide, float high, float seed, bool front, float mode, float extra){
          float pu = fwidth(u), pv = fwidth(v), px = max(pu, pv);
          vec4 n = texture2D(noise, vec2(u, v) * .043 + seed), fine = texture2D(noise, vec2(u, v) * .31 + seed);
          vec3 look = normalize(vAt - cameraPosition); look.z = abs(look.z);
          wall *= .7 + .34 * n.r + .26 * fine.g;
          if (mode < 1.5 && extra > 1.5 && front) {
            // Katta peshtoq: koshinkor ramka, ichkariga kirgan baland ravoq, tagida yog'och eshik.
            float x = u - wide * .5, aw = wide * .5 - 2.7, spring = high * .43, R = aw * 1.5;
            float top_ = spring + sqrt(max(0., R * R - pow(abs(x) + R - aw, 2.))), d = min(aw - abs(x), (top_ - v) * .8), hole = smoothstep(-px, px, d) * step(0., v);
            float frame = max(step(wide * .5 - 1.35, abs(x)), step(high - 1.5, v)), rope = max(band(abs(x), aw + .5, aw + .85, pu), band(v, high - 2.3, high - 1.95, pv));
            wall = mix(tiles(vec2(x, v) / 1.15), tiles(vec2(x + v, x - v) / .9), step(.5, frame));
            wall = mix(wall, vec3(.62, .5, .24), rope * .9);
            wall = mix(wall, vec3(.66, .55, .3), smoothstep(-.34 - px, -.34 + px, d) * (1. - hole) * step(0., v));
            if (hole > 0.) {
              vec2 at = vec2(x + aw, v); float tx = (look.x > 0. ? 2. * aw - at.x : at.x) / max(abs(look.x), 1e-4), tz = 4.4 / max(look.z, 1e-4), t = min(tx, tz);
              vec2 p = tz < tx ? vec2(at.x + look.x * tz - aw, at.y + look.y * tz) : vec2(look.z * tx, at.y + look.y * tx);
              vec3 c = vec3(.5, .36, .2) * (.8 + .3 * n.r) * (1. - .3 * smoothstep(.4, .5, abs(fract(p.y / .24) - .5)));
              float dy = 2.7 + sqrt(max(0., 7.3 - pow(abs(p.x) + 1.1, 2.))), door = tz < tx ? step(abs(p.x), 1.6) * step(p.y, dy) : 0., rim = tz < tx ? step(abs(p.x), 1.95) * step(p.y, dy + .4) * (1. - door) : 0.;
              c = mix(c, tiles(p / .8), max(step(p.y, 1.5), max(band(p.y, 5.6, 6.6, pv), rim)));
              // Tepasida muqarnas: qator-qator mayda ravoqchalar.
              vec2 m = vec2(p.x / .8 + mod(floor(p.y / .7), 2.) * .5, p.y / .7), mf = fract(m) - .5;
              if (p.y > spring + .4) c = mix(c, vec3(.75, .62, .42) * (.45 + .9 * smoothstep(.5, .1, length(mf * vec2(1., .8)))), .85);
              c = mix(c, vec3(.13, .07, .035) * (.6 + .8 * step(.5, fract(p.x / .4)) * step(.3, fract(p.y / .7))), door);
              lamp_ += (c + .01) * vec3(1., .6, .28) * night * (2.3 * exp(-max(p.y, 0.) * .13) + .5) * hole;
              wall = mix(wall, c, hole);
            }
            lamp_ += (wall + .008) * vec3(1., .62, .32) * night * (1. - hole) * (1.5 * exp(-max(v, 0.) * .1) + .16);
          } else if (mode < 1.5) {
            // Eski shahar: pishiq g'isht, ravoqlar, koshin hoshiya, panjarali darichalar.
            vec2 b = vec2(u / .27 + mod(floor(v / .078), 2.) * .5, v / .078), be = abs(fract(b) - .5);
            float near = clamp(1.4 - px * 26., 0., 1.);
            wall *= 1. + near * ((h2(floor(b)) - .5) * .36 - .34 * max(smoothstep(.45, .5, be.x), smoothstep(.36, .5, be.y)));
            float bay = wide / max(1., floor(wide / 3.4 + .5)), id = floor(u / bay), x = (fract(u / bay) - .5) * bay;
            float up = v - ${SHOP.toFixed(2)}, lvl = up < 0. ? 0. : 1. + floor(up / ${FLOOR.toFixed(2)}), y = lvl < .5 ? v : fract(up / ${FLOOR.toFixed(2)}) * ${FLOOR.toFixed(2)};
            bool ground = lvl < .5;
            float aw = ground ? bay * .5 - .46 : .58, spring = ground ? 1.75 : 1.3, lo = ground ? 0. : .5, R = aw * 1.5;
            float top_ = spring + sqrt(max(0., R * R - pow(abs(x) + R - aw, 2.))), d = min(aw - abs(x), (top_ - y) * .8);
            bool body = v > 0. && v < high - 1.15 && !(lvl > .5 && lvl * ${FLOOR.toFixed(2)} > high - ${SHOP.toFixed(2)} - .4);
            float hole = body ? smoothstep(-px, px, d) * step(lo, y) : 0., rim = body ? smoothstep(-.17 - px, -.17 + px, d) * step(lo - .1, y) * (1. - hole) : 0.;
            // Koshin: qavat oralig'i, peshtoq va bosh ravoq atrofi.
            float belt = max(band(v, ${(SHOP - 0.34).toFixed(2)}, ${(SHOP + 0.06).toFixed(2)}, pv), band(v, high - .95, high - .35, pv));
            if (extra > .5 && ground && front) belt = max(belt, step(1.2, v));
            wall = mix(wall, tiles(vec2(u, v) / (extra > .5 && ground ? .62 : .4)), belt * step(0., v));
            wall = mix(wall, wall * 1.45 + .03, rim);
            float r1 = h2(vec2(id, lvl) + seed * 91.), open_ = ground ? step(.14, r1) : step(.3, r1);
            if (hole > 0.) {
              vec3 c = vec3(.02);
              if (ground && front) { if (open_ > .5) { c = inside(vec2(x + aw, y), vec2(aw * 2., 3.7), 4.2, look, r1 + seed); c = dot(c, vec3(.35, .5, .15)) * vec3(1.32, .82, .42) * .55 + c * vec3(1.05, .78, .55) * .5; lamp_ += c * hole * mix(.14, 1.2, night); } wall = mix(wall, vec3(.09, .055, .03) * (.6 + .5 * step(.5, fract(x / .28))), hole); }
              else {
                vec2 g = vec2(x + y, x - y) / .3, ge = abs(fract(g) - .5); float bars = max(smoothstep(.3, .42, ge.x), smoothstep(.3, .42, ge.y));
                bars = mix(bars, .5, clamp(px * 9. - .3, 0., 1.));
                lamp_ += vec3(1., .58, .24) * (.5 + .6 * r1) * (1. - bars) * hole * open_ * mix(.05, 1.15, night) * smoothstep(-.3, 1.6, y);
                wall = mix(wall, vec3(.13, .075, .04) * (.5 + bars), hole);
              }
            }
            // Ravoqlar orasidagi devor chiroqlari pastdan yuqoriga yoritadi.
            vec2 s = vec2(abs(abs(x) - bay * .5), max(v - 2.5, (2.5 - v) * 2.2));
            lamp_ += (wall + .01) * vec3(1., .56, .24) * night * (2.3 * exp(-length(s * vec2(2., .62))) * step(0., v) + .13 * exp(-max(v, 0.) * .2) + .05);
          } else if (mode < 2.5 || mode > 3.5) {
            // Yog'och tog' uyi yoki oqlangan qishloq uyi: tosh poydevor, darchalar, eshik.
            bool white_ = mode > 3.5;
            float foot = extra > .5 ? .06 : .75, bay = wide / max(1., floor(wide / 2.9)), id = floor(u / bay), x = (fract(u / bay) - .5) * bay, y = fract(max(v - foot, 0.) / 2.8) * 2.8, lvl = floor((v - foot) / 2.8);
            if (v < foot) { vec2 q = vec2(u / .52 + floor(v / .3) * .37, v / .3), e = abs(fract(q) - .5); wall = vec3(.3, .29, .28) * (.6 + .6 * h2(floor(q))) * (1. - .55 * max(smoothstep(.42, .5, e.x), smoothstep(.4, .5, e.y))); }
            else if (!white_) { float p = v / .21; wall *= (.78 + .44 * h2(vec2(floor(p), seed * 9.))) * (.86 + .3 * texture2D(noise, vec2(u * .06, floor(p) * .37 + seed)).g); wall *= 1. - .6 * smoothstep(.4, .5, abs(fract(p) - .5)) * clamp(1.4 - px * 8., 0., 1.); }
            else { wall *= 1. - .2 * smoothstep(.5, .75, texture2D(noise, vec2(u * .5, v * .03 + seed)).r); wall *= 1. - .3 * smoothstep(foot + .7, foot, v + n.g * .5); }
            bool door = front && lvl < .5 && id == floor(vSign.x + .5);
            float w = door ? .52 : .56, lo = door ? .0 : .85, hi = door ? 2.1 : 2.05;
            bool body = v > foot && (lvl + 1.) * 2.8 + foot < high + .6;
            float hole = body ? band(x, -w, w, pu) * band(y, lo, hi, pv) : 0., rim = body ? band(x, -w - .1, w + .1, pu) * band(y, lo - .1, hi + .1, pv) * (1. - hole) : 0.;
            float leaf = body && !door ? max(band(x, w + .1, w + .56, pu), band(x, -w - .56, -w - .1, pu)) * band(y, lo - .02, hi + .02, pv) : 0.;
            float hue = fract(seed * 5.9);
            vec3 dye = white_ ? (hue < .4 ? vec3(.07, .17, .28) : hue < .72 ? vec3(.085, .16, .1) : vec3(.26, .085, .045)) : mix(vec3(.28, .06, .04), vec3(.05, .17, .12), step(.5, fract(seed * 7.7)));
            wall = mix(wall, dye * (.7 + .4 * step(.5, fract(y / .13))), leaf);
            wall = mix(wall, white_ ? vec3(.5, .47, .41) : vec3(.62, .58, .5), rim);
            // Tom qanoti devorga soya soladi.
            wall *= 1. - .5 * smoothstep(high - 1.25, high - .1, v) * (front ? .55 : 1.);
            float r1 = h2(vec2(id, lvl) + seed * 91.), lit = step(r1, mix(.05, .82, night)), bar = max(band(x, -.03, .03, pu), max(band(y, lo + .37, lo + .41, pv), band(y, lo + .78, lo + .82, pv)));
            if (door) wall = mix(wall, vec3(.16, .085, .04) * (.7 + .4 * step(.5, fract(x / .17))), hole);
            else { lamp_ += vec3(1., .6, .27) * (.55 + .75 * r1) * lit * hole * (1. - bar) * (.45 + .75 * smoothstep(lo, hi, y)) * mix(.4, 1.15, night); wall = mix(wall, mix(vec3(.03, .04, .055), vec3(.3, .4, .5), day) * (1. - .7 * bar), hole); }
            // Eshik va tom osti chirog'i.
            lamp_ += (wall + .01) * vec3(1., .6, .3) * night * (.5 * exp(-abs(v - high) * .8) + .24 * exp(-max(v, 0.) * .3));
          } else {
            // Sex: g'adirli tunuka, ochiq darvoza, tepada yorug' oynalar qatori.
            float rib = u / .42; wall *= .74 + .4 * smoothstep(-.6, .6, sin(rib * 6.2832)) * clamp(1.5 - px * 5., 0., 1.) + .12;
            wall = mix(wall, vec3(.2, .085, .035), smoothstep(.52, .8, n.g * .6 + texture2D(noise, vec2(u * .35, v * .025 + seed)).r * .5) * .7);
            wall *= 1. - .4 * band(fract(v / 3.4) * 3.4, 0., .07, pv);
            float bay = wide / max(1., floor(wide / 8.5)), id = floor(u / bay), x = (fract(u / bay) - .5) * bay, r1 = h2(vec2(id, seed * 53.));
            float gate = front ? band(x, -2.5, 2.5, pu) * band(v, 0., 4.7, pv) : 0.;
            if (gate > 0.) {
              if (r1 > .36) {
                vec3 c = hall(vec2(x + 2.5, v), look, r1 + seed);
                lamp_ += c * gate * mix(.12, 1.1, night); wall = mix(wall, vec3(.02), gate);
              } else wall = mix(wall, vec3(.22, .2, .17) * (.7 + .45 * step(.5, fract(v / .34))), gate);
            }
            wall = mix(wall, mix(vec3(.05), vec3(.75, .5, .06), step(.5, fract((u + v) * 1.4))), front ? band(v, 4.72, 5., pv) * band(x, -2.8, 2.8, pu) : 0.);
            float strip = band(v, high - 2.3, high - 1.2, pv) * band(fract(u / 1.5), .06, .94, pu), on = step(.36, h2(vec2(floor(u / 1.5), seed * 71.)));
            lamp_ += mix(vec3(1., .62, .26), vec3(.8, .92, 1.), step(.8, r1)) * strip * on * mix(.04, .9, night) * (.7 + .4 * n.b);
            wall = mix(wall, vec3(.05, .055, .06), strip);
            vec2 s = vec2(abs(abs(x) - bay * .5), v - 5.4); lamp_ += (wall + .01) * vec3(1., .5, .2) * night * (1.5 * exp(-length(s * vec2(.9, .55))) + .16 * exp(-max(v, 0.) * .2) + .1);
          }
          return wall * mix(1., mode < 1.5 ? 1.55 : 1.9, day) * (1. - .22 * wet);
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      if (vOwn.y > .5) {
        if (vOwn.y > 1.5 && vOwn.z > .5 && vSpot.y < ${(ROOT - 0.1).toFixed(1)}) discard;
        float seed = vOwn.x, high = vSize.y - ${ROOT.toFixed(1)}, v = vSpot.y - ${ROOT.toFixed(1)};
        bool front = vFace.z * vOwn.w > .5, side = abs(vFace.x) > .5;
        float wide = side ? vSize.z : vSize.x, u = side ? vSpot.z + vSize.z * .5 : vSpot.x + vSize.x * .5;
        diffuseColor.rgb = abs(vFace.y) < .5 ? elsewhere(diffuseColor.rgb, u, v, wide, high, seed, front, vOwn.y, vOwn.z) : diffuseColor.rgb * .7;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .91), white * .85 * smoothstep(.1, .6, vFace.y));
      } else {
        vec3 wall = diffuseColor.rgb; float seed = vOwn.x, high = vSize.y - ${ROOT.toFixed(1)}, v = vSpot.y - ${ROOT.toFixed(1)};
        bool front = vFace.z * vOwn.w > .5, side = abs(vFace.x) > .5;
        float wide = side ? vSize.z : vSize.x, u = side ? vSpot.z + vSize.z * .5 : vSpot.x + vSize.x * .5;
        float pu = fwidth(u), pv = fwidth(v), px = max(pu, pv);
        vec4 n = texture2D(noise, vec2(u, v) * .043 + seed), fine = texture2D(noise, vec2(u, v) * .31 + seed);
        if (abs(vFace.y) < .5) {
          // Suvoq dog'lari va yomg'ir izlari; ba'zi uylar g'ishtdan, ba'zisi yirik taxtalardan.
          float kind = fract(seed * 13.7), drip = texture2D(noise, vec2(u * .5, v * .03 + seed)).r;
          wall *= .72 + .34 * n.r + .24 * fine.g; wall *= 1. - .3 * smoothstep(.5, .75, drip);
          if (kind < .4) { vec2 b = vec2(u / .26 + mod(floor(v / .085), 2.) * .5, v / .085); vec2 e = abs(fract(b) - .5); float near = clamp(1.4 - px * 26., 0., 1.); wall *= 1. + near * ((h2(floor(b)) - .5) * .5 - .42 * max(smoothstep(.44, .5, e.x), smoothstep(.36, .5, e.y))); wall *= vec3(1.12, .92, .84); }
          else if (kind < .62) { vec2 e = abs(fract(vec2(u / 1.3, v / ${(FLOOR / 2).toFixed(3)})) - .5); wall *= 1. - .4 * clamp(1.4 - px * 6., 0., 1.) * max(smoothstep(.485, .5, e.x), smoothstep(.485, .5, e.y)); }
          float pitch = wide / max(1., floor(wide / mix(2.1, 3.1, fract(seed * 5.3)))), up = v - ${SHOP.toFixed(2)};
          vec2 cell = vec2(floor(u / pitch), floor(up / ${FLOOR.toFixed(2)})), f = vec2(fract(u / pitch) * pitch - pitch * .5, fract(up / ${FLOOR.toFixed(2)}) * ${FLOOR.toFixed(2)});
          if (up > 0. && v < high - 1.) {
            float w = pitch * mix(.24, .4, fract(seed * 9.1)), lo = kind > .62 ? .18 : .95, hi = 2.55;
            float r1 = h2(cell + seed * 91.), r2 = h2(cell * 1.7 + seed * 37. + 3.);
            // Qavat belbog'i va oyna tepasidagi soya.
            wall *= 1. + .3 * band(f.y, .0, .16, pv) - .3 * band(f.y, .16, .3, pv);
            float open_ = band(f.x, -w, w, pu) * band(f.y, lo, hi, pv), rim = band(f.x, -w - .09, w + .09, pu) * band(f.y, lo - .12, hi + .08, pv);
            wall = mix(wall, wall * 1.5 + .012, rim);
            float bar = max(band(f.x, -.035, .035, pu), max(band(f.y, hi - .62, hi - .55, pv), max(1. - band(f.x, -w + .06, w - .06, pu), 1. - band(f.y, lo + .06, hi - .06, pv))));
            float lit = step(r1, mix(.03, mix(.26, .5, fract(seed * 3.1)), night));
            vec2 g = vec2((f.x + w) / (2. * w), (f.y - lo) / (hi - lo));
            vec3 glow = r2 < .16 ? vec3(.62, .82, 1.) : r2 < .24 ? vec3(1., .5, .62) : mix(vec3(1., .66, .32), vec3(1., .84, .6), r2);
            // Ichkarida: shift yorug', pastda mebel soyasi, chetda parda.
            float cloth = .5 + .5 * sin(g.x * 46. + r1 * 20.), drape = step(.45, r2) * max(1. - smoothstep(.1, .3, g.x), smoothstep(.7, .9, g.x));
            float room = .3 + .85 * smoothstep(.1, 1., g.y) * (.7 + .5 * texture2D(noise, vec2(g.x * .2 + r1, g.y * .3 + r2)).r);
            room *= mix(1., .55 + .35 * cloth, drape); room *= 1. - .55 * step(g.y, .3 * r2) ;
            float glass = open_ * (1. - bar);
            lamp_ += glow * room * lit * glass * (.62 + .7 * r2);
            // Yonmagan oyna: ko'cha chiroqlari aksi.
            vec3 dim = mix(vec3(.012, .015, .026), vec3(.25, .33, .42), day) + vTint.rgb * .05 * night * smoothstep(.2, .9, texture2D(noise, vec2(vAt.x * .06 + g.x * .1, g.y * .2)).g);
            wall = mix(wall, mix(dim, glow * .1, lit), glass);
            wall = mix(wall, vec3(.05), open_ * bar * .8);
          } else if (up <= 0. && v > 0. && front) {
            float shops = max(1., floor(wide / 5.2)), sw = wide / shops, id = floor(u / sw), at = u - id * sw, own_ = h2(vec2(id, seed * 53.));
            float pane = band(at, .34, sw - .34, pu) * band(v, .34, 3.02, pv);
            vec3 look = normalize(vAt - cameraPosition); look.z = abs(look.z);
            bool shut = own_ < .16;
            if (pane > 0. && !shut) {
              vec3 c = inside(vec2(at - .3, v - .1), vec2(sw - .6, 3.1), 4.6, look, own_ + seed);
              float bars = max(band(at, sw * .5 - .03, sw * .5 + .03, pu), max(band(v, 2.4, 2.46, pv), max(1. - band(at, .4, sw - .4, pu), 1. - band(v, .4, 2.96, pv))));
              // Eshik: do'konning bir chetida, tutqichi bilan.
              bars = max(bars, max(band(at, 1.42, 1.48, pu), band(at, 1.3, 1.33, pu) * band(v, .9, 1.7, pv)));
              lamp_ += c * pane * (1. - bars) * mix(.12, 1.05, night);
              wall = mix(wall, mix(vec3(.02), vec3(.1, .12, .14), day), pane);
              wall = mix(wall, vec3(.035), pane * bars);
            } else if (shut) wall = mix(wall, vec3(.11, .115, .125) * (.75 + .5 * step(.5, fract(v / .11))), pane);
            // Peshtoq: ustida yozuv turadi.
            wall = mix(wall, vec3(.03, .03, .036), band(v, 3.16, 4.12, pv));
            wall *= 1. - .5 * band(v, 3.0, 3.16, pv);
          }
          // Tom cheti.
          wall *= 1. + .5 * step(high - .35, v);
          // Neon lavha devorni o'z rangiga bo'yaydi; pastni ko'cha chiroqlari iliq yoritadi.
          vec2 off = vec2(side ? vSpot.z * -vOwn.w - vSize.z * .5 : vSpot.x - vSign.x, max(abs(v - vSign.y) - vSign.z, 0.));
          if (side) off.x = length(vec2(off.x, vSize.x * .5));
          vec3 bask = vTint.rgb * exp(-length(off * vec2(1., .8)) * .55) * vTint.a * .55;
          bask += vec3(1., .62, .34) * exp(-max(v, 0.) * .3) * .15 + vec3(.5, .3, .42) * .028;
          lamp_ += (wall + .008) * bask * night * 2.2;
        } else wall *= .6 + .5 * n.r;
        wall *= mix(1., 2.3, day);
        diffuseColor.rgb = mix(wall, vec3(.78, .83, .91), white * .85 * smoothstep(.1, .6, vFace.y));
        diffuseColor.rgb *= 1. - .25 * wet * (1. - white);
      }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lamp_;')
  }
  m.customProgramCacheKey = () => 'street-facade'
  return m
}

/** Mayda narsalar: karniz, konditsioner, ayvoncha, ustun. `shine` — o'zi nur sochishi. */
function bitsMaterial(night: { value: number }, day: { value: number }, nod?: { value: number }, move = NOD): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, day, white: SKIN.white, noise: { value: noiseTexture() }, ...(nod ? { nod } : {}) })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', (nod ? `uniform float nod; ${move.pars}\n` : '') + '#include <common>\nattribute vec2 shine; varying vec2 vShine; varying float vUp; varying vec3 vLocal, vPlace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvShine = shine; vUp = normal.y; vLocal = position; vPlace = (instanceMatrix * vec4(position, 1.)).xyz;' + (nod ? move.code : ''))
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vShine; varying float vUp; varying vec3 vLocal, vPlace; uniform sampler2D noise; uniform float night, day, white; vec3 burn_ = vec3(0.);\n' + H2)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (vShine.y > 900.) {
          // Cherepitsa: qatorlar yarim donaga surilgan, har dona sal boshqa tusda.
          float code = floor(vShine.y - 999.5), n1 = floor(code / 100.), n2 = code - n1 * 100., row = floor((vLocal.x + .5) * n1);
          vec2 t = vec2((vLocal.x + .5) * n1, (vLocal.z + .5) * n2 + .5 * mod(row, 2.)), f = fract(t); float near = clamp(1.5 - max(fwidth(t.x), fwidth(t.y)) * 1.6, 0., 1.) * step(.3, vUp), id = h2(floor(t) + n1);
          diffuseColor.rgb *= mix(1., (.62 + .6 * id) * (.72 + .42 * sin(f.y * 3.1416)) * (1. - .55 * smoothstep(.8, .98, f.x)), near) * (.86 + .28 * h2(floor(t / vec2(5., 4.))));
        } else if (vShine.y > 90.) {
          // Tom peshtog'i: tik yog'och taxtalar va dumaloq darcha.
          float w = vShine.y - 100.; vec2 p = vec2(vLocal.x * w, vLocal.y * w * .42); float px = fwidth(p.x), id = h2(vec2(floor(p.x / .24), w)), near = clamp(1.5 - px * 9., 0., 1.);
          diffuseColor.rgb = vec3(.23, .135, .075) * mix(1., (.68 + .6 * id) * (1. - .6 * smoothstep(.42, .5, abs(fract(p.x / .24) - .5))), near);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.12, .07, .04), step(p.y, .26));
          float d = length(p - vec2(0., w * .148)), e = px + .01; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.66, .62, .54), smoothstep(.66 + e, .66 - e, d)); float pane = smoothstep(.5 + e, .5 - e, d);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.03, .04, .05), vec3(.2, .27, .34), day), pane); burn_ = vec3(1., .6, .27) * pane * night * 1.1;
        }
        else if (vShine.y > 30.) {
          // Qor: mayda do'nglar, pastga qaragan joyi ko'kimtir, oy nurida uchqunlar.
          vec4 n = texture2D(noise, vPlace.xz * .16 + vPlace.y * .05), f = texture2D(noise, vPlace.xz * .8);
          diffuseColor.rgb *= (.7 + .28 * n.r + .16 * f.g) * mix(vec3(.62, .74, 1.), vec3(1.04, 1.02, 1.), smoothstep(-.1, .75, vUp));
          vec2 g = floor(vPlace.xz / .06); diffuseColor.rgb += step(.993, h2(g)) * .5 * clamp(1.4 - fwidth(vPlace.x) * 22., 0., 1.);
        }
        else if (vShine.y > 20.) {
          // Bo'yalgan temir: kir, yomg'ir izlari va zanglagan joylari bor.
          vec4 n = texture2D(noise, vec2(vPlace.x + vPlace.z, vPlace.y * 1.6) * .07), f = texture2D(noise, vec2(vPlace.x + vPlace.z * .7, vPlace.y * 2.) * .4);
          diffuseColor.rgb *= (.5 + .4 * n.r + .35 * f.g) * (1. - .35 * smoothstep(.2, -.7, vUp));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.13, .055, .025), smoothstep(.5, .72, n.g * .55 + f.r * .5) * .75);
        }
        // Ayvoncha matosi yo'l-yo'l.
        else if (vShine.y > .5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .68, .6), step(.5, fract(vLocal.x * vShine.y)));
        // Gumbaz: bo'rtgan qovurg'alar, etagida koshin hoshiya.
        if (vShine.y < -.5) { float rib = abs(sin(atan(vLocal.z, vLocal.x) * -vShine.y)); diffuseColor.rgb *= .62 + .5 * sqrt(rib); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.03, .1, .32), smoothstep(.16, .13, vLocal.y)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .62, .36), smoothstep(.03, .02, abs(vLocal.y - .17))); }
        diffuseColor.rgb *= mix(1., 1.55, day * step(vShine.x, .2));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.78, .83, .91), white * .8 * smoothstep(.3, .8, vUp) * step(vShine.x, .2));`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vShine.x * mix(.06, 1., night) + diffuseColor.rgb * vec3(.16, .1, .075) * night + burn_;')
  }
  m.customProgramCacheKey = () => (nod ? (move === NOD ? 'street-nod' : 'street-ride') : 'street-bits')
  return m
}

const painted = <T extends THREE.Material>(m: T): T => { m.vertexColors = true; return m }

/** Minora: g'isht tana, koshin belbog'lar, tepasida yonib turgan fonus. */
function towerMaterial(night: { value: number }, day: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, day, white: SKIN.white })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot; varying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position; vUp = normal.y;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vSpot; varying float vUp; uniform float night, day, white; vec3 lamp_ = vec3(0.);
        ${H2}
        ${TILES}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      {
        float y = vSpot.y, a = atan(vSpot.z, vSpot.x) / 6.28319; vec2 p = vec2(a * 24., y / .4);
        vec3 wall = vec3(.42, .29, .16) * (.8 + .4 * h2(floor(vec2(a * 96., y / .1))));
        // G'isht orasidagi feruza romblar.
        vec2 q = vec2(a * 12., y / .82), f = abs(fract(q) - .5); wall = mix(wall, vec3(.03, .34, .4), smoothstep(.05, .0, abs(f.x + f.y - .42)) * .9 + step(f.x + f.y, .14) * .9);
        float belt = step(abs(y - 5.6), .75) + step(abs(y - 11.2), .75) + step(abs(y - 16.4), .75) + step(18.6, y) * step(y, 19.7) + step(y, 1.1);
        wall = mix(wall, tiles(p * vec2(1., 1.)), min(belt, 1.));
        if (y > 19.9 && y < 22.2) { float x = abs(fract(a * 8.) - .5), hole = step(x, .32) * step(y, 21.5 + .5 * sqrt(max(0., 1. - x * x * 9.))) * step(20.2, y); wall = mix(wall, vec3(.05), hole); lamp_ += vec3(1., .62, .28) * 1.5 * hole * night * (1. - .35 * (y - 20.2)); }
        if (y > 22.2) wall = vec3(.02, .3, .36) * (.7 + .4 * abs(sin(a * 6.28319 * 9.)));
        lamp_ += (wall + .006) * vec3(1., .6, .3) * night * (1.9 * exp(-y * .13) + 1.1 * exp(-abs(y - 19.) * .8) + .14);
        diffuseColor.rgb = mix(wall * mix(1., 1.8, day), vec3(.78, .83, .91), white * .85 * smoothstep(.2, .7, vUp));
      }`).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lamp_;')
  }
  m.customProgramCacheKey = () => 'street-tower'
  return m
}

const FOG = THREE.UniformsLib.fog
/** Lavhalar va ularning ho'l yo'ldagi aksi: bitta dastur, `MIRROR` bilan ikkinchisi chiqadi. */
function signMaterial(map: THREE.Texture, night: { value: number }, time: { value: number }, mirror: boolean, dry = 0.34, meadow = false): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(FOG), map: { value: map }, noise: { value: noiseTexture() } }, fog: true, defines: mirror ? { MIRROR: '', ...(meadow ? { MEADOW: '' } : {}) } : {},
    vertexShader: `attribute vec4 part, tint; attribute vec2 foot; varying vec2 vUv, vEdge; flat varying vec4 vTint; flat varying float vStyle, vEnd; varying vec3 vAt; flat varying vec4 vPart; flat varying float vFoot, vSize; varying float vFogDepth;
      void main(){
        vec4 w = instanceMatrix * vec4(position, 1.);
        // Matnli yuz: yo'l bo'ylab qaraganda ±x, ko'chadan qaraganda ±z. O'lchamiga qarab topiladi.
        float sx = length(instanceMatrix[0].xyz), sz = length(instanceMatrix[2].xyz);
        bool blade = sz > sx; vec3 n = normal;
        vEnd = blade ? step(.5, abs(n.z)) + step(.5, abs(n.y)) : step(.5, abs(n.x)) + step(.5, abs(n.y));
        vec2 q = blade ? vec2(n.x > 0. ? .5 - position.z : position.z + .5, position.y + .5) : vec2(n.z > 0. ? position.x + .5 : .5 - position.x, position.y + .5);
        vEdge = q; vPart = part; vUv = part.xy + part.zw * q; vTint = tint; vStyle = foot.y; vFoot = foot.x;
        #ifdef MIRROR
        // Yo'l — oyna: narsa yer ostida teskari turadi, ho'l asfaltda aksi pastga cho'zilgan.
        float h = w.y - foot.x; vSize = blade ? sz : sx; w.y = foot.x - (position.y > 0. ? h * 1.62 + 1.2 : h * .62);
        #endif
        vAt = (modelMatrix * w).xyz;
        vec4 mv = viewMatrix * vec4(vAt, 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D map, noise; uniform float night, time, wet, white, dry; uniform vec3 fogColor; uniform float fogNear, fogFar;
      varying vec2 vUv, vEdge; flat varying vec4 vTint; flat varying float vStyle, vEnd; varying vec3 vAt; flat varying vec4 vPart; flat varying float vFoot, vSize; varying float vFogDepth;
      vec3 paint(vec3 t, vec3 tint, float style){
        if (style < .5) return tint * (.03 + t.b * .95 + t.g * 2.1) + mix(tint, vec3(1.), .62) * t.r * 2.9;
        if (style < 1.5) return mix(tint * .62, vec3(1.5, 1.46, 1.36), t.r) + tint * t.g * .9;
        return mix(vec3(.98, .92, .8) * .82, tint * .5, t.r) + vec3(.4) * t.g;
      }
      void main(){
        float fog_ = smoothstep(fogNear, fogFar, vFogDepth);
        #ifdef MIRROR
        // Yo'lning shu nuqtasidagi mayda to'lqin aksni sindiradi.
        vec3 way = vAt - cameraPosition; float k = clamp((cameraPosition.y - vFoot) / max(cameraPosition.y - vAt.y, .01), 0., 1.);
        vec2 spot = cameraPosition.xz + way.xz * k;
        vec2 bob = texture2D(noise, spot * .31 + time * vec2(.03, .021)).rg + texture2D(noise, vec2(spot.x * .09, spot.y * .55) - time * vec2(.016, .03)).gr - 1.;
        vec2 e = vEdge + bob * vec2(.62 / vSize, .05);
        vec3 c;
        if (vStyle > 2.5) c = vTint.rgb * (.55 + .5 * e.y);
        else {
          vec2 uv = vPart.xy + vPart.zw * clamp(e, .03, .97); vec2 d = vec2(0., vPart.w * .11);
          vec3 t = (texture2D(map, uv, 4.2).rgb + texture2D(map, uv + d, 4.6).rgb + texture2D(map, uv - d, 4.6).rgb) / 3.;
          c = paint(t, vTint.rgb, vStyle) * .8;
        }
        float soft_ = smoothstep(.0, .42, e.x) * smoothstep(1., .58, e.x) * smoothstep(0., .2, e.y) * smoothstep(1., .3, e.y) * 1.25;
        vec3 ray = normalize(way); float graze = 1. - abs(ray.y);
        float gloss = mix(dry, 1., wet) * (.1 + .9 * pow(graze, 3.5)) * (1. - white * .95);
        // Dag'al asfalt donalari: aks tutash emas, mayda uzilgan.
        float chip = (.6 + .8 * texture2D(noise, spot * vec2(1.6, .7)).b) * (.7 + .6 * texture2D(noise, spot * vec2(.11, .06)).r);
        c *= soft_ * gloss * chip * vTint.a * night * 1.25 * (1. - fog_ * .8);
        #ifdef MEADOW
        c *= 1. - smoothstep(${ROAD.toFixed(2)}, ${(ROAD + 0.3).toFixed(2)}, abs(spot.y));
        #endif
        if (max(c.r, max(c.g, c.b)) < .003) discard;
        gl_FragColor = vec4(min(c, vec3(3.)), 1.);
        #else
        vec3 t = texture2D(map, vUv).rgb;
        vec3 c = vEnd > .5 ? vTint.rgb * (vStyle < .5 ? .12 : .5) : paint(t, vTint.rgb, vStyle);
        // Bir-ikkita eski lavha pirpirab turadi.
        float bad = step(.93, fract(vTint.r * 7.1 + vPart.x * 13. + floor(vAt.x / 9.) * .37)); c *= 1. - bad * .75 * step(.55, texture2D(noise, vec2(time * .9, vPart.x)).r);
        c *= vTint.a * mix(.3, 1., night);
        gl_FragColor = vec4(mix(c, fogColor, fog_ * .82), 1.);
        #endif
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    ...(mirror ? { transparent: true, ...GLOW, depthWrite: false, depthFunc: THREE.GreaterDepth, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp } : {}),
  })
  Object.assign(m.uniforms, { night, time, wet: SKIN.wet, white: SKIN.white, dry: { value: dry } })
  return m
}

/** Yer bu belgini qoldiradi: chiroqlar aksi faqat yo'l ko'rinib turgan piksellarda chiziladi. */
export function reflective(m: THREE.Material): void {
  m.stencilWrite = true
  m.stencilRef = 1
  m.stencilFunc = THREE.AlwaysStencilFunc
  m.stencilZPass = THREE.ReplaceStencilOp
}

/** Fonar nuri: tuman va yomg'irda ko'rinadigan konus. */
function coneMaterial(night: { value: number }): THREE.ShaderMaterial {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(FOG), thick: { value: 0.1 } }, fog: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, ...GLOW,
    vertexShader: `varying float vDown, vRim, vFogDepth; void main(){ vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
      vDown = -position.y; vRim = abs(dot(n, normalize(mv.xyz))); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float night, thick, fogNear, fogFar; varying float vDown, vRim, vFogDepth;
      void main(){ float a = pow(clamp(vRim, 0., 1.), 1.6) * pow(clamp(1. - vDown, 0., 1.), 1.5) * thick * night * (1. - smoothstep(fogNear, fogFar, vFogDepth)) * smoothstep(3., 9., vFogDepth); gl_FragColor = vec4(vec3(1., .74, .46) * a, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
  })
  m.uniforms.night = night
  return m
}

/** Peshtoq: koshinlari Blender'da yasalgan, tunda pastdagi chiroqlar iliq yoritadi. */
function gateMaterial(night: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRise;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRise = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night; varying vec3 vRise;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float up_ = max(vRise.y, 0.), side_ = abs(vRise.x) - 7.;
        totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .68, .38) * night * (.1 + 1.1 * exp(-up_ * .13) * exp(-side_ * side_ * .09) + .75 * step(.02, -vRise.z) * exp(-pow(up_ - 5., 2.) * .02));`)
  }
  m.customProgramCacheKey = () => 'street-gate'
  return m
}

/** O'tkinchilar trotuarda sekin yuradi: joyi videokartada topiladi. Yo'lga hech qachon chiqmaydi. */
function walkerMaterial(night: { value: number }, time: { value: number }): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, time, wet: SKIN.wet })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 path; attribute vec2 ends; uniform float time, wet; varying vec2 vTop; varying vec3 vCoat;')
      // Teskari yo'nalishda yurgan odam yuzi bilan buriladi.
      .replace('#include <beginnormal_vertex>', 'float way = path.y < 0. ? -1. : 1.; vec3 objectNormal = normal * vec3(way, 1., way);')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        float u = fract(time * path.y / path.x + path.z), step_ = time * abs(path.y) * 3.6 + path.z * 20.;
        // Soyabon faqat ho'l havoda ochiq.
        if (color.r > .9 || abs(color.r - .1) < .004) transformed = mix(vec3(.21, 1.22, -.165), transformed, smoothstep(.15, .5, wet));
        if (color.r < .07) transformed.x += sin(step_) * .42 * (.86 - position.y) * sign(position.z);
        transformed.xz *= way;
        transformed.y += abs(cos(step_)) * .03;
        transformed *= smoothstep(0., .05, u) * smoothstep(1., .95, u) * path.w;
        transformed.x += (u - .5) * path.x; transformed.y += mix(ends.x, ends.y, u); vTop = color.rg; vCoat = instanceColor;`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float night; varying vec2 vTop; varying vec3 vCoat;')
      // Uchning birinchi rang soni qaysi bo'lak ekanini aytadi, ikkinchisi — pishirilgan soyasi.
      .replace('#include <color_fragment>', `diffuseColor.rgb = (vTop.x > .9 ? vCoat : vTop.x < .07 ? vec3(.035, .04, .06) : vTop.x < .12 ? vec3(.03) : vTop.x < .2 ? vCoat * .85
        : vTop.x < .3 ? vec3(.56, .33, .22) : vTop.x < .4 ? vec3(.032, .022, .016) : mix(vec3(.74, .69, .58), vCoat.brg, .3)) * vTop.y;`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(.4, .28, .22) * night * (vTop.x > .9 ? 1. : .6);')
  }
  m.customProgramCacheKey = () => 'street-walker'
  return m
}

interface Build { matrix: THREE.Matrix4[]; color: number[]; extra: Record<string, number[]> }

/** Tungi shahar ko'chasi: ikki yonda zich binolar, neon lavhalar, fonarlar va hammasining ho'l yo'ldagi aksi. */
export class Street {
  readonly group = new THREE.Group()
  private readonly night = { value: 1 }
  private readonly day = { value: 0 }
  private readonly time = { value: 0 }
  private readonly text: Letters
  private readonly front: number
  private readonly box = new THREE.BoxGeometry(1, 1, 1)
  private readonly tall = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)
  private readonly cone = new THREE.ConeGeometry(1, 1, 20, 1, true).translate(0, -0.5, 0)
  private readonly facade = facadeMaterial(this.night, this.day)
  private readonly bits = bitsMaterial(this.night, this.day)
  private readonly light = coneMaterial(this.night)
  private readonly people = [built('erkak'), built('ayol')]
  private readonly gate = built('peshtoq')
  private readonly porch = gateMaterial(this.night)
  private readonly dome = new THREE.SphereGeometry(1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2)
  private readonly tower = towerMaterial(this.night, this.day)
  private readonly shaft = new THREE.LatheGeometry([[1.75, 0], [1.6, 1.1], [1.5, 1.2], [1.12, 18.4], [1.2, 18.7], [1.62, 19.5], [1.62, 19.85], [1.1, 19.9], [1.02, 22.1], [1.24, 22.2], [1.2, 22.7], [0.86, 23.5], [0.34, 24.1], [0.05, 24.6]].map(([x, y]) => new THREE.Vector2(x, y)), 28)
  /** Uchburchak tom devori. */
  private readonly prism = (() => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]), { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5)
    g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
    return g
  })()
  private readonly disc = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)
  private readonly pool = (() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(FOG) }, fog: true, transparent: true, depthWrite: false, ...GLOW, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      vertexShader: 'varying vec2 at; varying vec3 vTone; varying float vFogDepth; void main(){ at = position.xz; vTone = instanceColor; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }',
      fragmentShader: `uniform float night, fogNear, fogFar; varying vec2 at; varying vec3 vTone; varying float vFogDepth;
        void main(){ float d = length(at); float a = pow(clamp(1. - d, 0., 1.), 2.2) * .42 * night * (1. - smoothstep(fogNear, fogFar, vFogDepth)); gl_FragColor = vec4(vTone * a, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    m.uniforms.night = this.night
    return m
  })()
  /** Yog'och qayiq: tashqi va ichki yuzasi alohida. */
  private readonly hull = (() => {
    const [pos, index]: number[][] = [[], []]
    const [nu, nv] = [12, 8]
    for (const skin of [1, 0.88]) {
      const first = pos.length / 3
      for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
        const [u, v] = [(i / nu) * 2 - 1, ((j / nv) * 2 - 1) * (Math.PI / 2)]
        const wide = 0.6 * skin * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.75
        const top = 0.36 + 0.2 * u * u
        pos.push(u * 1.85 * (skin < 1 ? 0.95 : 1), top - (0.5 - 0.12 * u ** 4) * skin * Math.cos(v) ** 0.7, Math.sin(v) * wide)
        if (!i || !j) continue
        const [a, b, c, d] = [first + (i - 1) * (nv + 1) + j - 1, first + (i - 1) * (nv + 1) + j, first + i * (nv + 1) + j - 1, first + i * (nv + 1) + j]
        if (skin === 1) index.push(a, c, b, b, c, d)
        else index.push(a, b, c, b, d, c)
      }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    return g
  })()
  // ——— Qorli dovon: tomdagi qor, sumalaklar, kanat yo'li va yo'l chetidagi uyum
  private readonly snow = pillow()
  private readonly spike = new THREE.ConeGeometry(1, 1, 5).rotateX(Math.PI).translate(0, -0.5, 0)
  private readonly cabin = gondola()
  private readonly ride = bitsMaterial(this.night, this.day, this.time, RIDE)
  private drifts: THREE.MeshLambertMaterial | null = null

  // ——— Neft zavodi: silindrlar, shar idishlar, mash'ala olovi va neft chayqagichi
  private readonly drum = new THREE.CylinderGeometry(1, 1, 1, 20)
  private readonly ball = new THREE.SphereGeometry(1, 26, 18)
  private readonly flame = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0)
  private readonly steel = steelMaterial(this.night, this.day)
  private readonly drawn = ((base, beam) => (base && beam ? { base, beam } : null))(built('asos'), built('tosin'))
  private readonly jack = this.drawn ?? pumpjack()
  /** Chayqagich to'sini: asta tebranadi, har biri o'z maromida. */
  private readonly nod = this.drawn ? painted(bitsMaterial(this.night, this.day, this.time)) : bitsMaterial(this.night, this.day, this.time)
  /** Model kelgan bo'lsa rangi uchlarida turadi. */
  /** Uylarning Blender'da yasalgan qismlari; fayl kelmasa, o'rnida sodda qutichalar qoladi. */
  private readonly fit = Fittings.ready()
  private readonly carved = this.fit ? painted(bitsMaterial(this.night, this.day)) : this.bits
  private readonly rig = this.drawn ? painted(bitsMaterial(this.night, this.day)) : this.bits
  private readonly fire = (() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(FOG), noise: { value: noiseTexture() } }, fog: true, transparent: true, depthWrite: false, ...GLOW,
      vertexShader: `attribute float phase; varying vec2 at; varying float vSeed, vFogDepth; void main(){
        vec4 mv = viewMatrix * vec4(instanceMatrix[3].xyz, 1.); at = position.xy; vSeed = phase; mv.xy += position.xy * vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz)) - vec2(0., .18 * length(instanceMatrix[1].xyz)); vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D noise; uniform float time, night, wind, fogNear, fogFar; varying vec2 at; varying float vSeed, vFogDepth;
        void main(){
          float y = (at.y - .18) / .82, t = time * 1.15 + vSeed * 9.;
          float a = texture2D(noise, vec2(at.x * .22 + vSeed, at.y * .34 - t * .55)).r, b = texture2D(noise, vec2(at.x * .5 - vSeed, at.y * .8 - t * 1.1)).g;
          float x = at.x * 2.1 + (a - .5) * 1.5 * max(y, 0.) + (b - .5) * .5 * max(y, 0.) + y * y * (.25 + .8 * wind);
          // Tagida ingichka, o'rtasida keng, uchi yirtilgan til.
          float wide = .62 * smoothstep(-.03, .28, y) * (1. - smoothstep(.3, 1.05, y + (b - .5) * .5));
          float body = smoothstep(0., .34, wide - abs(x)), core = smoothstep(.12, .5, wide - abs(x)) * (1. - .7 * smoothstep(.2, .8, y));
          float halo = exp(-length((at - vec2(0., .42)) * vec2(1.5, 2.1)) * 2.6) * (1. - smoothstep(.6, 1., max(abs(at.x), abs(at.y - .5) * 2.)));
          vec3 c = mix(vec3(1.7, .34, .04), vec3(3., 1.5, .4), core) * body + vec3(2., 1.6, 1.) * core * core + vec3(1., .38, .09) * halo * (.25 + .5 * night) * (.85 + .3 * a);
          c *= mix(.75, 1., night) * (1. - .5 * smoothstep(fogNear, fogFar * 1.6, vFogDepth));
          if (max(c.r, c.g) < .004) discard; gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    Object.assign(m.uniforms, { time: this.time, night: this.night, wind: SKIN.wind })
    return m
  })()
  private readonly puff = new THREE.PlaneGeometry(2, 2)
  /** Mo'ridan chiqqan tutun: ko'tarilgan sari yoyiladi va shamolga egiladi. */
  private readonly smoke = (() => {
    const m = new THREE.ShaderMaterial({
      uniforms: { ...THREE.UniformsUtils.clone(FOG), noise: { value: noiseTexture() } }, fog: true, transparent: true, depthWrite: false,
      vertexShader: `attribute float phase; uniform float time, wind; varying vec2 at; varying float vLife, vSeed, vFogDepth;
        void main(){ float t = fract(time * .085 + phase); vLife = t; vSeed = phase; at = position.xy;
          vec3 c = instanceMatrix[3].xyz + vec3(-t * t * (2. + 9. * wind), t * (5.5 - 2.5 * wind), .5 * sin(phase * 9. + t * 3.));
          float big = length(instanceMatrix[0].xyz); c = instanceMatrix[3].xyz + (c - instanceMatrix[3].xyz) * mix(1., big, .75);
          vec4 mv = viewMatrix * vec4(c, 1.); mv.xy += position.xy * (.45 + 1.7 * t) * big; vFogDepth = -mv.z; gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform sampler2D noise; uniform vec3 soot; uniform float day, fogNear, fogFar; varying vec2 at; varying float vLife, vSeed, vFogDepth;
        void main(){ float n = texture2D(noise, at * .13 + vSeed * .37 + vLife * .1).r; float a = smoothstep(1., .15, length(at) + (n - .5) * .9) * smoothstep(0., .12, vLife) * pow(1. - vLife, 1.2) * .62 * (1. - smoothstep(fogNear, fogFar, vFogDepth));
          if (a < .005) discard; gl_FragColor = vec4(mix(soot * (1.2 - .5 * vLife), vec3(.5, .52, .56), day), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })
    Object.assign(m.uniforms, { time: this.time, day: this.day, wind: SKIN.wind, soot: { value: new THREE.Vector3(0.05, 0.055, 0.075) } })
    return m
  })()
  private readonly rock = new THREE.MeshLambertMaterial({ vertexColors: true })
  /** Havo shari: tunda ichidagi olovdan pastdan yuqoriga yorishadi. */
  private readonly silk = (() => {
    const m = new THREE.MeshLambertMaterial({ vertexColors: true })
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { night: this.night, time: this.time })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlame;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlame = vec2(uv.y, position.x);')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFlame; uniform float night, time;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1., .66, .36) * night * (.16 + 1.5 * pow(clamp(1. - vFlame.x, 0., 1.), 2.2)) * (.72 + .28 * sin(time * .8 + floor(vFlame.y / 30.) * 2.1));')
    }
    m.defines = { USE_UV: '' }
    m.customProgramCacheKey = () => 'street-silk'
    return m
  })()
  private still: THREE.MeshBasicMaterial | null = null
  private readonly crowd = walkerMaterial(this.night, this.time)
  private readonly signs: THREE.ShaderMaterial
  private readonly mirror: THREE.ShaderMaterial
  private readonly walk: THREE.MeshLambertMaterial
  private readonly chunks = new Map<number, THREE.Group>()
  /** Ko'cha oxiridagi iliq yorug' tuman: shahar chiroqlari yomg'ir va bug'da qo'shilib ketadi. */
  private readonly glow = (() => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(150, 84).rotateY(-Math.PI / 2), new THREE.ShaderMaterial({
      uniforms: { power: { value: 0 }, tone: { value: new THREE.Color(0xffb068) } }, transparent: true, depthWrite: false, ...GLOW, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 at; void main(){ at = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `uniform float power; uniform vec3 tone; varying vec2 at; void main(){ float d = length(at * vec2(1., 1.15)); float a = pow(clamp(1. - d, 0., 1.), 1.7);
        gl_FragColor = vec4(mix(tone * vec3(.95, .57, .68), tone, a) * a * power, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    }))
    m.renderOrder = 2
    m.frustumCulled = false
    return m
  })()

  constructor(private readonly track: Track, private readonly sides: readonly (1 | -1)[], private readonly sharp: boolean, private readonly round: boolean, private readonly style: Style = STYLES.shahar) {
    this.front = ROAD + style.front
    this.glow.material.uniforms.tone.value.set(style.glow[0])
    this.text = letters(sharp ? 2048 : 1024)
    this.signs = signMaterial(this.text.map, this.night, this.time, false)
    this.mirror = signMaterial(this.text.map, this.night, this.time, true, style.dry, style.pave === null)
    this.walk = this.pavement()
    if (style.mode === Mode.Works) (this.smoke.uniforms.soot.value as THREE.Vector3).set(0.4, 0.26, 0.17)
    if (round) this.group.add(this.glow)
  }

  /** Trotuar: beton plitalar, ho'l bo'lsa yaltiraydi. */
  private pavement(): THREE.MeshLambertMaterial {
    const m = new THREE.MeshLambertMaterial({ color: this.style.pave ?? 0x4b4a50 })
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { night: this.night, day: this.day, noise: { value: noiseTexture() }, wet: SKIN.wet, white: SKIN.white })
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;')
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt; uniform sampler2D noise; uniform float night, day, wet, white;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          { diffuseColor.rgb *= mix(1., 1.7, day); float px = fwidth(vAt.x) + fwidth(vAt.z); vec2 e = abs(fract(vAt.xz / vec2(.62, .62)) - .5); vec4 n = texture2D(noise, vAt.xz * .06), f = texture2D(noise, vAt.xz * .4);
            diffuseColor.rgb *= (.62 + .4 * n.r + .3 * f.g) * (1. - .45 * clamp(1.3 - px * 3., 0., 1.) * max(smoothstep(.46, .5, e.x), smoothstep(.46, .5, e.y)));
            diffuseColor.rgb *= 1. - .4 * wet; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.74, .79, .88) * (.85 + .2 * f.r), white * smoothstep(.1, .6, n.g + white * .4) * .92); }`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(.34, .23, .19) * night * (1. - .5 * white);')
    }
    m.customProgramCacheKey = () => 'street-walk'
    reflective(m)
    return m
  }

  apply(o: Look): void {
    // Chiroqlar shom tushishi bilan yonadi, tongda o'chadi: qorong'i tushishini kutmaydi.
    const { smoothstep } = THREE.MathUtils
    const dusk = Math.max(0.78 * smoothstep(o.hour, 16.9, 18.3), 0.7 * (1 - smoothstep(o.hour, 6, 7.4)))
    this.night.value = clamp(Math.max(1 - o.day, dusk) + 0.25 * o.air.cover * (1 - o.day * 0.4), 0, 1)
    this.day.value = o.day
    this.still?.color.setScalar(0.3 + 0.7 * o.day)
    this.glow.material.uniforms.power.value = this.style.glow[1] * this.night.value * (0.26 + 0.32 * clamp(Math.max(o.air.rain, o.air.fog, o.air.snow), 0, 1))
    this.light.uniforms.thick.value = 0.05 + 0.1 * clamp(Math.max(o.air.rain, o.air.fog, o.air.snow), 0, 1.2)
  }

  update(x: number, time: number): void {
    this.time.value = time % 1000
    this.glow.position.set(x + 215, this.track.heightAt(x + 215) + 9, 0)
    const now = Math.floor(x / LONG)
    const last = now + (this.round ? 4 : 1)
    for (let k = now - 1; k <= last; k++) if (!this.chunks.has(k)) this.build(k)
    for (const [k, g] of this.chunks) if (k < now - 2 || k > last + 1) this.drop(k, g)
    // Uzoqdagi uylarda mayda qismlar ko'rinmaydi: u yerda devor rasmining o'zi yetadi.
    for (const [k, g] of this.chunks) { const fine = g.userData.fine as THREE.Group; fine.visible = k >= now - 1 && k <= now + 2 }
  }

  private drop(k: number, g: THREE.Group): void {
    this.group.remove(g)
    const fine = g.userData.fine as THREE.Group
    g.remove(fine)
    for (const o of [...g.children, ...fine.children]) { if (o instanceof THREE.InstancedMesh) o.dispose(); (o as THREE.Mesh).geometry.dispose() }
    this.chunks.delete(k)
  }

  dispose(): void {
    if (this.drawn) this.rig.dispose()
    if (this.fit) this.carved.dispose()
    for (const [k, g] of this.chunks) this.drop(k, g)
    for (const o of [this.box, this.tall, this.cone, this.facade, this.bits, this.light, this.signs, this.mirror, this.walk, this.porch, this.dome, this.prism, this.tower, this.shaft, this.disc, this.pool, this.puff, this.smoke, this.hull, this.silk, this.snow, this.spike, this.cabin.body, this.cabin.glass, this.ride, ...(this.drifts ? [this.drifts] : []), this.drum, this.ball, this.flame, this.steel, this.jack.base, this.jack.beam, this.nod, this.fire, this.rock, ...(this.still ? [this.still] : []), this.crowd, this.text.map, this.glow.geometry, this.glow.material]) o.dispose()
    for (const g of [...this.people, this.gate]) g?.dispose()
  }

  /** Jar va ko'prik ustida bino turmaydi. */
  private free(x0: number, x1: number): boolean {
    return !this.track.spans.some((s) => x1 > s.x0 - 3 && x0 < s.x1 + 3)
  }

  private build(k: number): void {
    const g = new THREE.Group()
    const fine = (g.userData.fine = new THREE.Group())
    const fits = new Fittings()
    const make = (...names: string[]): Build => ({ matrix: [], color: [], extra: Object.fromEntries(names.map((n) => [n, []])) })
    const houses = make('own', 'sign', 'tint')
    const bits = make('shine')
    const signs = make('part', 'tint', 'foot')
    const mirrors = make('part', 'tint', 'foot')
    const cones = make()
    const smoke = make('phase')
    const boats = make('shine')
    const [snows, spikes, rides, panes] = [make('shine'), make('shine'), make('shine', 'ride'), make('shine', 'ride')]
    const [drums, cans, balls, fires, jacks, beams] = [make('shine'), make('own'), make('own'), make('phase'), make('shine'), make('shine')]
    const [roofs, domes, pools, towers] = [make('shine'), make('shine'), make(), make()]
    const { style } = this
    for (const side of this.sides) {
      if (style.mode === Mode.City) this.row(k, side, houses, bits, signs, mirrors, fits)
      else this.hamlet(k, side, houses, bits, signs, mirrors, roofs, domes, smoke, boats, fits)
      for (const x of this.madrasas(k * LONG, (k + 1) * LONG, side)) if (x >= k * LONG && x < (k + 1) * LONG) this.madrasa(x, side, houses, bits, mirrors, domes, towers, g, fits)
      this.lamps(k, side, bits, mirrors, cones, pools)
      if (style.extra.includes('caravan')) this.caravan(k, side, g, { bits, mirrors, fires, pools, drums })
      if (style.extra.includes('camp')) this.camp(k, side, g, bits, mirrors, boats)
      if (style.extra.includes('winter')) this.winter(k, side, g, { bits, mirrors, drums, snows, spikes, rides, panes })
      if (style.extra.includes('refinery')) this.refinery(k, side, { bits, mirrors, drums, cans, balls, fires, jacks, beams, smoke })
    }
    this.extras(k, g, bits, mirrors, drums)
    this.mesh(g, this.drum, this.bits, drums, { shine: 2 }, 0)
    this.mesh(g, this.snow, this.bits, snows, { shine: 2 }, 0)
    this.mesh(g, this.spike, this.bits, spikes, { shine: 2 }, 0)
    this.mesh(g, this.cabin.body, this.ride, rides, { shine: 2, ride: 2 }, 0)
    this.mesh(g, this.cabin.glass, this.ride, panes, { shine: 2, ride: 2 }, 0)
    this.mesh(g, this.drum, this.steel, cans, { own: 4 }, 0)
    this.mesh(g, this.ball, this.steel, balls, { own: 4 }, 0)
    this.mesh(g, this.jack.base, this.rig, jacks, { shine: 2 }, 0)
    this.mesh(g, this.jack.beam, this.nod, beams, { shine: 2 }, 0)
    this.mesh(g, this.flame, this.fire, fires, { phase: 1 }, 3)
    this.mesh(g, this.prism, this.bits, roofs, { shine: 2 }, 0)
    this.mesh(g, this.dome, this.bits, domes, { shine: 2 }, 0)
    this.mesh(g, this.hull, this.bits, boats, { shine: 2 }, 0)
    this.mesh(g, this.disc, this.pool, pools, {}, 2)
    this.mesh(g, this.puff, this.smoke, smoke, { phase: 1 }, 3)
    this.mesh(g, this.shaft, this.tower, towers, {}, 0)
    const people = this.people.map(() => make('path', 'ends'))
    for (const side of this.sides) { if (style.pave !== null) g.add(this.pave(k, side)); this.walkers(k, side, people) }
    if (this.round && style.garland) this.garland(k, bits, mirrors)
    this.people.forEach((body, i) => { if (body) this.mesh(g, body, this.crowd, people[i], { path: 4, ends: 2 }, 0) })
    this.mesh(g, this.tall, this.facade, houses, { own: 4, sign: 4, tint: 4 }, 0)
    this.mesh(g, this.box, this.bits, bits, { shine: 2 }, 0)
    this.mesh(g, this.box, this.signs, signs, { part: 4, tint: 4, foot: 2 }, 0)
    this.mesh(g, this.box, this.mirror, mirrors, { part: 4, tint: 4, foot: 2 }, 0.6)
    this.mesh(g, this.cone, this.light, cones, {}, 3)
    for (const [name, { matrix, color, glow }] of fits.lists) { const body = built(name); if (body) this.mesh(fine, body, this.carved, { matrix, color, extra: { shine: glow } }, { shine: 2 }, 0) }
    g.add(fine)
    this.group.add(g)
    this.chunks.set(k, g)
  }

  private mesh(g: THREE.Group, geometry: THREE.BufferGeometry, material: THREE.Material, list: Build, sizes: Record<string, number>, order: number): void {
    if (!list.matrix.length) return
    const own = new THREE.BufferGeometry()
    own.setIndex(geometry.index)
    for (const [name, a] of Object.entries(geometry.attributes)) own.setAttribute(name, a)
    for (const [name, n] of Object.entries(sizes)) own.setAttribute(name, new THREE.InstancedBufferAttribute(Float32Array.from(list.extra[name]), n))
    const mesh = new THREE.InstancedMesh(own, material, list.matrix.length)
    const c = new THREE.Color()
    list.matrix.forEach((m, i) => { mesh.setMatrixAt(i, m); if (list.color.length) mesh.setColorAt(i, c.set(list.color[i])) })
    mesh.computeBoundingSphere()
    // Aks yer ostida chiziladi: chegarasi kattaroq olinadi.
    if (order === 0.6) mesh.boundingSphere!.radius += 40
    mesh.renderOrder = order
    mesh.matrixAutoUpdate = false
    g.add(mesh)
  }

  /** Trotuar tasmasi: yo'l bilan birga ko'tariladi. */
  private pave(k: number, side: 1 | -1): THREE.Mesh {
    const from = k * LONG
    const rows: [d: number, y: number][] = [[1.2, -0.1], [1.2, 0.13], [this.style.front + (this.style.mode === Mode.Old ? 9 : 0.4), 0.17]]
    const nx = LONG / 2 + 1
    const pos: number[] = []
    const index: number[] = []
    for (let i = 0; i < nx; i++) {
      const x = from + i * 2
      const y = this.track.heightAt(x)
      for (const [d, up] of rows) pos.push(x, y + up, side * (ROAD + d))
      const gone = this.track.spans.some((s) => x > s.x0 - 1 && x - 2 < s.x1 + 1)
      if (i && !gone) for (let j = 0; j < rows.length - 1; j++) {
        const [a, b] = [(i - 1) * rows.length + j, i * rows.length + j]
        if (side < 0) index.push(a, b, a + 1, a + 1, b, b + 1)
        else index.push(a, a + 1, b, a + 1, b + 1, b)
      }
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    const mesh = new THREE.Mesh(geometry, this.walk)
    mesh.renderOrder = 0.5
    mesh.receiveShadow = false
    return mesh
  }

  private walkers(k: number, side: 1 | -1, kinds: Build[]): void {
    for (let i = 0; i < this.style.people; i++) {
      const r = (a: number) => hash(k * 71 + i, this.track.seed + 700 + a + (side > 0 ? 50 : 0))
      const [x, long] = [(k + r(1)) * LONG, 9 + r(2) * 8]
      if (!this.free(x - long / 2, x + long / 2)) continue
      const to = kinds[r(9) < 0.5 ? 0 : 1]
      to.matrix.push(new THREE.Matrix4().setPosition(x, 0, side * (ROAD + this.style.walk[0] + r(3) * (this.style.walk[1] - this.style.walk[0]))))
      to.color.push([0xc03a3a, 0x2f5f9a, 0xd9b34a, 0x3a8a6a, 0xd8d4cc, 0x7a4a9a, 0x9a9aa2][(r(4) * 7) | 0])
      to.extra.path.push(long, (0.8 + r(5) * 0.6) * (r(6) < 0.5 ? 1 : -1), r(7), 0.94 + r(8) * 0.14)
      to.extra.ends.push(this.track.heightAt(x - long / 2) + 0.15, this.track.heightAt(x + long / 2) + 0.15)
    }
  }

  /** Ko'cha ustidan tortilgan chiroqli simlar: har 72 metrda, mashina yetmaydigan balandlikda. */
  private garland(k: number, bits: Build, mirrors: Build): void {
    const { every } = this.style.garland!
    for (let i = Math.ceil((k * LONG - 30) / every); i * every + 30 < (k + 1) * LONG; i++) this.wire(i * every + 30, bits, mirrors)
  }

  /** Yo'l ustidagi narsa necha metr ko'tariladi: kamera mashina ortidan 20 metrcha orqada, tepalikka chiqayotganda yerdan ancha baland o'tadi. */
  private clear(x: number, base: number): number {
    const h = (d: number) => this.track.heightAt(x + d)
    return clamp(Math.max(h(8), h(14), h(20)) + 7 - h(0) - base, 0, 5)
  }

  private wire(x: number, bits: Build, mirrors: Build): void {
    if (!this.free(x - 1, x + 1)) return
    const { tones, high: usual } = this.style.garland!
    const high = usual + this.clear(x, usual)
    const y = this.track.heightAt(x)
    const at = (u: number) => { const z = u * (Math.min(this.front, ROAD + 9) + 0.2); return [y + high + 3.2 * u * u, z] as const }
    const add = (m: THREE.Matrix4, tone: number, shine: number) => { bits.matrix.push(m); bits.color.push(tone); bits.extra.shine.push(shine, 0) }
    for (let i = 0; i < 16; i++) {
      const [[y0, z0], [y1, z1]] = [at(i / 8 - 1), at((i + 1) / 8 - 1)]
      add(new THREE.Matrix4().makeRotationX(-Math.atan2(y1 - y0, z1 - z0)).multiply(new THREE.Matrix4().makeScale(0.025, 0.025, Math.hypot(y1 - y0, z1 - z0))).setPosition(x, (y0 + y1) / 2, (z0 + z1) / 2), 0x15161a, 0)
    }
    for (let i = 0; i < 30; i++) {
      const [by, bz] = at((i + 0.5) / 15 - 1)
      add(new THREE.Matrix4().makeScale(0.13, 0.17, 0.13).setPosition(x, by - 0.12, bz), tones[i % tones.length], 4)
    }
    // Butun simning yo'ldagi aksi: yumshoq iliq tasma.
    if (this.style.mode !== Mode.City) for (const z of [-5, 0, 5]) this.shineOn(mirrors, x, y + high, z, 0.1, 1.2, 4.6, tones[0], 0.5)
  }

  /** Bir tomondagi binolar qatori. */
  private row(k: number, side: 1 | -1, houses: Build, bits: Build, signs: Build, mirrors: Build, fits: Fittings): void {
    const [lately, hung]: Rect[][] = [[], []]
    const { neon: palette } = this.style
    const { track, text } = this
    const seed = track.seed * 17 + (side > 0 ? 900 : 0)
    const c = new THREE.Color()
    const put = (to: Build, x: number, y: number, z: number, w: number, h: number, l: number, tone?: number, lean = 0) => {
      const m = new THREE.Matrix4().makeScale(w, h, l)
      if (lean) m.premultiply(new THREE.Matrix4().makeRotationX(lean))
      to.matrix.push(m.setPosition(x, y, z))
      if (tone !== undefined) to.color.push(tone)
    }
    const bit = (x: number, y: number, z: number, w: number, h: number, l: number, tone: number, shine = 0, stripes = 0, lean = 0) => { put(bits, x, y, z, w, h, l, tone, lean); bits.extra.shine.push(shine, stripes) }
    /** Lavha va uning yo'ldagi aksi. */
    const sign = (x: number, y: number, z: number, w: number, h: number, l: number, part: Rect, tone: number, power: number, style: number) => {
      const t = c.set(tone).toArray()
      put(signs, x, y, z, w, h, l)
      signs.extra.part.push(...part); signs.extra.tint.push(...t, power); signs.extra.foot.push(0, style)
      // Aks sal kengroq: chetlari yumshoq so'nadi.
      put(mirrors, x, y, z, w > l ? w * 1.1 : w, h * 1.12, l > w ? l * 1.7 : l)
      mirrors.extra.part.push(...part); mirrors.extra.tint.push(...t, power); mirrors.extra.foot.push(track.heightAt(x), style)
    }
    /** Faqat aks: do'kon oynasi yoki fonar. */
    const shineOn = (x: number, y: number, z: number, w: number, h: number, l: number, tone: number, power: number) => {
      put(mirrors, x, y, z, w, h, l)
      mirrors.extra.part.push(0, 0, 1, 1); mirrors.extra.tint.push(...c.set(tone).toArray(), power); mirrors.extra.foot.push(track.heightAt(x), 3)
    }
    const face = side * FRONT
    const out = -side // yo'l tomonga
    const end = (k + 1) * LONG
    let x = k * LONG + hash(k, seed + 1) * 1.2
    for (let i = 0; x < end - 6.5; i++) {
      const r = (a: number) => hash(k * 131 + i, seed + 10 + a)
      const w = Math.min(end - x - 0.2, 8 + r(1) * 7)
      const [x0, x1, mid] = [x, x + w, x + w / 2]
      x = x1 + (r(2) > 0.86 ? 2.6 : 0.05)
      if (!this.free(x0, x1)) continue
      const floors = 2 + Math.floor(r(3) ** 1.3 * 6.99)
      const high = SHOP + floors * FLOOR + 1.1
      const back = r(4) > 0.7 ? r(5) * 1.2 : 0
      const z = face + side * back
      const deep = 13
      const y = Math.max(track.heightAt(x0 + 1), track.heightAt(mid), track.heightAt(x1 - 1)) + 0.14
      const tone = [0x57504a, 0x6a4a3e, 0x4a4d57, 0x625a4c, 0x3f4450, 0x5c4140, 0x6b6459, 0x48525a][(r(6) * 8) | 0]
      const neon = palette[(r(7) * palette.length) | 0]
      // Osma lavha: bino burchagida, yo'lga perpendikulyar.
      const blades = r(8) < 0.9 ? 1 + +(r(9) > 0.45 && w > 9) : 0
      const [t0, n0] = [fresh(text.tall, r(10), hung), blades]
      const tallH = (p: Rect, wide: number) => (wide * p[3]) / p[2]
      const wide0 = 1 + r(11) * 0.5
      const h0 = Math.min(tallH(t0, wide0), high - SHOP - 0.4)
      const sx = x0 + 0.8 + r(12) * 1.2
      const sy = SHOP + 0.2 + h0 / 2
      put(houses, mid, y - ROOT, z + (side * deep) / 2, w, high + ROOT, deep, tone)
      houses.extra.own.push(r(13), 0, 0, out)
      houses.extra.sign.push(n0 ? sx - mid : 0, n0 ? sy : 4, n0 ? h0 / 2 : 0.5, 0)
      houses.extra.tint.push(...c.set(neon).toArray(), n0 ? 1 : 0.35)
      if (n0) {
        const reach = 0.35 + wide0 / 2
        const real = Math.min(wide0, (h0 * t0[2]) / t0[3])
        // Yon kamerada lavha devorga yopishtirilgan, aks holda faqat qirrasi ko'rinardi.
        if (this.round) sign(sx, y + sy, z + out * reach, 0.24, h0, real, t0, neon, 1, r(14) < 0.5 ? 0 : r(14) < 0.85 ? 1 : 2)
        else sign(sx + real / 2, y + sy, z + out * 0.3, real, h0, 0.24, t0, neon, 1, r(14) < 0.5 ? 0 : r(14) < 0.85 ? 1 : 2)
        if (this.round) for (const d of [-0.32, 0.32]) bit(sx, y + sy + d * h0, z + out * 0.2, 0.07, 0.07, 0.5, 0x1b1c20)
      }
      if (n0 > 1) {
        const t1 = fresh(text.tall, r(15), hung)
        const w1 = 0.8 + r(16) * 0.4
        const h1 = Math.min(tallH(t1, w1), high - SHOP - 0.4)
        const lift = Math.max(0, (high - SHOP - h1 - 0.5) * r(17))
        const [real, tone1, style] = [Math.min(w1, (h1 * t1[2]) / t1[3]), palette[(r(19) * palette.length) | 0], r(20) < 0.55 ? 0 : 1]
        if (this.round) sign(x1 - 1 - r(18) * 1.6, y + SHOP + 0.2 + lift + h1 / 2, z + out * (0.35 + w1 / 2), 0.22, h1, real, t1, tone1, 0.95, style)
        else sign(x1 - 1.4 - r(18), y + SHOP + 0.2 + lift + h1 / 2, z + out * 0.3, real, h1, 0.22, t1, tone1, 0.95, style)
      }
      const spot: Spot = { x0, w, y, z, side, high, floors, seed: r(13), tone }
      if (this.fit) fits.city(spot, [...(n0 ? [sx] : []), ...(n0 > 1 ? [x1 - 1.4 - r(18)] : [])], this.sharp, (a) => r(100 + a))
      // Do'konlar peshtoqi.
      const shops = Math.max(1, Math.floor(w / 5.2))
      const sw = w / shops
      for (let s = 0; s < shops; s++) {
        const q = (a: number) => hash(k * 977 + i * 13 + s, seed + 60 + a)
        const at = x0 + (s + 0.5) * sw
        const part = fresh(text.wide, q(1), lately)
        const len = Math.min(sw - 0.5, 0.84 * (part[2] / part[3]))
        sign(at, y + 3.64, z + out * 0.1, len, 0.86, 0.14, part, palette[(q(2) * palette.length) | 0], 0.9, q(3) < 0.4 ? 0 : q(3) < 0.75 ? 1 : 2)
        shineOn(at, y + 1.7, z, sw * 0.86, 3, 0.05, q(4) < 0.5 ? 0xffb068 : q(4) < 0.8 ? 0xffd9b0 : 0xa8dcff, 0.62)
        if (this.fit) {
          fits.shop(spot, at, sw, [0x3b5a50, 0x6b2f2a, 0x2c3d57, 0x3a3532, 0x7a6a4c][(q(7) * 5) | 0], q(5) < 0.55 ? [0xb8403a, 0x2f7d6d, 0x3a639c, 0xc98430][(q(6) * 4) | 0] : null, q(5) > 0.3 && q(8) < 0.3 ? [0xb8403a, 0x2f7d6d, 0xc98430][(q(9) * 3) | 0] : null)
          fits.put('pilyastr', side, clamp(x0 + s * sw, x0 + 0.3, x1 - 0.3), y, z, 0x8c8478)
          if (s === shops - 1) fits.put('pilyastr', side, x1 - 0.3, y, z, 0x8c8478)
        } else if (q(5) < 0.42) bit(at, y + 3.05, z + out * 0.62, sw - 0.5, 0.07, 1.35, [0x9c2f2a, 0x1f5f55, 0x2a4a7a, 0xa36a22][(q(6) * 4) | 0], 0, Math.round(sw * 1.6), out * -0.32)
      }
      // Karniz, konditsionerlar, tomdagi idish va antenna.
      if (!this.fit) {
        bit(mid, y + high + 0.02, z + out * 0.1, w + 0.14, 0.24, 0.5, tone)
        bit(mid, y + SHOP + 0.02, z + out * 0.09, w, 0.16, 0.34, tone)
      }
      for (let a = 0; a < floors * 1.2; a++) {
        const q = (n: number) => hash(k * 389 + i * 29 + a, seed + 80 + n)
        if (q(1) < 0.35) continue
        bit(x0 + 1.4 + q(2) * (w - 2.8), y + SHOP + (Math.floor(q(3) * floors) + 0.16) * FLOOR + 0.1, z + out * 0.2, 0.78, 0.52, 0.32, 0x4c4d51)
      }
      if (r(21) > 0.5) bit(mid + (r(22) - 0.5) * w * 0.5, y + high + 0.8, z + side * 4, 1.7, 1.5, 1.7, 0x3a3c42)
      if (r(23) > 0.6) bit(x0 + 2 + r(24) * 3, y + high + 1.7, z + side * 2, 0.06, 3.4, 0.06, 0x202226)
      // Baland uy tomida qizil ogohlantirish chirog'i.
      if (floors > 6) bit(mid, y + high + 0.4, z + side * 1, 0.22, 0.22, 0.22, 0xff2a1a, 3)
    }
  }

  /** Faqat aks: do'kon oynasi, fonar yoki alanga. */
  private shineOn(to: Build, x: number, y: number, z: number, w: number, h: number, l: number, tone: number, power: number): void {
    to.matrix.push(new THREE.Matrix4().makeScale(w, h, l).setPosition(x, y, z))
    to.extra.part.push(0, 0, 1, 1); to.extra.tint.push(...new THREE.Color(tone).toArray(), power); to.extra.foot.push(this.track.heightAt(x), 3)
  }

  private bit(to: Build, x: number, y: number, z: number, w: number, h: number, l: number, tone: number, shine = 0, stripes = 0, turn?: THREE.Matrix4): void {
    const m = new THREE.Matrix4().makeScale(w, h, l)
    if (turn) m.premultiply(turn)
    to.matrix.push(m.setPosition(x, y, z)); to.color.push(tone); to.extra.shine.push(shine, stripes)
  }

  /** Fonar ostidagi yorug' dog': yer qiyaligiga yopishib yotadi. */
  private spot(to: Build, x: number, y: number, z: number, size: number, tone: number): void {
    const slope = Math.atan((this.track.heightAt(x + 1) - this.track.heightAt(x - 1)) / 2)
    to.matrix.push(new THREE.Matrix4().makeRotationZ(slope).multiply(new THREE.Matrix4().makeScale(size, 1, size)).setPosition(x, y, z)); to.color.push(tone)
  }

  /** Fonarlar: ikki tomonda navbat bilan. */
  private lamps(k: number, side: 1 | -1, bits: Build, mirrors: Build, cones: Build, pools: Build): void {
    const { lamp } = this.style
    if (!lamp) return
    const { every: step, kind } = lamp
    const out = -side
    for (let i = Math.ceil((k * LONG) / step) - 1; i * step < (k + 1) * LONG; i++) {
      const lx = i * step + (side > 0 ? step / 2 : 0)
      const tone = lamp.cold && Math.abs(i) % 3 === 1 ? lamp.cold : lamp.tone
      if (lx < k * LONG || lx >= (k + 1) * LONG || !this.free(lx - 1, lx + 1)) continue
      const y = this.track.heightAt(lx) + 0.12
      const z = side * (ROAD + 1.75)
      if (kind === 'arm') {
        // Kamera 7 metrcha balandda yuradi: chiroq undan yuqorida turadi, ko'rinishni to'smaydi.
        const top = 8.6 + this.clear(lx, 8.6)
        this.bit(bits, lx, y + top / 2, z, 0.14, top, 0.14, 0x23252a)
        this.bit(bits, lx, y + 0.35, z, 0.26, 0.7, 0.26, 0x1c1e22)
        this.bit(bits, lx, y + top - 0.02, z + out * 0.95, 0.09, 0.09, 2, 0x23252a)
        this.bit(bits, lx, y + top - 0.08, z + out * 1.9, 0.32, 0.1, 0.76, tone, 5)
        cones.matrix.push(new THREE.Matrix4().makeScale(3.9, top - 0.2, 3.9).setPosition(lx, y + top - 0.12, z + out * 1.9))
        this.shineOn(mirrors, lx, y + top - 1.9, z + out * 1.9, 0.08, 4, 1.3, tone, 1.5)
      } else {
        // Eski uslubdagi fonus: past ustun, to'rt qirrali chiroq, qalpoqcha.
        this.bit(bits, lx, y + 1.5, z, 0.12, 3, 0.12, 0x241d18)
        this.bit(bits, lx, y + 0.2, z, 0.34, 0.5, 0.34, 0x2a221c)
        this.bit(bits, lx, y + 3.28, z, 0.3, 0.46, 0.3, tone, 4.2)
        for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [-0.17, 0.17], [0.17, 0.17]]) this.bit(bits, lx + a, y + 3.28, z + b, 0.035, 0.5, 0.035, 0x1c1713)
        this.bit(bits, lx, y + 3.58, z, 0.46, 0.1, 0.46, 0x241d18)
        cones.matrix.push(new THREE.Matrix4().makeScale(2.6, 3.3, 2.6).setPosition(lx, y + 3.4, z))
        this.spot(pools, lx, y + (this.style.pave === null ? -0.02 : 0.07), z, this.style.pool ? 4.2 : 6.4, this.style.pool ? 0x6b3f18 : tone)
        this.shineOn(mirrors, lx, y + 2.9, z, 0.08, 2.2, 1.1, tone, 1.25)
      }
    }
  }

  /** Shu bo'lakdagi uylarning joyi: [tartibi, boshlanishi, eni]. */
  private plots(k: number, side: 1 | -1, empty = false): [i: number, x: number, w: number][] {
    const { track, style: { house } } = this
    const seed = track.seed * 23 + (side > 0 ? 900 : 0)
    const end = (k + 1) * LONG
    const taken = this.madrasas(k * LONG, end, side)
    const out: [number, number, number][] = []
    let x = k * LONG + hash(k, seed + 1) * house.gap[1]
    for (let i = 0; x < end - house.wide[0]; i++) {
      const r = (a: number) => hash(k * 131 + i, seed + 10 + a)
      let w = Math.min(end - x - 0.2, house.wide[0] + r(1) * (house.wide[1] - house.wide[0]))
      // Tik qiyalikda uy torroq bo'ladi: poydevori ochilib qolmaydi.
      if (Math.abs(track.heightAt(x) - track.heightAt(x + w)) > 3.2) w = Math.min(w, house.wide[0] * 0.75)
      const [x0, x1] = [x, x + w]
      x = x1 + house.gap[0] + r(2) * (house.gap[1] - house.gap[0]) + 0.05
      if (r(3) > house.chance !== empty || !this.free(x0, x1) || taken.some((m) => x1 > m - 25 && x0 < m + 25)) continue
      out.push([i, x0, w])
    }
    return out
  }

  /** Qishloqdagi yo'l bo'yi do'konlari: uysiz qolgan, tekisroq joylarda. */
  private stalls(k: number, side: 1 | -1): [x: number, z: number, seed: number][] {
    if (!this.fit || this.style.mode !== Mode.Village) return []
    const at = this.track.heightAt.bind(this.track)
    return this.plots(k, side, true).filter(([i, x0, w]) => w > 8 && hash(k * 131 + i, this.track.seed + 61) < 0.75 && Math.abs(at(x0 + w / 2 - 3.3) - at(x0 + w / 2 + 3.3)) < 1.3)
      .map(([i, x0, w]) => [x0 + w / 2, side * (this.front + 1.6), k * 131 + i])
  }

  /** Bu joyda uy yoki do'kon turibdimi: daraxt uy ichidan o'sib chiqmaydi. */
  busy(x: number, side: 1 | -1, margin: number): boolean {
    const k = Math.floor(x / LONG)
    return [k - 1, k, k + 1].some((q) => Math.abs(x - (q + 0.5) * LONG) < LONG / 2 + margin && (this.plots(q, side).some(([, at, w]) => x > at - margin && x < at + w + margin) || this.stalls(q, side).some(([at]) => Math.abs(x - at) < 3.7 + margin)))
  }

  /** Eski shahar, qishloq, tog' yoki zavod uylari. */
  private hamlet(k: number, side: 1 | -1, houses: Build, bits: Build, signs: Build, mirrors: Build, roofs: Build, domes: Build, smoke: Build, boats: Build, fits: Fittings): void {
    const { track, style, text } = this
    const { house, roof, neon, mode } = style
    const seed = track.seed * 23 + (side > 0 ? 900 : 0)
    const out = -side
    const [tall, wide] = [text.tall.filter((_, i) => mode !== Mode.Old || OLD.has(TALL[i])), text.wide.filter((_, i) => mode !== Mode.Old || OLD.has(WIDE[i]))]
    const stilts = style.extra.includes('stilts')
    const [lately, hung]: Rect[][] = [[], []]
    for (const [x, z, n] of this.stalls(k, side)) {
      const y = Math.max(track.heightAt(x - 3.3), track.heightAt(x), track.heightAt(x + 3.3)) - 0.08
      fits.put('dokon', side, x, y, z, 0xffffff, [1, 1, 1], 0, 0.16)
      this.bit(bits, x, y - 0.75, z + side * 1.15, 6.4, 1.6, 5.5, 0x6f6a60)
      const part = wide[[1, 6, 14][(hash(n, 7) * 3) | 0]]
      this.sign(signs, mirrors, x, y + 2.72, z + out * 1.32, Math.min(5.2, 0.56 * (part[2] / part[3])), 0.56, 0.06, part, 0xffc46a, 0.75, 0)
      for (const e of [-1.6, 1.6]) this.bit(bits, x + e, y + 2.62, z + out * 0.6, 0.14, 0.12, 0.14, 0xffb765, 4)
      this.bit(bits, x, y + 3.16, z + side * 2, 4.6, 0.05, 0.16, 0xffc98a, 2.4)
      this.shineOn(mirrors, x, y + 1.7, z, 5, 2.4, 0.05, 0xffa250, 0.7)
    }
    for (const [i, x0, w] of this.plots(k, side)) {
      const r = (a: number) => hash(k * 131 + i, seed + 10 + a)
      const [x1, mid] = [x0 + w, x0 + w / 2]
      const floors = Math.round(house.floors[0] + r(4) ** 1.2 * (house.floors[1] - house.floors[0]))
      const rise = stilts ? 1.7 : 0
      const high = mode === Mode.Old ? SHOP + floors * FLOOR + 1.1 : mode === Mode.Works ? 6.5 + floors * 1.6 : (stilts ? 0.06 : 0.75) + floors * 2.8 + 0.1
      const z = side * (this.front + (mode === Mode.Old ? r(5) * 0.8 : r(5) * 5))
      const { deep } = house
      const y = (track.spans.length && !style.flat ? track.heightAt(mid) : Math.max(track.heightAt(x0 + 1), track.heightAt(mid), track.heightAt(x1 - 1))) + 0.1 + rise
      const tone = house.tones[(r(6) * house.tones.length) | 0]
      houses.matrix.push(new THREE.Matrix4().makeScale(w, high + ROOT, deep).setPosition(mid, y - ROOT, z + (side * deep) / 2))
      houses.color.push(tone)
      const portal = stilts || mode === Mode.Old && r(7) > 0.62 ? 1 : 0
      houses.extra.own.push(r(8), mode, portal, out); const bays = Math.max(1, Math.floor(w / 2.9))
      const door = Math.min(bays - 1, Math.floor(r(31) * bays))
      houses.extra.sign.push(door, 0, 0, 0); houses.extra.tint.push(1, 1, 1, 0)
      const face = z + out * 0.02
      const spot: Spot = { x0, w, y, z, side, high, floors, seed: r(8), tone }
      if (mode === Mode.Old) {
        const shops = arches(w)
        let board = 0
        for (let s = 0; s < shops; s++) this.shineOn(mirrors, x0 + (s + 0.5) * (w / shops), y + 1.6, z, (w / shops) * 0.8, 3, 0.05, 0xffa250, 0.6)
        if (r(9) < style.signs) {
          const part = fresh(wide, r(10), lately)
          const len = Math.min(w - 2, 0.8 * (part[2] / part[3]))
          board = len / 2 + 1.1
          this.sign(signs, mirrors, mid, y + SHOP + (portal ? 0.7 : 0.55), face + out * 0.14, len, 0.82, 0.12, part, neon[(r(11) * neon.length) | 0], 0.8, r(12) < 0.6 ? 0 : 1)
        }
        if (this.round && r(13) < style.signs * 0.7 && floors) {
          const part = fresh(tall, r(14), hung)
          const h = Math.min(high - SHOP - 0.6, 0.85 * (part[3] / part[2]))
          this.sign(signs, mirrors, x0 + 0.7, y + SHOP + 0.6 + h / 2, face + out * 0.75, 0.18, h, (h * part[2]) / part[3], part, neon[(r(15) * neon.length) | 0], 0.8, 0)
        }
        if (this.fit) fits.old(spot, board, (a) => r(100 + a))
        // Peshayvon ustunlari va osma fonuslar.
        for (let s = 0; s <= shops; s++) { this.bit(bits, x0 + s * (w / shops), y + 2.5, face + out * 0.14, 0.2, 0.34, 0.2, 0xffa850, 3.4); this.bit(bits, x0 + s * (w / shops), y + 2.74, face + out * 0.14, 0.26, 0.08, 0.28, 0x2a1c12) }
        if (!this.fit) this.bit(bits, mid, y + high + 0.02, z + out * 0.1, w + 0.2, 0.3, 0.6, tone)
        if (!this.fit) for (let s = 0; s < w / 0.9; s++) this.bit(bits, x0 + 0.45 + s * 0.9, y + high + 0.32, z + out * 0.05, 0.42, 0.42, 0.34, tone)
        if (r(16) > 0.55 && w > 10) {
          const size = 2.3 + r(17) * 1.7
          this.bit(bits, mid, y + high + 0.7, z + side * 5.2, size * 1.7, 1.8, size * 1.7, tone)
          domes.matrix.push(new THREE.Matrix4().makeScale(size, size * 1.12, size).setPosition(mid, y + high + 1.5, z + side * 5.2)); domes.color.push(roof.tones[(r(18) * roof.tones.length) | 0]); domes.extra.shine.push(0.1, -12)
          this.bit(bits, mid, y + high + 1.5 + size * 1.25, z + side * 5.2, 0.1, 0.9, 0.1, 0xd8b45a, 0.3)
        }
      } else if (roof.kind === 'gable') {
        // Ikki nishabli tom: uchburchak devori ko'chaga qaragan.
        const peak = w * 0.42
        const [slope, lean] = [Math.hypot(w / 2 + 0.7, peak * ((w / 2 + 0.7) / (w / 2))), Math.atan2(peak, w / 2)]
        roofs.matrix.push(new THREE.Matrix4().makeScale(w, peak, deep).setPosition(mid, y + high, z + (side * deep) / 2)); roofs.color.push(tone); roofs.extra.shine.push(0.03, 100 + w)
        for (const e of [-1, 1]) {
          const m = new THREE.Matrix4().makeRotationZ(-e * lean)
          const [cx, cy] = [mid + (e * (w / 2 + 0.7)) / 2, y + high + peak - (peak * ((w / 2 + 0.7) / (w / 2))) / 2]
          this.bit(bits, cx, cy + 0.1, z + (side * deep) / 2, slope, 0.2, deep + 1.7, roof.tones[(r(20) * roof.tones.length) | 0], 0, 1000 + Math.round(slope / 0.36) * 100 + Math.round((deep + 1.7) / 0.3), m)
        }
        // Mo'ri va undan chiqqan tutun.
        const [cx, cy, cz] = [mid + w * 0.24, y + high + peak * 0.75, z + side * deep * 0.6]
        const shade = roof.tones[(r(20) * roof.tones.length) | 0]
        if (this.fit) {
          fits.cottage(spot, door, stilts ? 0.06 : 0.75, mode === Mode.Village, shade)
          fits.put('mori', side, cx, cy - 1.05, cz)
          // Mansarda darchasi tomning ikki yonbag'rida: yo'ldan kelayotganda ham, ketayotganda ham ko'rinadi.
          if (w > 9.5 && r(41) < 0.8) for (const e of [-1, 1] as const) {
            const [dx, dz] = [mid + e * w * 0.3, z + side * 3.4]
            const dy = y + high + peak * 0.4 + 0.12 + (style.extra.includes('winter') ? 0.4 : 0)
            fits.put('tomcha', -1, dx, dy, dz, shade, [1, 1, 1], (e * Math.PI) / 2)
            if (r(42 + e) < 0.7) this.bit(bits, dx + e * 0.056, dy + 0.68, dz, 0.01, 0.84, 0.9, 0xffb060, 1.5)
          }
        } else {
          this.bit(bits, cx, cy, cz, 0.8, 2.4, 0.8, 0x6b4a3c)
          this.bit(bits, cx, cy + 1.22, cz, 0.98, 0.16, 0.98, 0x3f3833)
        }
        if (r(32) > 0.35) for (let s = 0; s < 6; s++) { smoke.matrix.push(new THREE.Matrix4().makeTranslation(cx, cy + 1.3, cz)); smoke.extra.phase.push(r(33) * 7 + s / 6) }
        if (mode === Mode.Village) { this.yard(bits, mirrors, x0 + (door + 0.5) * (w / bays), y, face, side, shade, fits); if (!this.fit) this.sills(bits, x0, w / bays, bays, door, y, face + out * 0.16, r); continue }
        // Ayvoncha: ustunlar va to'siq.
        const lift = stilts ? 0.02 : 0.55
        this.bit(bits, mid, y + lift, z + out * 0.95, w + 0.4, 0.14, 1.9, 0x4a3624)
        if (!this.fit) for (let s = 0; s <= 6; s++) this.bit(bits, x0 + 0.1 + (s * (w - 0.2)) / 6, y + lift + 0.5, z + out * 1.8, 0.09, 1, 0.09, 0x4a3220)
        const gate = x0 + (door + 0.5) * (w / bays)
        // Eshik ro'parasida to'siq ochiq: yo'lakka chiqiladi.
        for (const [a, b] of stilts ? [[x0 - 0.05, gate - 0.8], [gate + 0.8, x1 + 0.05]] : [[x0 - 0.05, x1 + 0.05]]) if (b > a) {
          const n = Math.max(1, Math.round((b - a) / 1.5))
          if (this.fit) for (let s = 0; s < n; s++) fits.put('tosiq', side, a + ((s + 0.5) * (b - a)) / n, y + lift + 0.02, z + out * 1.8, 0xffffff, [(b - a) / n / 1.5, 1, 1])
          else this.bit(bits, (a + b) / 2, y + lift + 0.95, z + out * 1.8, b - a, 0.09, 0.11, 0x5a3c26)
        }
        if (stilts) this.pier(bits, mirrors, boats, gate, y, Math.abs(z) - 1.9, side, r)
        for (const e of [-0.2, 0.2]) { this.bit(bits, mid + w * e, y + 2.65, z + out * 0.4, 0.2, 0.3, 0.2, 0xffa850, 4); this.shineOn(mirrors, mid + w * e, y + 2, z + out * 0.4, w * 0.3, 2.6, 0.05, 0xff9a48, 0.75) }
        if (stilts) for (let s = 0; s <= 3; s++) for (const d of [0.3, deep - 0.4]) this.bit(bits, x0 + 0.3 + (s * (w - 0.6)) / 3, y - 1.4, z + side * d + out * (d < 1 ? 1.9 : 0), 0.24, 3.2, 0.24, 0x2c2118)
      } else {
        // Sex: tomida mo'rilar, darvozadan tushgan olov rangli nur.
        const gates = Math.max(1, Math.floor(w / 8.5))
        for (let s = 0; s < gates; s++) this.shineOn(mirrors, x0 + (s + 0.5) * (w / gates), y + 2.2, z, 5, 4, 0.05, 0xff8a38, 0.8)
        this.bit(bits, mid, y + high + 0.05, z + out * 0.12, w + 0.2, 0.34, 0.5, 0x2a2b2d)
        if (this.fit) {
          fits.works(spot, gates)
          for (let s = 0; s < 3; s++) { const [fat, long] = [0.9 + 0.6 * r(25 + s), 3.6 + r(28 + s) * 5]; fits.put('mori_t', side, x0 + (0.2 + s * 0.3) * w, y + high - 0.1, z + side * (3 + r(22 + s) * 8), 0xffffff, [fat, long / 6, fat]) }
        } else for (let s = 0; s < 3; s++) this.bit(bits, x0 + (0.2 + s * 0.3) * w, y + high + 1.6, z + side * (3 + r(22 + s) * 8), 1 + r(25 + s), 3.2 + r(28 + s) * 5, 1 + r(25 + s), 0x34302c)
      }
    }
  }

  private sign(signs: Build, mirrors: Build, x: number, y: number, z: number, w: number, h: number, l: number, part: Rect, tone: number, power: number, style: number): void {
    const t = new THREE.Color(tone).toArray()
    const foot = this.track.heightAt(x)
    for (const [to, m] of [[signs, new THREE.Matrix4().makeScale(w, h, l)], [mirrors, new THREE.Matrix4().makeScale(w > l ? w * 1.1 : w, h * 1.12, l > w ? l * 1.7 : l)]] as const) {
      to.matrix.push(m.setPosition(x, y, z)); to.extra.part.push(...part); to.extra.tint.push(...t, power); to.extra.foot.push(foot, style)
    }
  }

  /** Madrasa har 330 metrda, ikki tomonda navbat bilan. Jar yoki ko'prikka to'g'ri kelsa, o'rnida oddiy ko'cha qoladi. */
  private madrasas(x0: number, x1: number, side: 1 | -1): number[] {
    if (!this.style.extra.includes('madrasa')) return []
    const every = 330
    const out: number[] = []
    for (let i = Math.floor((x0 - 260) / every); i * every + 40 < x1 + 40; i++) {
      if (this.round && (i & 1 ? 1 : -1) !== side) continue
      // Eng yaqin tekis joy: keng bino qiyalikka sig'maydi.
      const x = [0, 15, -15, 30, -30, 45, -45, 60, -60, 75, -75, 90, -90].map((d) => i * every + 150 + d).find((at) => {
        const h = [-26, -13, 0, 13, 26].map((d) => this.track.heightAt(at + d))
        return at > 40 && this.free(at - 27, at + 27) && Math.max(...h) - Math.min(...h) < 3
      })
      if (x !== undefined && x + 26 > x0 && x - 26 < x1) out.push(x)
    }
    return out
  }

  private madrasa(x: number, side: 1 | -1, houses: Build, bits: Build, mirrors: Build, domes: Build, towers: Build, g: THREE.Group, fits: Fittings): void {
    const y = Math.max(...[-24, -12, 0, 12, 24].map((d) => this.track.heightAt(x + d))) + 0.12
    const z = side * (this.front + 6)
    const out = -side
    const [tone, seed] = [0xb08a5c, hash(Math.round(x), 5)]
    const block = (cx: number, at: number, w: number, high: number, deep: number, extra: number) => {
      houses.matrix.push(new THREE.Matrix4().makeScale(w, high + ROOT, deep).setPosition(cx, y - ROOT, at + (side * deep) / 2))
      houses.color.push(tone); houses.extra.own.push(seed, Mode.Old, extra, out); houses.extra.sign.push(0, 0, 0, 0); houses.extra.tint.push(1, 1, 1, 0)
      this.bit(bits, cx, y + high + 0.05, at + out * 0.08, w + 0.24, 0.36, 0.6, tone)
    }
    if (this.gate) {
      const front = new THREE.Mesh(this.gate.clone(), this.porch)
      front.position.set(x, y, z)
      if (side > 0) front.rotation.y = Math.PI
      g.add(front)
    } else block(x, z, 17, 19, 8, 2)
    for (const e of [-1, 1]) {
      block(x + e * 14.2, z + side * 1.2, 11.4, SHOP + FLOOR + 1.1, 12, 0)
      if (this.fit) fits.old({ x0: x + e * 14.2 - 5.7, w: 11.4, y, z: z + side * 1.2, side, high: SHOP + FLOOR + 1.1, floors: 1, seed, tone }, 0, () => 1)
      else for (let s = 0; s < 12; s++) this.bit(bits, x + e * 14.2 - 5.2 + s * 0.95, y + SHOP + FLOOR + 1.45, z + side * 1.25, 0.44, 0.44, 0.34, tone)
      towers.matrix.push(new THREE.Matrix4().setPosition(x + e * 21.6, y - 0.3, z + side * 1.6))
      this.shineOn(mirrors, x + e * 21.6, y + 9, z + side * 1.6, 0.1, 15, 2.6, 0xffa858, 0.85)
      // Peshtoq oldidagi yerdan tepaga qaragan chiroqlar.
      this.bit(bits, x + e * 7, y + 0.2, z + out * 1.6, 0.5, 0.26, 0.36, 0xffc27a, 4)
    }
    this.bit(bits, x, y + 13, z + side * 13, 15, 9, 15, tone)
    domes.matrix.push(new THREE.Matrix4().makeScale(7, 8.4, 7).setPosition(x, y + 17.4, z + side * 13)); domes.color.push(0x1f9aa0); domes.extra.shine.push(0.12, -18)
    this.bit(bits, x, y + 26.6, z + side * 13, 0.16, 1.9, 0.16, 0xd8b45a, 0.4)
    this.shineOn(mirrors, x, y + 7, z, 12, 12, 0.05, 0xffa050, 0.9)
    // Maydoncha va zinalar.
    for (let s = 0; s < 3; s++) this.bit(bits, x, y - 0.28 + s * 0.14, z + out * (2.6 - s * 0.7), 20 - s * 1.6, 0.16, 5.2 - s * 1.4, 0x9a7d58)
  }

  /** Har xaritaning o'ziga xos katta narsalari. */
  /** Hovli: eshik oldidagi zina va soyabon, toshli yo'lak, soy ustidagi ko'prikcha va darvoza. */
  private yard(bits: Build, mirrors: Build, x: number, y: number, face: number, side: 1 | -1, tone: number, fits: Fittings): void {
    const out = -side
    const far = this.fit ? 0.5 : 0
    for (let s = 0; s < 3; s++) this.bit(bits, x, y - 0.1 - s * 0.25, face + out * (0.55 + far / 2 + s * 0.36), this.fit ? 2.7 : 1.9, 1.7, 1.1 + far, 0x8a867c)
    if (this.fit) fits.put('ayvoncha', side, x, y + 0.74, face, tone)
    else for (const e of [-0.85, 0.85]) this.bit(bits, x + e, y + 1.95, face + out * 1, 0.11, 2.4, 0.11, 0x5b4029)
    if (!this.fit) this.bit(bits, x, y + 3.2, face + out * 0.62, 2.3, 0.12, 1.5, tone, 0, 0, new THREE.Matrix4().makeRotationX(side * -0.32))
    this.bit(bits, x + 0.95, y + 2.75, face + out * 0.14, 0.2, 0.32, 0.2, 0xffa850, 4)
    this.bit(bits, x + 0.95, y + 2.95, face + out * 0.14, 0.28, 0.07, 0.28, 0x2a1c12)
    this.shineOn(mirrors, x, y + 1.8, face, 2.4, 2.6, 0.05, 0xff9a48, 0.75)
    const low = this.track.heightAt(x) - 0.12
    const lean = Math.atan((this.track.heightAt(x + 0.6) - this.track.heightAt(x - 0.6)) / 1.2)
    const flat = new THREE.Matrix4().makeRotationZ(lean)
    const from = Math.abs(face) - ROAD - 1.8
    for (let d = MID + 1.5, i = 0; d < from; d += 0.82, i++) this.bit(bits, x + (hash(i, x) - 0.5) * 0.24, low + 0.02, side * (ROAD + d), 0.95 + 0.25 * hash(i, x + 1), 0.08, 0.62, [0x8f8b80, 0x7d7a72, 0x9a958a][i % 3], 0, 0, flat)
    for (let s = -3; s <= 3; s++) this.bit(bits, x, low + 0.16, side * (ROAD + MID + s * 0.3), 1.6, 0.09, 0.27, s % 2 ? 0x7a5a3c : 0x6c4e33, 0, 0, flat)
    for (const e of [-0.8, 0.8]) {
      const up = low + Math.tan(lean) * e
      this.bit(bits, x + e, up + 0.62, side * (ROAD + MID), 0.07, 0.07, 2.1, 0x7a5a3c)
      for (const d of [-0.95, 0.95]) this.bit(bits, x + e, up + 0.3, side * (ROAD + MID + d), 0.08, 0.72, 0.08, 0x5e432c)
      this.bit(bits, x + e, up + 1, side * (ROAD + 2.5), 0.14, 2, 0.14, 0x5e432c)
    }
    this.bit(bits, x, low + 2.02, side * (ROAD + 2.5), 2.1, 0.13, 0.17, 0x6c4e33, 0, 0, flat)
  }

  /** Botqoq uyiga olib boradigan yog'och yo'lak: qoziqlar, arqon tutqich, uchida fonus va bog'langan qayiq. */
  private pier(bits: Build, mirrors: Build, boats: Build, x: number, floor: number, edge: number, side: 1 | -1, r: (a: number) => number): void {
    const low = this.track.heightAt(x) - 0.12
    const [from, to] = [1.35, edge - ROAD]
    const deck = (d: number) => low + 0.34 + (floor - low - 0.34) * clamp((d - to + 3.4) / 3.4, 0, 1)
    for (let d = from, i = 0; d < to; d += 0.43, i++) this.bit(bits, x + (hash(i, 7) - 0.5) * 0.08, deck(d), side * (ROAD + d), 1.4 + 0.14 * hash(i, 9), 0.07, 0.38, [0x6b5136, 0x5c452f, 0x77593a][i % 3])
    const step = (to - from) / Math.round((to - from) / 2.3)
    for (let d = from; d <= to + 0.01; d += step) for (const e of [-0.74, 0.74]) {
      this.bit(bits, x + e, deck(d) - 0.1, side * (ROAD + d), 0.13, 1.9, 0.13, 0x4a3726)
      if (d + step > to + 0.01) continue
      const [a, b] = [deck(d), deck(d + step)]
      const tilt = new THREE.Matrix4().makeRotationX(-side * Math.atan2(b - a, step))
      this.bit(bits, x + e, (a + b) / 2 + 0.74, side * (ROAD + d + step / 2), 0.045, 0.045, Math.hypot(step, b - a), 0x9a8560, 0, 0, tilt)
    }
    const near = side * (ROAD + from)
    this.bit(bits, x + 0.74, low + 1.44, near, 0.2, 0.3, 0.2, 0xffa850, 4)
    this.bit(bits, x + 0.74, low + 1.62, near, 0.28, 0.06, 0.28, 0x2a1c12)
    this.shineOn(mirrors, x + 0.74, low + 1.3, near, 0.08, 1.4, 0.7, 0xffa850, 0.9)
    if (r(34) < 0.25 || to < 7) return
    const [bx, bz] = [x + (r(35) < 0.5 ? -1 : 1) * 1.75, side * (ROAD + 3.6 + r(36) * 1.6)]
    const turn = new THREE.Matrix4().makeRotationY(Math.PI / 2 + (r(37) - 0.5) * 0.5)
    const y = this.track.heightAt(bx) - 0.12
    boats.matrix.push(turn.clone().setPosition(bx, y + 0.02, bz)); boats.color.push([0x6f4c2e, 0x3f5a58, 0x7a5a38][(r(38) * 3) | 0]); boats.extra.shine.push(0, 0)
    for (const e of [-0.6, 0.55]) this.bit(bits, bx - Math.sin(0) * e, y + 0.3, bz + e, 1, 0.05, 0.26, 0x8a6a48, 0, 0, turn.clone().multiply(new THREE.Matrix4().makeRotationY(-Math.PI / 2)))
    this.bit(bits, bx + 0.12, y + 0.44, bz, 2.6, 0.045, 0.06, 0xa08258, 0, 0, turn.clone().multiply(new THREE.Matrix4().makeRotationZ(0.07)))
  }

  /** Quvur: `along` o'qi bo'ylab yotadi, lean — yo'l qiyaligi. */
  private pipe(to: Build, x: number, y: number, z: number, r: number, long: number, tone: number, along: 'x' | 'y' | 'z', lean = 0): void {
    const m = new THREE.Matrix4()
    if (along === 'x') m.makeRotationZ(lean - Math.PI / 2)
    else if (along === 'z') m.makeRotationX(Math.PI / 2)
    to.matrix.push(m.multiply(new THREE.Matrix4().makeScale(r, long, r)).setPosition(x, y, z)); to.color.push(tone); to.extra.shine.push(0, 25)
  }

  /** Qorli dovon: tomlarda qalin qor va sumalaklar, chiroqli tizmalar, o'tin g'arami, kanat yo'li, yo'l chetida qor uyumi. */
  private winter(k: number, side: 1 | -1, g: THREE.Group, b: Record<'bits' | 'mirrors' | 'drums' | 'snows' | 'spikes' | 'rides' | 'panes', Build>): void {
    const { track, style } = this
    const { house } = style
    const h = (x: number) => track.heightAt(x)
    const out = -side
    const step = style.lamp?.every ?? 22
    this.drifts ??= bankMaterial(this.night, this.day, step)
    const heap = bank(k * LONG, (k + 1) * LONG, side, ROAD, h, (x) => !this.free(x - 0.5, x + 0.5), side > 0 ? step / 2 : 0)
    if (heap) { const mesh = new THREE.Mesh(heap, this.drifts); mesh.receiveShadow = true; g.add(mesh) }
    for (const [i, x0, w] of this.plots(k, side)) {
      const r = (a: number) => hash(k * 131 + i, track.seed * 23 + (side > 0 ? 900 : 0) + 10 + a)
      const floors = Math.round(house.floors[0] + r(4) ** 1.2 * (house.floors[1] - house.floors[0]))
      const high = 0.85 + floors * 2.8
      const z = side * (this.front + r(5) * 5)
      const mid = x0 + w / 2
      const y = Math.max(h(x0 + 1), h(mid), h(x0 + w - 1)) + 0.1
      const peak = w * 0.42
      const half = w / 2 + 0.7
      const [slope, lean] = [Math.hypot(half, peak * (half / (w / 2))), Math.atan2(peak, w / 2)]
      const [front, back] = [z + out * 0.85, z + side * (house.deep + 0.85)]
      const low = y + high + peak - peak * (half / (w / 2))
      for (const e of [-1, 1]) {
        const m = new THREE.Matrix4().makeRotationZ(-e * lean)
        this.bit(b.snows, mid + (e * half) / 2, (y + high + peak + low) / 2 + 0.42, (front + back) / 2, slope + 0.24, 0.52, Math.abs(back - front) + 0.24, 0xc2cfe6, 0.03, 40, m)
        // Sumalaklar: yon etakda va old qirrada.
        for (let s = 0; s < 13; s++) {
          const long = 0.18 + 0.62 * hash(s, i * 7 + k + e) ** 2
          b.spikes.matrix.push(new THREE.Matrix4().makeScale(0.045, long, 0.045).setPosition(mid + e * (half + 0.02), low + 0.02, front + (back - front) * ((s + 0.3 + 0.6 * hash(s, k + 3)) / 13))); b.spikes.color.push(0xc4dcf6); b.spikes.extra.shine.push(0.12, 0)
        }
        for (let s = 0; s < 8; s++) {
          const t = (s + 0.2 + 0.6 * hash(s, k + i)) / 8
          const long = 0.14 + 0.4 * hash(s, i * 5 + k + e + 40) ** 2
          b.spikes.matrix.push(new THREE.Matrix4().makeScale(0.04, long, 0.04).setPosition(mid + e * half * t, y + high + peak - peak * (half / (w / 2)) * t - 0.02, front + side * 0.04)); b.spikes.color.push(0xc4dcf6); b.spikes.extra.shine.push(0.12, 0)
        }
        // Peshtoq bo'ylab mayda iliq chiroqlar.
        if (r(41) > 0.3) for (let s = 0; s < 11; s++) {
          const t = (s + 0.5) / 11
          this.bit(b.bits, mid + e * half * t, y + high + peak - peak * (half / (w / 2)) * t - 0.16, front + out * 0.05, 0.09, 0.11, 0.09, r(42) > 0.55 ? [0xffb45a, 0xff5a48, 0x5fd08a, 0x5ab4ff][s % 4] : 0xffc070, 4.2)
        }
      }
      this.bit(b.snows, mid + w * 0.24, y + high + peak * 0.75 + 1.42, z + side * house.deep * 0.6, 1, 0.24, 1, 0xc2cfe6, 0.03, 40)
      // Ayvon chetida va zinada qor, ikkinchi qavatda balkon.
      this.bit(b.snows, mid, y + 1.62, z + out * 1.8, w + 0.1, 0.12, 0.2, 0xc2cfe6, 0.03, 40)
      if (floors > 1) {
        const at = y + 0.75 + 2.8
        this.bit(b.bits, mid, at, z + out * 0.6, w * 0.72, 0.12, 1.2, 0x4a3422)
        for (let s = 0; s <= 8; s++) this.bit(b.bits, mid + (s / 8 - 0.5) * w * 0.7, at + 0.5, z + out * 1.14, 0.07, 0.95, 0.07, 0x5a4029)
        this.bit(b.bits, mid, at + 0.98, z + out * 1.14, w * 0.72, 0.08, 0.1, 0x6b4c30)
        this.bit(b.snows, mid, at + 1.07, z + out * 1.14, w * 0.72, 0.1, 0.17, 0xc2cfe6, 0.03, 40)
      }
      // Devor yonidagi o'tin.
      if (r(43) > 0.4) {
        const [ox, base] = [x0 + w + 0.75, h(x0 + w + 0.75) - 0.1]
        for (let row = 0; row < 4; row++) for (let s = 0; s < 7 - (row % 2); s++) this.pipe(b.drums, ox, base + 0.18 + row * 0.3, z + side * (1.2 + (row % 2) * 0.17 + s * 0.34), 0.16, 1.1, [0x7a5a3a, 0x8b6a45, 0x684a2e][(s + row) % 3], 'x')
        this.bit(b.snows, ox, base + 1.42, z + side * 2.2, 1.3, 0.34, 2.7, 0xc2cfe6, 0.03, 40)
      }
    }
    if (side > 0) return
    // Kanat yo'li: uylar ortida, tomlardan baland. Kabinalar ikki tomonga suzib yuradi.
    const [a, c, far] = [k * LONG, (k + 1) * LONG, side * (ROAD + 31)]
    const [ya, yc] = [h(a) + 19, h(c) + 19]
    const tilt = (yc - ya) / LONG
    this.bit(b.bits, a, ya - 12, far, 0.7, 26, 0.7, 0x4a5464)
    this.bit(b.bits, a, ya + 0.35, far, 0.5, 0.4, 5.4, 0x4a5464)
    this.bit(b.snows, a, ya + 0.62, far, 0.7, 0.2, 5.6, 0xc2cfe6, 0.03, 40)
    this.bit(b.bits, a, ya + 1.1, far, 0.22, 0.22, 0.22, 0xff3a28, 5)
    for (const e of [-1, 1]) {
      this.bit(b.bits, (a + c) / 2, (ya + yc) / 2 + 0.12, far + e * 2.4, Math.hypot(LONG, yc - ya), 0.05, 0.05, 0x20242c, 0, 0, new THREE.Matrix4().makeRotationZ(Math.atan(tilt)))
      for (const s of [0, 1]) {
        const x = e > 0 ? a + s * 30 : c - s * 30
        for (const [to, tone, shine] of [[b.rides, [0xa83a2c, 0x2f6a94, 0xc08a2c, 0x3b7a5c][(((e > 0 ? k * 2 + s : 999 - k * 2 - s) % 4) + 4) % 4], 0], [b.panes, 0xffc478, 1.5]] as const) {
          to.matrix.push(new THREE.Matrix4().makeTranslation(x, ya + tilt * (x - a), far + e * 2.4)); to.color.push(tone); to.extra.shine.push(shine, 0); to.extra.ride.push(tilt, e * 30)
        }
      }
    }
  }

  /** Zavod hududi: quvurlar yo'lagi, sexlar orasida kolonnalar, shar idishlar, omborlar, chayqagichlar va mash'alalar. */
  private refinery(k: number, side: 1 | -1, b: Record<'bits' | 'mirrors' | 'drums' | 'cans' | 'balls' | 'fires' | 'jacks' | 'beams' | 'smoke', Build>): void {
    const { track } = this
    const seed = track.seed * 37 + (side > 0 ? 700 : 0)
    const h = (x: number) => track.heightAt(x)
    const can = (x: number, z: number, r: number, tall: number, tone: number, kind: Can) => {
      b.cans.matrix.push(new THREE.Matrix4().makeScale(r, tall + ROOT, r).setPosition(x, h(x) + (tall - ROOT) / 2, z)); b.cans.color.push(tone); b.cans.extra.own.push(hash(x, seed), kind, ROOT, 0)
    }
    const ball = (x: number, y: number, z: number, r: number, flat: number, tone: number) => {
      b.balls.matrix.push(new THREE.Matrix4().makeScale(r, r * flat, r).setPosition(x, y, z)); b.balls.color.push(tone); b.balls.extra.own.push(hash(x, seed + 1), flat < 0.9 ? Can.Tank : Can.Sphere, 0, 0)
    }
    const steam = (x: number, y: number, z: number, big: number) => { for (let s = 0; s < 6; s++) { b.smoke.matrix.push(new THREE.Matrix4().makeScale(big, big, big).setPosition(x, y, z)); b.smoke.extra.phase.push(hash(x, seed + 2) * 7 + s / 6) } }
    const torch = (x: number, z: number, tall: number, size: number) => {
      can(x, z, 0.42, tall, 0xb9b4ac, Can.Stack)
      this.pipe(b.drums, x, h(x) + tall + 0.3, z, 0.62, 0.9, 0x3a3532, 'y')
      b.fires.matrix.push(new THREE.Matrix4().makeScale(size * 0.62, size * 1.25, 1).setPosition(x, h(x) + tall + 0.6, z)); b.fires.extra.phase.push(hash(x, seed + 3))
      this.shineOn(b.mirrors, x, h(x) + tall * 0.7, z, 0.1, tall * 0.8, size * 0.7, 0xff7a24, 1.8)
    }
    // Quvurlar yo'lagi: temir ustunlar ustida beshta quvur yo'l bilan birga ketadi.
    if (hash(k, seed + 60) > 0.3) for (let i = 0; i < 6; i++) {
      const x = k * LONG + i * 10 + 5
      if (!this.free(x - 7, x + 7)) continue
      const lean = Math.atan((h(x + 5) - h(x - 5)) / 10)
      const [near, far] = [side * (ROAD + 8.6), side * (ROAD + 10.4)]
      const [px, py, mid] = [x - 5, h(x - 5), (near + far) / 2]
      for (const z of [near, far]) this.bit(b.bits, px, py + 2.7, z, 0.24, 6.6, 0.24, 0x3f4549)
      for (const y of [4.7, 5.9]) this.bit(b.bits, px, py + y, mid, 0.2, 0.22, 2.3, 0x3f4549)
      const long = 10.1 / Math.cos(lean)
      ;[[-0.62, 5.06, 0.25, 0x84898c], [0.02, 5.02, 0.21, 0x93452c], [0.6, 5.08, 0.27, 0x9aa0a4], [-0.4, 6.27, 0.26, 0xa38238], [0.35, 6.21, 0.2, 0x46707a]].forEach(([d, y, r, tone], n) => {
        this.pipe(b.drums, x, (h(x - 5) + h(x + 5)) / 2 + y, mid + side * d, r, long, tone, 'x', lean)
        if ((i + n) % 3 === 0) this.pipe(b.drums, x + n - 2, h(x + n - 2) + y, mid + side * d, r * 1.35, 0.2, tone, 'x', lean)
      })
      const cold = (i + k) % 2 !== 0
      this.bit(b.bits, px, py + 4.5, near - side * 0.2, 0.6, 0.1, 0.2, cold ? 0xc4e4ff : 0xffb060, 4.6)
      this.shineOn(b.mirrors, px, py + 4, near, 0.08, 2.6, 1, cold ? 0x8fc8ff : 0xffa04a, 0.95)
    }
    // Yer yaqinidagi klapanlardan bug' chiqadi.
    if (hash(k, seed + 64) > 0.35) { const x = k * LONG + hash(k, seed + 65) * LONG; if (this.free(x - 2, x + 2)) steam(x, h(x) + 0.7, side * (ROAD + 7.4), 1.15) }
    // Sexlar devoridagi quvurlar va tomdagi havo tortgichlar.
    for (const [i, x0, w] of this.plots(k, side)) {
      const r = (a: number) => hash(k * 131 + i, track.seed * 23 + (side > 0 ? 900 : 0) + 10 + a)
      const { floors: [low, top] } = this.style.house
      const high = 6.5 + Math.round(low + r(4) ** 1.2 * (top - low)) * 1.6
      const face = side * (ROAD + this.style.front + r(5) * 5)
      const y = Math.max(h(x0 + 1), h(x0 + w / 2), h(x0 + w - 1))
      for (const [dx, t, tone] of [[0.5, 0.2, 0x84898c], [1.05, 0.13, 0x93452c], [w - 0.6, 0.24, 0x7a6a44]] as const) this.pipe(b.drums, x0 + dx, y + high / 2 - 0.6, face - side * 0.32, t, high + 0.6, tone, 'y')
      this.pipe(b.drums, x0 + w / 2, y + 5.55, face - side * 0.34, 0.17, w - 1, 0x84898c, 'x')
      for (let s = 0; s < 3; s++) { const at = x0 + (0.22 + s * 0.28) * w; this.pipe(b.drums, at, y + high + 0.7, face + side * 4.5, 0.62, 1.4, 0x6e7477, 'y'); this.pipe(b.drums, at, y + high + 1.5, face + side * 4.5, 0.86, 0.22, 0x565c5f, 'y') }
    }
    for (const [i, x0, w] of this.plots(k, side, true)) {
      const r = (a: number) => hash(k * 131 + i, seed + 80 + a)
      const x = x0 + w / 2
      const front = ROAD + this.style.front
      const kind = (r(1) * 4) | 0
      if (kind === 0) {
        // Kolonnalar to'dasi: maydonchali, quvurlar bilan ulangan.
        ;([[-w * 0.3, 4, 1.25, 17 + r(2) * 5, 0xa3a7a6], [w * 0.02, 7.5, 1.7, 22 + r(3) * 6, 0xb3aea2], [w * 0.32, 4.6, 0.95, 13 + r(4) * 5, 0x8f999c]] as const).forEach(([dx, dz, R, tall, tone], n) => {
          const [cx, cz] = [x + dx, side * (front + dz)]
          const y = h(cx)
          can(cx, cz, R, tall, tone, Can.Column)
          ball(cx, y + tall, cz, R, 0.6, tone)
          for (let up = 5.2; up < tall - 1; up += 5.2) this.pipe(b.drums, cx, y + up, cz, R + 0.7, 0.12, 0x34393d, 'y')
          this.pipe(b.drums, cx + R + 0.35, y + tall * 0.52, cz - side * 0.3, 0.17, tall * 1.04, [0x93452c, 0x84898c, 0xa38238][n], 'y')
          if (n) this.pipe(b.drums, cx - w * 0.16, y + tall * (0.42 + n * 0.12), cz, 0.2, w * 0.36, 0x84898c, 'x')
          this.bit(b.bits, cx, y + tall + R * 0.6 + 0.2, cz, 0.26, 0.36, 0.26, 0xff2a18, 6)
          this.shineOn(b.mirrors, cx, y + tall * 0.5, cz, 0.1, tall * 0.8, R * 1.8, n === 1 ? 0xffa050 : 0x9ccfff, 0.55)
        })
        steam(x + w * 0.02, h(x) + 23, side * (front + 7.5), 2.4)
      } else if (kind === 1) {
        for (const e of [-1, 1]) {
          const R = Math.min(4.3, w * 0.24)
          const [cx, cz] = [x + e * w * 0.27, side * (front + 6)]
          const y = h(cx) + R + 2.2
          ball(cx, y, cz, R, 1, 0xb4b8b6)
          for (let s = 0; s < 8; s++) { const a = (s / 8) * 6.283 + 0.3; this.pipe(b.drums, cx + Math.cos(a) * R * 0.94, y - R * 0.5 - 2.2, cz + Math.sin(a) * R * 0.94, 0.17, R + 5.4, 0x5a6064, 'y') }
          this.pipe(b.drums, cx, y - R * 0.98, cz, 0.3, 3, 0x93452c, 'y')
          this.shineOn(b.mirrors, cx, y, cz, 0.1, R * 1.7, R * 1.3, 0xffa858, 0.5)
        }
      } else if (kind === 2) {
        const R = Math.min(7.2, w * 0.4)
        const [cz, y] = [side * (front + R + 1), h(x)]
        can(x, cz, R, 8.6, [0xb7b2a6, 0x9aa5a6, 0xa8998a][(r(5) * 3) | 0], Can.Tank)
        ball(x, y + 8.6, cz, R, 0.16, 0x8f8d86)
        this.pipe(b.drums, x - R * 0.5, y + 0.7, side * (front - 0.6), 0.24, w * 0.8, 0x93452c, 'x')
        this.shineOn(b.mirrors, x, y + 5, side * front, 0.1, 6, R, 0xffa858, 0.5)
      } else for (const e of [-1, 1]) {
        const [cx, cz] = [x + e * w * 0.27, side * (front + 3.2 + r(6 + e) * 3)]
        const y = h(cx) - 0.1
        const m = new THREE.Matrix4().makeRotationY(side < 0 ? (r(9) - 0.5) * 0.7 : Math.PI + (r(9) - 0.5) * 0.7).multiply(new THREE.Matrix4().makeScale(1.4, 1.4, 1.4)).setPosition(cx, y, cz)
        b.jacks.matrix.push(m); b.jacks.color.push(this.drawn ? 0xffffff : 0x3c4246); b.jacks.extra.shine.push(0, 25)
        b.beams.matrix.push(m); b.beams.color.push([0xc8401f, 0xd69a1e, 0x2f7f9c][(r(10) * 3) | 0]); b.beams.extra.shine.push(0.03, 25)
        // Projektor.
        this.bit(b.bits, cx + 5, y + 2.6, cz - side * 1.6, 0.12, 5.2, 0.12, 0x33383c)
        this.bit(b.bits, cx + 5, y + 5.2, cz - side * 1.6, 0.6, 0.32, 0.24, 0xcfe8ff, 5)
        this.shineOn(b.mirrors, cx + 5, y + 4.6, cz - side * 1.6, 0.08, 3, 1.2, 0x9ccfff, 1)
      }
      if (r(12) > 0.45) torch(x0 + w * r(13), side * (front + 13 + r(14) * 4), 17 + r(15) * 9, 7 + r(16) * 3)
    }
    const far = k * LONG + hash(k, seed + 62) * LONG
    if (hash(k, seed + 61) > 0.5 && this.free(far - 1, far + 1)) torch(far, side * (ROAD + this.style.front + 21), 22 + hash(k, seed + 63) * 9, 8.5)
  }

  /** Deraza tagidagi gul qutilari. */
  private sills(bits: Build, x0: number, bay: number, bays: number, door: number, y: number, z: number, r: (a: number) => number): void {
    const bloom = [0xc23a4c, 0xe6ddd0, 0xd98a2e, 0xc8527e]
    for (let i = 0; i < bays; i++) {
      if (i === door) continue
      const x = x0 + (i + 0.5) * bay
      this.bit(bits, x, y + 1.46, z, 1.3, 0.2, 0.26, 0x5e432c)
      this.bit(bits, x, y + 1.6, z, 1.2, 0.14, 0.24, 0x3f6a2c)
      const first = (r(40) * 4) | 0
      for (let s = 0; s < 6; s++) this.bit(bits, x - 0.5 + s * 0.2, y + 1.7 + 0.05 * (s % 2), z + (s % 3 - 1) * 0.04, 0.15, 0.13, 0.17, bloom[(first + (s % 2)) % 4])
    }
  }

  private extras(k: number, g: THREE.Group, bits: Build, mirrors: Build, drums: Build): void {
    const { track, style } = this
    const [from, seed] = [k * LONG, track.seed * 31]
    if (style.extra.includes('pipes')) {
      // Yo'l ustidan o'tgan quvurlar ko'prigi.
      const x = from + 22 + hash(k, seed) * 10
      if (this.round && hash(k, seed + 1) > 0.34 && this.free(x - 3, x + 3)) {
        const rise = this.clear(x, 8)
        const y = track.heightAt(x) + rise
        const half = ROAD + 3.4
        for (const e of [-1, 1]) for (const d of [-1.3, 1.3]) this.bit(bits, x + d, y + 5.2 - rise / 2, e * half, 0.3, 11 + rise, 0.3, 0x3f4549)
        for (const e of [-1, 1]) for (let s = rise > 2 ? -1 : 0; s < 4; s++) this.bit(bits, x, y + 1.6 + s * 2.4, e * half, 2.6, 0.16, 0.2, 0x3f4549)
        for (const e of [-1, 1]) for (let s = 0; s < 3; s++) this.bit(bits, x, y + 2.8 + s * 2.4, e * half, 0.12, 3.5, 0.12, 0x3f4549, 0, 0, new THREE.Matrix4().makeRotationZ(s % 2 ? 0.82 : -0.82))
        ;[[-0.8, 9.05, 0.38, 0x93452c], [0.25, 9.15, 0.5, 0x84898c], [1.15, 8.95, 0.26, 0xa38238], [-0.3, 10.15, 0.34, 0x46707a], [0.75, 10.1, 0.3, 0x84898c]].forEach(([d, h, t, tone]) => {
          this.pipe(drums, x + d, y + h, 0, t, half * 2 + 9, tone, 'z')
          for (const e of [-0.62, 0, 0.62]) this.pipe(drums, x + d, y + h, e * half, t * 1.28, 0.16, tone, 'z')
        })
        this.bit(bits, x, y + 8.35, 0, 3, 0.2, half * 2 + 1, 0x363b3f)
        this.bit(bits, x - 1.5, y + 9.35, 0, 0.05, 0.05, half * 2, 0xb89030)
        for (let s = -3; s <= 3; s++) { const cold = s % 2 !== 0; this.bit(bits, x - 1.5, y + 8.1, s * 2.3, 0.16, 0.16, 0.5, cold ? 0xbfe2ff : 0xffa040, 4.5); this.shineOn(mirrors, x - 1.5, y + 7.4, s * 2.3, 0.08, 2, 0.9, cold ? 0x8fc8ff : 0xff9a40, 1) }
      }
    }
    if (style.extra.includes('arches') && this.round) {
      const every = 170
      const i = Math.ceil((from - 95) / every)
      const x = i * every + 95
      if (x >= from && x < from + LONG && this.free(x - 8, x + 8)) g.add(this.arch(x, i))
    }
    if (style.extra.includes('balloons')) for (let i = 0; i < 2; i++) {
      const r = (a: number) => hash(k * 7 + i, seed + 40 + a)
      if (r(1) > 0.5) continue
      this.balloon(g, from + r(2) * LONG, track.heightAt(from) + 15 + r(3) * 30, (r(4) < 0.5 ? -1 : 1) * (34 + r(5) * 90), 5.5 + r(6) * 2.5, (r(7) * 4) | 0)
    }
  }

  /** Yo'l ustidagi tabiiy tosh ravoq. */
  private arch(x: number, i: number): THREE.Mesh {
    const g = new THREE.TorusGeometry(ROAD + 5.6, 3.2, 26, 110, Math.PI)
    const p = g.attributes.position as THREE.BufferAttribute
    const col = new Float32Array(p.count * 3)
    const c = new THREE.Color()
    const BANDS = [0x9c4d35, 0xb5623f, 0xc87a50, 0x8a4230, 0xd59468, 0xa8553a]
    for (let n = 0; n < p.count; n++) {
      const [a, b, d] = [p.getX(n), p.getY(n), p.getZ(n)]
      // Silliq shovqin: yirik bukilishlar ustida mayda qirralar, gorizontal qatlamlar bo'rtib turadi.
      const wave = (q: number, cell: number) => {
        const [x0, y0, z0] = [a / cell + q * 9.1 + i * 3.7, b / cell + q * 4.3, d / cell + q * 7.7]
        const [m, l, o] = [Math.floor(x0), Math.floor(y0), Math.floor(z0)]
        const s = (t: number) => t * t * (3 - 2 * t)
        const [fx, fy, fz] = [s(x0 - m), s(y0 - l), s(z0 - o)]
        const h = (e: number, f: number, k: number) => hash((m + e) * 71 + (l + f) * 1013 + (o + k) * 9176, 7 + q)
        const mixed = (k: number) => { const t = h(0, 0, k) + (h(1, 0, k) - h(0, 0, k)) * fx; const u = h(0, 1, k) + (h(1, 1, k) - h(0, 1, k)) * fx; return t + (u - t) * fy }
        return mixed(0) + (mixed(1) - mixed(0)) * fz - 0.5
      }
      const far = 1 + (1 - Math.min(1, b / (ROAD + 9))) * 0.34
      const push = 3.4 * wave(1, 4.6) + 1.5 * wave(2, 1.7) + 0.5 * Math.sin((b + 1.2 * wave(4, 3)) * 3.1)
      const [rx, ry] = [a / Math.hypot(a, b), b / Math.hypot(a, b)]
      // Ichki tomoni yo'lga bosib kirmaydi.
      const outward = Math.max(push, Math.hypot(a, b) < ROAD + 4 ? 0.1 : -1.4)
      p.setXYZ(n, (a + rx * outward) * far, b + ry * outward * 0.9 - 1, d * (1.15 + 0.6 * far) + (d < 0 ? -1 : 1) * Math.abs(2.4 * wave(3, 3.1)))
      const layer = (p.getY(n) + 1.6 * wave(5, 7)) / 1.35
      const [one, two] = [BANDS[Math.abs(Math.floor(layer)) % 6], BANDS[Math.abs(Math.floor(layer) + 1) % 6]]
      c.set(one).lerp(new THREE.Color(two), Math.max(0, (layer - Math.floor(layer)) * 5 - 4)).multiplyScalar(0.78 + 0.5 * (wave(6, 0.8) + 0.5)).toArray(col, n * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.rotateY(Math.PI / 2).translate(x, this.track.heightAt(x), 0)
    g.computeVertexNormals()
    const mesh = new THREE.Mesh(g, this.rock)
    mesh.castShadow = mesh.receiveShadow = true
    return mesh
  }

  private balloon(g: THREE.Group, x: number, y: number, z: number, size: number, kind: number): void {
    const pal = [[0xd8433a, 0xf4e9d8], [0x2f6fb5, 0xf2c94c], [0xe08a2e, 0x7a2f4f], [0x2f9a8a, 0xf4e9d8]][kind]
    const ball = new THREE.SphereGeometry(size, 24, 18)
    const p = ball.attributes.position as THREE.BufferAttribute
    const col = new Float32Array(p.count * 3)
    const c = new THREE.Color()
    for (let n = 0; n < p.count; n++) {
      const [a, b, d] = [p.getX(n), p.getY(n), p.getZ(n)]
      const t = b < 0 ? 1 + (b / size) * 0.46 * Math.min(1, -b / size + 0.25) : 1
      p.setXYZ(n, a * t, b < 0 ? b * 1.32 : b, d * t)
      c.set(pal[Math.floor(((Math.atan2(d, a) / 6.2832) * 12 + 12)) % 2]).toArray(col, n * 3)
    }
    ball.setAttribute('color', new THREE.BufferAttribute(col, 3))
    ball.computeVertexNormals()
    const wide = size * 0.13
    const rope = [-1, 1].flatMap((i) => [-1, 1].map((j): [THREE.BufferGeometry, Paint] => [new THREE.CylinderGeometry(0.03, 0.03, size * 0.4, 4).rotateX(j * 0.05).rotateZ(-i * 0.05).translate(i * wide * 1.1, -size * 1.42, j * wide * 1.1), 0x3a2c20]))
    const basket = join([[box(wide * 2, size * 0.17, wide * 2, 0, -size * 1.68), 0x6a4526], [box(wide * 2.2, size * 0.03, wide * 2.2, 0, -size * 1.59), 0x3a2618], ...rope])
    this.doubled(g, ball.translate(x, y, z), this.silk, x)
    this.doubled(g, basket.translate(x, y, z), this.rock, x)
  }

  /** Jismni va uning ko'zgudek suvdagi aksini qo'shadi. */
  private doubled(g: THREE.Group, part: THREE.BufferGeometry, material: THREE.Material, x: number): void {
    g.add(new THREE.Mesh(part, material))
    const low = part.clone()
    const p = low.attributes.position
    for (let n = 0; n < p.count; n++) p.setY(n, 2 * this.track.heightAt(x) - 0.24 - p.getY(n))
    low.computeBoundingSphere()
    const m = new THREE.Mesh(low, (this.still ??= ghostMaterial(this.track, 0.6)))
    m.renderOrder = 0.6
    m.frustumCulled = false
    g.add(m)
  }

  /** Sahro: simyog'ochlar, o'tovlar yonida gulxan, suv minorasi. */
  private caravan(k: number, side: 1 | -1, g: THREE.Group, b: Record<'bits' | 'mirrors' | 'fires' | 'pools' | 'drums', Build>): void {
    const h = (x: number) => this.track.heightAt(x)
    const r = (a: number) => hash(k * 13 + (side > 0 ? 5 : 0), this.track.seed * 43 + a)
    if (side < 0) for (const x of [k * LONG, k * LONG + 30]) {
      // Eski simyog'och: har 30 metrda, uchta simi bilan.
      const z = side * (ROAD + 5.2)
      const [y, next] = [h(x) - 0.1, h(x + 30) - 0.1]
      if (this.free(x - 1, x + 1)) this.bit(b.bits, x, y + 3.9, z, 0.2, 9.4, 0.2, 0x5a4230)
      this.bit(b.bits, x, y + 8, z, 0.14, 0.14, 2.3, 0x5a4230)
      for (const e of [-1, 0, 1]) {
        this.bit(b.bits, x, y + 8.17, z + e, 0.1, 0.2, 0.1, 0xb9c4c0)
        for (let s = 0; s < 6; s++) {
          const at = (u: number) => y + 8.25 + (next - y) * u - 4 * 0.75 * u * (1 - u)
          const [y0, y1] = [at(s / 6), at((s + 1) / 6)]
          this.bit(b.bits, x + (s + 0.5) * 5, (y0 + y1) / 2, z + e, Math.hypot(5, y1 - y0), 0.028, 0.028, 0x1c1612, 0, 0, new THREE.Matrix4().makeRotationZ(Math.atan2(y1 - y0, 5)))
        }
      }
    }
    const x = k * LONG + 14 + r(1) * 32
    if (!this.free(x - 12, x + 12) || this.busy(x, side, 13)) return
    const lean = Math.atan((h(x + 7) - h(x - 7)) / 14)
    if (r(2) < 0.42) {
      const z = side * (ROAD + 13 + r(3) * 3)
      for (const e of [-1, 1]) {
        const [hx, size] = [x + e * 5.4, 0.95 + 0.2 * r(4 + e)]
        const y = Math.min(h(hx - 2.4), h(hx + 2.4)) - 0.25
        g.add(new THREE.Mesh(yurt(-side).scale(size, size * 1.06, size).translate(hx, y, z), this.rock))
        this.bit(b.bits, hx, y + 0.98 * size, z - side * 2.47 * size, 0.86, 1.5, 0.06, 0xffb258, 1.9)
        this.bit(b.bits, hx, y + 3.48 * size, z, 0.72, 0.1, 0.72, 0xffb258, 2.2)
        this.shineOn(b.mirrors, hx, y + 1.4, z - side * 2.4, 1.6, 2.6, 0.1, 0xffa850, 0.9)
      }
      // Gulxan: g'o'lalar, olov, atrofida toshlar va yerga tushgan shu'la.
      const [fz, y] = [z - side * 5.2, h(x) - 0.1]
      for (let s = 0; s < 4; s++) this.bit(b.bits, x, y + 0.14 + 0.05 * s, fz, 1.1, 0.15, 0.15, 0x3a2416, 0, 0, new THREE.Matrix4().makeRotationY(s * 0.8))
      for (let s = 0; s < 9; s++) this.bit(b.bits, x + Math.cos(s * 0.7) * 0.82, y + 0.1, fz + Math.sin(s * 0.7) * 0.82, 0.3, 0.26, 0.26, 0x6a5448, 0, 0, new THREE.Matrix4().makeRotationY(s))
      b.fires.matrix.push(new THREE.Matrix4().makeScale(1.35, 2.3, 1).setPosition(x, y + 0.3, fz)); b.fires.extra.phase.push(r(9))
      this.spot(b.pools, x, y + 0.16, fz, 6.5, 0xff8a3a)
      this.shineOn(b.mirrors, x, y + 1.2, fz, 0.1, 2.4, 1.8, 0xff7a28, 1.5)
      for (const e of [-1, 1]) this.bit(b.bits, x + e * 2.3, y + 0.16 + Math.tan(lean) * e * 2.3, fz, 1.5, 0.07, 2.6, [0x8f2f28, 0x2f5a78][e < 0 ? 0 : 1], 0, 3, new THREE.Matrix4().makeRotationZ(lean))
    } else if (r(2) < 0.62) {
      // Suv minorasi va nov.
      const [z, y] = [side * (ROAD + 11), h(x) - 0.1]
      for (const e of [-1, 1]) for (const d of [-1, 1]) this.bit(b.bits, x + e * 1.35, y + 2.6, z + d * 1.35, 0.2, 6.4, 0.2, 0x5a4230)
      for (const at of [1.6, 3.6]) for (const d of [-1.35, 1.35]) { this.bit(b.bits, x, y + at, z + d, 2.9, 0.12, 0.12, 0x5a4230); this.bit(b.bits, x + d, y + at, z, 0.12, 0.12, 2.9, 0x5a4230) }
      this.pipe(b.drums, x, y + 7.1, z, 1.8, 2.8, 0x8a5a3a, 'y')
      for (const at of [6, 7.1, 8.2]) this.pipe(b.drums, x, y + at, z, 1.85, 0.12, 0x3f3a36, 'y')
      this.pipe(b.drums, x, y + 8.6, z, 1.95, 0.16, 0x5f4632, 'y')
      this.bit(b.bits, x + 3.4, y + 0.4, z - side * 1, 3, 0.55, 0.9, 0x5a4230)
      this.bit(b.bits, x + 3.4, y + 0.66, z - side * 1, 2.8, 0.06, 0.7, 0x5f8ea0)
    }
  }

  /** Ko'l bo'yidagi o'tovlar: yog'och supa ustida, yo'ldan taxta yo'lak bilan boriladi. */
  private camp(k: number, side: 1 | -1, g: THREE.Group, bits: Build, mirrors: Build, boats: Build): void {
    const r = (a: number) => hash(k * 17 + (side > 0 ? 7 : 0), this.track.seed * 41 + a)
    const x = k * LONG + 12 + r(1) * 34
    if (r(2) > 0.62 || !this.free(x - 13, x + 13)) return
    const y = this.track.heightAt(x)
    const d = 12.5 + r(3) * 3
    const [cz, floor, lean] = [side * (ROAD + d + 4), y + 0.55, Math.atan((this.track.heightAt(x + 8) - this.track.heightAt(x - 8)) / 16)]
    const flat = new THREE.Matrix4().makeRotationZ(lean)
    this.pier(bits, mirrors, boats, x, floor, ROAD + d - 0.6, side, r)
    for (let s = -9; s <= 9; s++) this.bit(bits, x + s, floor - 0.05 + Math.tan(lean) * s, cz, 0.94, 0.12, 9.4, [0x7d6244, 0x6d5439, 0x866a4a][(s + 9) % 3], 0, 0, flat)
    for (const s of [-8.8, 0, 8.8]) for (const e of [-4.4, 4.4]) this.bit(bits, x + s, floor - 1 + Math.tan(lean) * s, cz + e, 0.2, 2, 0.2, 0x4a3726)
    for (const e of [-1, 1]) {
      const [hx, size] = [x + e * 5, 0.92 + 0.16 * r(5 + e)]
      const low = floor + Math.tan(lean) * e * 5
      this.doubled(g, yurt(-side).scale(size, size, size).translate(hx, low, cz + side * 0.6), this.rock, x)
      // Eshik ichidan va tuynukdan chiqqan nur.
      this.bit(bits, hx, low + 0.92 * size, cz + side * 0.6 - side * 2.47 * size, 0.86, 1.5, 0.06, 0xffb258, 1.9)
      this.bit(bits, hx, low + 3.28 * size, cz + side * 0.6, 0.72, 0.1, 0.72, 0xffb258, 2.2)
      this.shineOn(mirrors, hx, low + 1.4, cz - side * 2, 0.1, 2.6, 1.6, 0xffa850, 1)
      this.shineOn(mirrors, hx, low + 1.4, cz - side * 2, 1.6, 2.6, 0.1, 0xffa850, 1)
    }
    // Supa atrofida ustunchalarga osilgan chiroqlar.
    for (const e of [-9, 9]) this.bit(bits, x + e, floor + 1.7 + Math.tan(lean) * e, cz - side * 4.3, 0.1, 3.4, 0.1, 0x4a3726)
    for (let s = 0; s < 19; s++) {
      const u = (s + 0.5) / 9.5 - 1
      this.bit(bits, x + u * 9, floor + 3.3 + Math.tan(lean) * u * 9 - 0.9 * (1 - u * u), cz - side * 4.3, 0.12, 0.15, 0.12, 0xffc070, 4.2)
    }
    this.shineOn(mirrors, x, floor + 2.6, cz - side * 4.3, 17, 0.9, 0.1, 0xffc070, 0.7)
  }
}

/** O'tov: oq kigiz, qizil naqshli belbog'lar, yog'och eshik. `way` — eshik qaragan tomon (z). */
function yurt(way: number): THREE.BufferGeometry {
  const model = built('otov')
  if (model) return way > 0 ? model : model.rotateY(Math.PI)
  const R = 2.4
  const shell = new THREE.LatheGeometry([[R, 0], [R + 0.03, 1.62], [R + 0.12, 1.7], [1.95, 2.32], [1.25, 2.86], [0.55, 3.2], [0.42, 3.26]].map(([a, b]) => new THREE.Vector2(a, b)), 30)
  const band = (y: number, h: number, r: number) => new THREE.CylinderGeometry(r, r, h, 30, 1, true).translate(0, y, 0)
  const felt = new THREE.Color()
  const parts: [THREE.BufferGeometry, Paint][] = [
    [shell, (x, y, z) => felt.set(0xe4dccb).multiplyScalar(0.78 + 0.18 * Math.min(1, y) + 0.1 * Math.sin(Math.atan2(z, x) * 15))],
    [band(1.5, 0.26, R + 0.06), 0x9c2f28], [band(1.5, 0.08, R + 0.075), 0xe0b456], [band(0.22, 0.14, R + 0.05), 0x7a4a2c],
    [new THREE.TorusGeometry(0.48, 0.07, 6, 18).rotateX(Math.PI / 2).translate(0, 3.28, 0), 0x7a3a24],
    [box(1.24, 1.95, 0.14, 0, 0.95, way * R), 0x7a3f24], [box(1.5, 0.16, 0.3, 0, 1.98, way * R), 0x9c2f28],
  ]
  // Naqsh: belbog' bo'ylab romblar va tomdan tushgan arqonlar.
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.2
    parts.push([new THREE.BoxGeometry(0.17, 0.17, 0.04).rotateZ(Math.PI / 4).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * (R + 0.09), 1.5, Math.sin(a) * (R + 0.09)), 0xf0e2c4])
    if (i % 2) parts.push([pole(0.018, 0.018, 1.62, Math.cos(a) * (R + 0.08), 0, Math.sin(a) * (R + 0.08), 4), 0x8a6a48])
  }
  return join(parts)
}
