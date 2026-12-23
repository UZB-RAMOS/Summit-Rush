import type { Style } from '@sr/content'
import * as THREE from 'three'
import type { Shape } from './frame.ts'

/**
 * Kuzov naqshi: yon va tepa ko'rinish bitta rasmga chiziladi, shader uni bo'yoqqa tushiradi.
 * Shuning uchun naqsh kuzov egriligiga o'zi moslashadi va lak ostida turadi.
 */
export const SHEET = { x: [-2.6, 2.6], y: [-0.4, 1.4], z: [-1.05, 1.05] } as const

type Draw = CanvasRenderingContext2D
const [X0, X1] = SHEET.x
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')

/** Kapot: old oyna etagidan tumshuqqacha. */
export function hoodSpan({ cabin, frame }: Shape): [rear: number, front: number] {
  const foot = Math.max(...cabin.x[cabin.x.length - 1].slice(0, 2))
  return [foot + 0.05, frame.x[1] - 0.16]
}

/** Yelka chizig'i balandligi. */
function beltAt({ frame, axles }: Shape, x: number): number {
  const [front, rear] = axles
  const span = front - rear
  const at = [frame.x[0], rear, rear + span * 0.33, rear + span * 0.52, rear + span * 0.75, front, frame.x[1]]
  let i = 1
  while (i < at.length - 1 && at[i] < x) i++
  return mix(frame.belt[i - 1], frame.belt[i], Math.min(1, Math.max(0, (x - at[i - 1]) / (at[i] - at[i - 1]))))
}

const poly = (g: Draw, points: number[][]) => {
  g.beginPath()
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.closePath()
  g.fill()
}

/** Alanga tillari: (x, y) dan orqaga cho'ziladi. */
function flames(g: Draw, x: number, y0: number, y1: number, long: number, count: number, dir = -1): void {
  g.beginPath()
  g.moveTo(x, y0)
  for (let i = 0; i < count; i++) {
    const [a, b] = [mix(y0, y1, i / count), mix(y0, y1, (i + 1) / count)]
    const mid = (a + b) / 2
    const l = long * [0.72, 1, 0.58, 0.88, 0.66, 0.94][i % 6]
    const bend = (b - a) * 0.55
    g.bezierCurveTo(x + dir * l * 0.35, a - bend * 0.4, x + dir * l * 0.55, mid + bend, x + dir * l, mid + bend * 0.7)
    g.bezierCurveTo(x + dir * l * 0.62, mid + bend * 1.3, x + dir * l * 0.3, b + bend * 0.5, x + dir * l * 0.2, b)
  }
  g.lineTo(x, y1)
  g.closePath()
}

/** Adras: chetlari titroq bodom va tishli yo'llar. Har tola alohida chiziladi, shuning uchun chetlari "erib" turadi. */
function adras(g: Draw, from: number, to: number, floor: (x: number) => number, roof: (x: number) => number, ink: string): void {
  const unit = 0.62
  // Har ustun: [ulush, rang] — ichkariga qarab. Bodomlar orasida ensiz ustunlar turadi.
  const almond: [number, string][] = [[1, '#14305c'], [0.86, ink], [0.66, '#b3152c'], [0.44, '#efac1e'], [0.24, '#14305c'], [0.1, '#f4ead4']]
  const bud: [number, string][] = [[0.62, '#0f7f83'], [0.44, '#efac1e'], [0.24, '#b3152c']]
  let seed = 7
  const jitter = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5)
  const step = 0.007
  for (let x = from; x < to; x += step) {
    const [lo, hi] = [floor(x), roof(x)]
    const mid = (lo + hi) / 2
    const half = (hi - lo) / 2
    const t = ((((x - from) / unit) % 1) + 1) % 1
    const w = Math.abs(t - 0.5) / 0.34 // 0 — bodom o'rtasi, 1 — uning cheti
    const v = (0.5 - Math.abs(t - 0.5)) / 0.16 // oraliq ustun uchun
    g.globalAlpha = Math.max(0, Math.min(1, (x - from) / 0.3, (to - x) / 0.3))
    const bar = (y: number, h: number, color: string) => { g.fillStyle = color; g.fillRect(x, y - h, step * 1.2, h * 2) }
    // Mato: qaymoqrang yer, chetida tishli jiyak.
    bar(mid, half + jitter() * 0.03, '#f4ead4')
    const comb = Math.floor((x - from) / (step * 4)) % 2
    for (const k of [-1, 1]) bar(mid + k * (half - 0.018), 0.018 + (comb ? 0.016 : 0) + jitter() * 0.008, comb ? '#b3152c' : '#14305c')
    for (const [k, color] of w < 1 ? almond : []) {
      const h = half * 0.84 * k * Math.sqrt(Math.max(0, 1 - (w / k) ** 2)) + jitter() * 0.03
      if (h > 0.004) bar(mid, h, color)
    }
    for (const [k, color] of v < 1 ? bud : []) {
      const h = half * 0.62 * (k / 0.62) * Math.max(0, 1 - (v / (k * 1.6)) ** 1.4) + jitter() * 0.025
      if (h > 0.004) { bar(mid + half * 0.42, h * 0.42, color); bar(mid - half * 0.42, h * 0.42, color) }
    }
  }
  g.globalAlpha = 1
}

interface Sheet { side(f: (g: Draw) => void): void; top(f: (g: Draw) => void): void }

function draw(sheet: Sheet, shape: Shape, style: Style, ink: string, natural: boolean): void {
  const { frame, axles, arch } = shape
  const [tail, nose] = frame.x
  const [front, rear] = axles
  const sill = frame.under[1]
  const [h0, h1] = hoodSpan(shape)
  const { stripe, hood } = style
  if (stripe === 'poyga') sheet.top((g) => {
    for (const z of [-1, 1]) { g.fillRect(X0, Math.min(z * 0.06, z * 0.25), X1 - X0, 0.19); g.fillRect(X0, Math.min(z * 0.285, z * 0.303), X1 - X0, 0.018) }
  })
  else if (stripe === 'yakka') sheet.top((g) => { g.fillRect(X0, 0.14, X1 - X0, 0.3); g.fillRect(X0, 0.485, X1 - X0, 0.025); g.fillRect(X0, 0.07, X1 - X0, 0.025) })
  else if (stripe === 'yon') sheet.side((g) => {
    const xs = Array.from({ length: 40 }, (_, i) => mix(tail - 0.05, front + 0.5, i / 39))
    const edge = (x: number, d: number) => [x, beltAt(shape, x) - d - 0.05 * ((x - tail) / (nose - tail))]
    poly(g, [...xs.map((x) => edge(x, 0.13)), ...[...xs].reverse().map((x) => edge(x, 0.235))])
    poly(g, [...xs.map((x) => edge(x, 0.262)), ...[...xs].reverse().map((x) => edge(x, 0.284))])
  })
  else if (stripe === 'raqam') {
    const [cx, cy] = [(front + rear) / 2 - 0.12, (beltAt(shape, 0) + sill) / 2 + 0.05]
    const r = Math.min(0.24, (beltAt(shape, 0) - sill) * 0.42)
    const disc = (g: Draw, x: number, y: number, size: number, up: number) => {
      g.beginPath(); g.arc(x, y, size, 0, 7); g.fill()
      g.save()
      g.fillStyle = g.strokeStyle = dark(ink) ? '#f2f3f4' : '#111215'
      g.lineWidth = size * 0.06
      g.beginPath(); g.arc(x, y, size * 0.9, 0, 7); g.stroke()
      // Sakkiz raqami ikki yondan ham bir xil o'qiladi.
      g.lineWidth = size * 0.23
      g.beginPath(); g.ellipse(x, y + up * size * 0.29, size * 0.23, size * 0.21, 0, 0, 7); g.stroke()
      g.beginPath(); g.ellipse(x, y - up * size * 0.25, size * 0.28, size * 0.26, 0, 0, 7); g.stroke()
      g.restore()
    }
    sheet.side((g) => disc(g, cx, cy, r, 1))
    sheet.top((g) => { g.save(); g.translate((h0 + h1) / 2, 0); g.rotate(Math.PI / 2); disc(g, 0, 0, Math.min(0.26, (h1 - h0) * 0.36), 1); g.restore() })
  } else if (stripe === 'shaxmat') {
    const cell = 0.075
    sheet.side((g) => {
      for (let x = tail - 0.1, i = 0; x < front - arch; x += cell, i++)
        for (let j = 0; j < 14; j++) {
          const y = sill + j * cell
          const t = (x - tail) / (front - arch - tail)
          if ((i + j) % 2 || y > beltAt(shape, x) - 0.06 || j / 14 > 1.02 - t * 1.15) continue
          const s = cell * (1 - t * 0.55)
          g.fillRect(x + (cell - s) / 2, y + (cell - s) / 2, s, s)
        }
    })
    sheet.top((g) => { for (let i = 0; i < 70; i++) for (let j = -4; j < 4; j++) if ((i + j) % 2 === 0) g.fillRect(X0 + i * cell, j * cell, cell, cell) })
  } else if (stripe === 'tog') sheet.side((g) => {
    for (const [k, alpha, seed] of [[1, 0.4, 3], [0.82, 0.66, 11], [0.62, 1, 23]]) {
      g.globalAlpha = alpha
      const line: number[][] = [[tail - 0.1, sill - 0.2]]
      const n = 26
      for (let i = 0; i <= n; i++) {
        const x = mix(tail - 0.1, front + 0.1, i / n)
        const v = Math.abs(((Math.sin(i * 12.9898 + seed) * 43758.5453) % 1))
        const high = (beltAt(shape, x) - 0.05 - sill) * k * (1 - 0.5 * (i / n) ** 1.5)
        line.push([x, sill + high * (i % 2 ? 0.62 + 0.38 * v : 0.34 + 0.24 * v)])
      }
      line.push([front + 0.1, sill - 0.2])
      poly(g, line)
    }
    g.globalAlpha = 1
  })
  else if (stripe === 'olov') {
    // Rang tanlanmasa — haqiqiy alanga: sariqdan qizilga.
    const fire = (g: Draw, a: number, b: number) => {
      if (!natural) return
      const c = g.createLinearGradient(a, 0, b, 0)
      c.addColorStop(0, '#ffd23c'); c.addColorStop(0.4, '#ff8a14'); c.addColorStop(1, '#d8200c')
      g.fillStyle = c
    }
    sheet.side((g) => {
      const x = front + 0.12
      const top = beltAt(shape, front) - 0.02
      fire(g, x, rear)
      flames(g, x + 0.5, sill - 0.05, top, front - rear + 0.35, 5)
      g.fill()
    })
    sheet.top((g) => {
      for (const z of [-1, 1]) {
        g.save(); g.scale(1, z)
        fire(g, nose, h0 - 0.2)
        flames(g, nose + 0.1, 0, 0.95, (h1 - h0) * 1.05, 4)
        g.fill(); g.restore()
      }
    })
  } else if (stripe === 'adras') {
    const lift = (x: number) => Math.max(0, 1 - Math.abs(x - (front + rear) / 2) / 1.6)
    sheet.side((g) => adras(g, tail - 0.1, nose - 0.2, () => sill - 0.02, (x) => beltAt(shape, x) - 0.12 + 0.02 * lift(x), ink))
    sheet.top((g) => { g.save(); adras(g, X0, X1, () => -0.2, () => 0.2, ink); g.restore() })
  }
  if (hood === 'karbon' || hood === 'panjara' || hood === 'motor') sheet.top((g) => {
    const wide = (x: number) => mix(frame.w[3], frame.w[4], Math.max(0, (x - front) / (nose - front)) ** 1.6) * 0.76
    if (hood === 'karbon') {
      const xs = Array.from({ length: 24 }, (_, i) => mix(h0 - 0.02, h1 + 0.02, i / 23))
      g.save()
      g.fillStyle = '#0c0d0f'
      poly(g, [...xs.map((x) => [x, wide(x)]), ...[...xs].reverse().map((x) => [x, -wide(x)])])
      g.clip()
      const c = 0.018
      for (let x = h0 - 0.05, i = 0; x < h1 + 0.05; x += c, i++) for (let z = -0.9, j = 0; z < 0.9; z += c, j++) {
        g.fillStyle = (i + j) % 4 < 2 ? '#1b1d21' : '#08090a'
        g.fillRect(x, z, c, c)
      }
      g.restore()
    } else {
      g.fillStyle = '#060708'
      const mid = mix(h0, h1, 0.42)
      if (hood === 'motor') g.fillRect(mid - 0.27, -0.22, 0.52, 0.44)
      else for (const z of [-1, 1]) g.fillRect(mix(h0, h1, 0.16), Math.min(z * 0.16, z * 0.46), (h1 - h0) * 0.56, 0.3)
    }
  })
}

const dark = (color: string) => {
  const n = parseInt(color.slice(1), 16)
  return ((n >> 16) & 255) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 < 110
}

/** Naqsh rasmi; naqsh yo'q bo'lsa — null. `ink` — tanlangan rang, null — bo'yoqqa mos. */
export function decalTexture(shape: Shape, style: Style, ink: number | null, onLight: boolean, width = 2048): THREE.CanvasTexture | null {
  if (!style.stripe && !['karbon', 'panjara', 'motor'].includes(style.hood)) return null
  const c = document.createElement('canvas')
  c.width = width
  c.height = width / 2
  const g = c.getContext('2d')!
  const color = ink === null ? (onLight ? '#121316' : '#f0f1f2') : hex(ink)
  const px = width / (X1 - X0)
  const half = c.height / 2
  const area = (low: number, high: number, at: number) => (f: (g: Draw) => void) => {
    g.save()
    g.beginPath()
    g.rect(0, at, width, half)
    g.clip()
    const py = half / (high - low)
    g.setTransform(px, 0, 0, -py, -X0 * px, at + high * py)
    g.fillStyle = color
    f(g)
    g.restore()
  }
  draw({ side: area(...SHEET.y, 0), top: area(...SHEET.z, half) }, shape, style, color, ink === null)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.premultiplyAlpha = true
  t.anisotropy = 4
  return t
}

/** Naqshni bo'yoq ustiga qo'yadigan shader bo'lagi: vLocal — kuzovdagi nuqta, vWide — yon tomonga qaraganlik. */
export const DECAL_GLSL = `
vec3 withDecal(vec3 paint, sampler2D map, vec3 p, float wide) {
  float u = (p.x - ${X0.toFixed(2)}) / ${(X1 - X0).toFixed(2)};
  vec4 a = texture2D(map, vec2(u, .5 + clamp((p.y - (${SHEET.y[0].toFixed(2)})) / ${(SHEET.y[1] - SHEET.y[0]).toFixed(2)}, .004, .996) * .5));
  vec4 b = texture2D(map, vec2(u, clamp((p.z - (${SHEET.z[0].toFixed(2)})) / ${(SHEET.z[1] - SHEET.z[0]).toFixed(2)}, .004, .996) * .5));
  vec4 d = wide > .62 ? a : b;
  return mix(paint, d.rgb / pow(max(d.a, .06), 2.2), d.a);
}`

/** Sodda material (raqib mashina) uchun ham o'sha naqsh. */
export function applyDecal(m: THREE.MeshStandardMaterial, map: THREE.Texture): void {
  m.onBeforeCompile = (s) => {
    s.uniforms.decal = { value: map }
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLocal; varying float vWide;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position; vWide = abs(normal.z);')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLocal; varying float vWide; uniform sampler2D decal;${DECAL_GLSL}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = withDecal(diffuseColor.rgb, decal, vLocal, vWide);')
  }
  m.customProgramCacheKey = () => 'decal'
}
