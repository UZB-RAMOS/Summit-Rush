import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { hash, noiseTexture } from './noise.ts'

/** Tom ustidagi qalin qor: chetlari yumaloq, etagi notekis osilib turadi. 1×1×1 quti o'lchamida. */
export function pillow(): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(1, 1, 1, 12, 2, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
    const edge = Math.max(Math.abs(x) * 2, Math.abs(z) * 2)
    const round = Math.max(0, (edge - 0.72) / 0.28) ** 2
    const wave = 0.5 * Math.sin(x * 17 + z * 5) + 0.5 * Math.sin(z * 21 + x * 3)
    if (y > 0) p.setY(i, 0.5 - 0.42 * round + 0.1 * wave * (1 - round))
    else if (y > -0.4) p.setXYZ(i, x * (1 + 0.012 * wave), y, z * (1 + 0.012 * wave))
    else p.setY(i, -0.5 - 0.22 * Math.max(0, wave) * (edge > 0.98 ? 1 : 0))
  }
  g.computeVertexNormals()
  return g
}

/** Kanat yo'li kabinasi: tanasi va yorug' oynalari alohida. Tepasi (0, 0, 0) da simga osilgan. */
export function gondola(): { body: THREE.BufferGeometry; glass: THREE.BufferGeometry } {
  const box = (w: number, h: number, d: number, x: number, y: number, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
  const body = mergeGeometries([
    box(0.5, 0.18, 0.3, 0, 0), box(0.1, 1.5, 0.1, 0, -0.75), box(2.3, 0.2, 1.8, 0, -1.55), box(2.5, 0.75, 2, 0, -3.35), box(2.1, 0.16, 1.7, 0, -3.78),
    ...[-1.15, 0, 1.15].flatMap((x) => [-0.92, 0.92].map((z) => box(0.13, 1.4, 0.13, x, -2.3, z))),
  ])
  return { body, glass: box(2.26, 1.3, 1.78, 0, -2.3) }
}
/** Kabina sim bo'ylab suriladi: `ride` — qiyaligi va qo'shni kabinagacha masofa (ishorasi — yo'nalishi). */
export const RIDE = { pars: 'attribute vec2 ride;', code: '\n  { float way_ = ride.y * fract(nod * 3. / abs(ride.y)); transformed.xy += vec2(way_, way_ * ride.x); transformed.x += .05 * sin(nod * 1.3 + instanceMatrix[3].x) * -position.y; }' }

/** Yo'l chetiga kurab tashlangan qor uyumi. Fonus yonidagi joyi iliq yoritiladi. */
export function bankMaterial(night: { value: number }, day: { value: number }, step: number): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ color: 0xaebcd6 })
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, day, noise: { value: noiseTexture() } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 at; varying vec2 vAt; varying vec3 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = at; vSpot = position;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt; varying vec3 vSpot; uniform sampler2D noise; uniform float night, day; vec3 lamp_ = vec3(0.);')
      .replace('#include <color_fragment>', `#include <color_fragment>
        { vec4 n = texture2D(noise, vSpot.xz * .19), f = texture2D(noise, vSpot.xz * .9); float rise = clamp(vAt.y, 0., 1.);
          diffuseColor.rgb *= (.52 + .36 * n.r + .42 * f.g) * mix(vec3(.74, .84, 1.), vec3(1.05, 1.03, 1.), rise) * mix(1., 1.35, day);
          // Mashinalardan sachragan loyqa qor izlari.
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.2, .19, .19), smoothstep(.6, .8, n.g * .7 + f.b * .4) * (1. - rise) * .5);
          float lx = (fract((vSpot.x - vAt.x) / ${step.toFixed(1)} + .5) - .5) * ${step.toFixed(1)};
          lamp_ = diffuseColor.rgb * vec3(1., .6, .28) * night * 1.5 * exp(-length(vec2(lx, 1.1)) * .5); }`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += lamp_;')
  }
  m.customProgramCacheKey = () => `street-bank-${step}`
  return m
}

/** Qor uyumi tasmasi. `gone` — jar va ko'prik ustida uyum yo'q. shift — shu tomondagi fonuslar siljishi. */
export function bank(from: number, to: number, side: 1 | -1, road: number, height: (x: number) => number, gone: (x: number) => boolean, shift: number): THREE.BufferGeometry | null {
  const rows: [d: number, k: number][] = [[1.15, -0.15], [1.45, 0.45], [1.85, 0.95], [2.3, 1], [2.8, 0.7], [3.6, -0.15]]
  const [pos, at, index]: number[][] = [[], [], []]
  const soft = (x: number, seed: number, cell: number) => { const q = x / cell; const i = Math.floor(q); const t = q - i; const s = t * t * (3 - 2 * t); return hash(i, seed) * (1 - s) + hash(i + 1, seed) * s }
  let i = 0
  for (let x = from; x <= to + 0.01; x += 0.9375, i++) {
    const tall = 0.12 + 0.62 * soft(x, 71 + side, 6) ** 1.4 + 0.34 * soft(x, 73 + side, 1.7)
    rows.forEach(([d, k], j) => {
      const push = (soft(x, 80 + j + side * 9, 2.6) - 0.5) * 0.8 * (j && j < rows.length - 1 ? 1 : 0.4)
      pos.push(x, height(x) - 0.1 + k * tall * (k > 0 ? 0.65 + 0.7 * soft(x, 90 + j, 1.4) : 1), side * (road + d + push)); at.push(shift, Math.max(0, k))
      if (!i || gone(x) || gone(x - 0.9375) || j === rows.length - 1) return
      const [a, b] = [(i - 1) * rows.length + j, i * rows.length + j]
      if (side < 0) index.push(a, b, a + 1, a + 1, b, b + 1)
      else index.push(a, a + 1, b, a + 1, b + 1, b)
    })
  }
  if (!index.length) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
