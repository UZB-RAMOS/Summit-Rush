import { STRIPES, type Art, type Style } from '@sr/content'
import * as THREE from 'three'
import type { Fit } from './fit.ts'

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
export const hoodSpan = (fit: Fit): [rear: number, front: number] => [fit.meta.screen[0] + 0.05, fit.nose - 0.2]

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

/** Bir xil tasodif: naqsh har ochilganda o'sha-o'sha chiqadi. */
const dice = (seed: number) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

/** Olmos qirralari: siljitilgan to'r uchburchaklarga bo'linadi, har biri o'zicha yorug'. `share` — shu joyda qirra chiqish ulushi. */
function facets(g: Draw, x0: number, x1: number, y0: number, y1: number, cell: number, share: (x: number, y: number) => number): void {
  const luck = dice(41)
  const [nx, ny] = [Math.ceil((x1 - x0) / cell), Math.ceil((y1 - y0) / cell)]
  const dots = Array.from({ length: ny + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => [x0 + (i + (j % 2 ? 0.5 : 0) + (luck() - 0.5) * 0.62) * cell, y0 + (j + (luck() - 0.5) * 0.62) * cell]))
  const ink = g.fillStyle
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const [a, b, c, d] = [dots[j][i], dots[j][i + 1], dots[j + 1][i + 1], dots[j + 1][i]]
    for (const tri of [[a, b, d], [b, c, d]]) {
      const [x, y] = [0, 1].map((k) => (tri[0][k] + tri[1][k] + tri[2][k]) / 3)
      const [keep, tone] = [luck(), luck()]
      if (keep > share(x, y)) continue
      g.globalAlpha = 0.35 + 0.65 * luck()
      g.fillStyle = tone > 0.72 ? '#ffffff' : tone > 0.5 ? '#071634' : ink
      poly(g, tri)
    }
  }
  g.globalAlpha = 1
  g.fillStyle = ink
}

/** Suzani guli: tishli gardish, gulbarglar va o'rtasi. `tones` — tashqaridan ichkariga; 'cut' — ostidagi bo'yoq ochiladi. */
function rosette(g: Draw, x: number, y: number, r: number, petals: number, tones: string[]): void {
  const ring = (radius: number, color: string, bumps: number, deep: number, turn = 0) => {
    g.globalCompositeOperation = color === 'cut' ? 'destination-out' : 'source-over'
    g.fillStyle = color === 'cut' ? '#000' : color
    g.beginPath()
    for (let i = 0; i <= 96; i++) {
      const a = (i / 96) * Math.PI * 2
      const k = radius * (1 - deep * (1 - Math.abs(Math.cos((a * bumps) / 2 + turn))))
      g.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k)
    }
    g.fill()
  }
  const [edge, ground, leaf, heart, core] = tones
  ring(r, edge, petals * 2, 0.16)
  ring(r * 0.82, ground, petals * 2, 0.06)
  g.globalCompositeOperation = 'source-over'
  g.fillStyle = leaf
  for (let i = 0; i < petals; i++) {
    const a = ((i + 0.5) / petals) * Math.PI * 2
    g.beginPath()
    g.ellipse(x + Math.cos(a) * r * 0.54, y + Math.sin(a) * r * 0.54, r * 0.22, r * (1.05 / petals), a, 0, 7)
    g.fill()
  }
  ring(r * 0.36, heart, petals, 0.28)
  ring(r * 0.16, core, 8, 0)
  g.globalCompositeOperation = 'source-over'
}

const star = (g: Draw, x: number, y: number, r: number, points: number, deep: number, turn = 0) =>
  poly(g, Array.from({ length: points * 2 }, (_, k) => { const a = turn + (k / points) * Math.PI; const d = k % 2 ? r * deep : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] }))
const tube = (g: Draw, points: number[][], width: number) => {
  g.lineWidth = width
  g.beginPath()
  points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  g.stroke()
}

/**
 * Mavsum naqshlari. Hammasi orqadan zich boshlanib, tumshuqqa qarab siyraklashadi: bo'yoqning o'zi ham ko'rinib turadi.
 * Ranglar: [bosh, juft, yorug'].
 */
const SEASON: Record<Art, (g: Draw, c: string[], x0: number, x1: number, y0: number, y1: number, luck: () => number) => void> = {
  snow(g, [, pair, light], x0, x1, y0, y1, luck) {
    g.lineCap = 'round'
    for (let i = 0; i < 58; i++) {
      const [x, y, r] = [mix(x0, x1, luck() ** 1.35), mix(y0, y1, luck()), 0.05 + 0.15 * luck() ** 2]
      const turn = luck()
      g.strokeStyle = i % 3 ? light : pair
      for (let k = 0; k < 6; k++) {
        const a = turn + (k * Math.PI) / 3
        const at = (d: number) => [x + Math.cos(a) * d * r, y + Math.sin(a) * d * r]
        tube(g, [[x, y], at(1)], r * 0.06)
        for (const d of [0.42, 0.7]) for (const s of [-1, 1]) {
          const [px, py] = at(d)
          tube(g, [[px, py], [px + Math.cos(a + s * 0.95) * r * 0.26, py + Math.sin(a + s * 0.95) * r * 0.26]], r * 0.05)
        }
      }
    }
  },
  claw(g, [, pair, light], x0, x1, y0, y1, luck) {
    const n = 15
    for (let i = 0; i < n; i++) for (const up of [0, 1]) {
      const x = mix(x0, x1, (i + up * 0.5) / n)
      const [tall, wide] = [(y1 - y0) * (0.3 + 0.3 * luck()) * (1 - 0.35 * (i / n)), 0.05 + 0.055 * luck()]
      const [from, dir] = up ? [y1, -1] : [y0, 1]
      const lean = 0.1 + 0.16 * luck()
      g.fillStyle = i % 4 === 1 ? light : pair
      g.beginPath()
      g.moveTo(x - wide, from)
      g.quadraticCurveTo(x + lean * 0.2, from + dir * tall * 0.5, x + lean, from + dir * tall)
      g.quadraticCurveTo(x + lean * 0.75 + wide * 0.5, from + dir * tall * 0.45, x + wide, from)
      g.fill()
    }
  },
  bloom(g, [main, pair, light], x0, x1, y0, y1, luck) {
    for (let i = 0; i < 62; i++) {
      const [x, y, r] = [mix(x0, x1, luck() ** 1.4), mix(y0, y1, luck()), 0.05 + 0.13 * luck() ** 1.8]
      const turn = luck() * 6
      for (const [k, color] of [[1, i % 3 ? pair : light], [0.62, i % 3 ? light : pair]] as const) {
        g.fillStyle = color
        for (let p = 0; p < 5; p++) {
          const a = turn + (p / 5) * Math.PI * 2 + (k < 1 ? 0.6 : 0)
          g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55 * k, y + Math.sin(a) * r * 0.55 * k, r * 0.48 * k, r * 0.33 * k, a, 0, 7); g.fill()
        }
      }
      g.fillStyle = main
      g.beginPath(); g.arc(x, y, r * 0.15, 0, 7); g.fill()
    }
  },
  bolt(g, [, pair, light], x0, x1, y0, y1, luck) {
    g.lineJoin = 'miter'
    for (let i = 0; i < 9; i++) {
      let [x, y] = [x0, mix(y0, y1, (i + 0.5) / 9)]
      const end = mix(x0, x1, 0.55 + 0.45 * luck())
      const path = [[x, y]]
      while (x < end) { x += 0.1 + 0.17 * luck(); y += (luck() - 0.5) * 0.24; path.push([x, y]) }
      const wide = 0.016 + 0.03 * luck()
      g.strokeStyle = pair
      g.globalAlpha = 0.35; tube(g, path, wide * 2.6)
      g.globalAlpha = 1; tube(g, path, wide)
      g.strokeStyle = light; tube(g, path, wide * 0.34)
      const knot = path[Math.floor(path.length * 0.55)]
      g.strokeStyle = pair; tube(g, [knot, [knot[0] + 0.14, knot[1] + 0.1], [knot[0] + 0.2, knot[1] + 0.06], [knot[0] + 0.36, knot[1] + 0.17]], wide * 0.5)
    }
  },
  wave(g, [, pair, light], x0, x1, y0, y1) {
    const rows = 8
    for (let j = 0; j < rows; j++) {
      const base = mix(y0, y1, (j + 0.2) / rows)
      const high = (y1 - y0) / rows
      const end = mix(x0, x1, 1 - 0.07 * ((j * 3) % 7))
      const line = (x: number, d: number) => base + d + Math.sin(x * 5.2 + j * 1.7) * high * 0.42 + Math.sin(x * 11 + j) * high * 0.1
      const xs = Array.from({ length: 90 }, (_, i) => mix(x0, end, i / 89))
      const slim = (x: number) => 1 - ((x - x0) / (end - x0)) ** 2
      g.fillStyle = j % 3 === 1 ? light : pair
      poly(g, [...xs.map((x) => [x, line(x, 0)]), ...[...xs].reverse().map((x) => [x, line(x, high * 0.46 * slim(x))])])
      g.fillStyle = light
      poly(g, [...xs.map((x) => [x, line(x, high * 0.56)]), ...[...xs].reverse().map((x) => [x, line(x, high * (0.56 + 0.1 * slim(x)))])])
    }
  },
  scale(g, [main, pair, light], x0, x1, y0, y1, luck) {
    const r = 0.075
    for (let i = Math.ceil((x1 - x0) / r); i >= 0; i--) for (let j = 0; j * r * 1.7 < y1 - y0 + r * 2; j++) {
      const [x, y] = [x0 + i * r, y0 + (j + (i % 2) / 2) * r * 1.7]
      const t = (x - x0) / (x1 - x0)
      if (luck() < t * 1.25 - 0.35) continue
      const fill = g.createRadialGradient(x - r * 0.4, y, 0, x, y, r)
      fill.addColorStop(0, luck() > 0.86 ? light : pair); fill.addColorStop(0.72, pair); fill.addColorStop(1, main)
      g.fillStyle = fill
      g.beginPath(); g.arc(x, y, r * 0.96, 0, 7); g.fill()
      g.strokeStyle = '#0008'; g.lineWidth = r * 0.09
      g.beginPath(); g.arc(x, y, r * 0.93, -1.4, 1.4); g.stroke()
    }
  },
  comet(g, [, pair, light], x0, x1, y0, y1, luck) {
    for (let i = 0; i < 46; i++) {
      const [x, y, r] = [mix(x0 + 0.5, x1, luck()), mix(y0, y1, luck()), 0.008 + 0.028 * luck() ** 2]
      const long = r * (22 + 30 * luck())
      const tail = g.createLinearGradient(x - long, y, x, y)
      tail.addColorStop(0, pair + '00'); tail.addColorStop(0.7, pair + 'aa'); tail.addColorStop(1, light)
      g.fillStyle = tail
      poly(g, [[x - long, y + long * 0.12], [x, y - r], [x + r * 0.5, y], [x, y + r]])
      g.fillStyle = light
      star(g, x, y, r * 2.1, 4, 0.24)
    }
  },
  weave(g, [main, pair, light], x0, x1, y0, y1) {
    const [w, h] = [0.2, 0.17]
    for (let i = 0; i * w < x1 - x0; i++) for (let j = 0; j * h < y1 - y0 + h; j++) {
      const [x, y] = [x0 + (i + 0.5) * w, y0 + (j + (i % 2) / 2) * h]
      const k = 1 - 0.75 * ((x - x0) / (x1 - x0)) ** 1.5
      ;[[1, pair], [0.74, main], [0.52, light], [0.26, pair]].forEach(([d, color]) => {
        const [a, b] = [(w / 2) * (d as number) * k, h * 0.92 * (d as number) * k]
        g.fillStyle = color as string
        poly(g, [[x - a, y], [x, y - b / 2], [x + a, y], [x, y + b / 2]])
      })
    }
  },
  leaf(g, [, pair, light], x0, x1, y0, y1, luck) {
    for (let i = 0; i < 92; i++) {
      const [x, y, r] = [mix(x0, x1, luck() ** 1.3), mix(y0, y1, luck()), 0.05 + 0.09 * luck()]
      g.save()
      g.translate(x, y); g.rotate(luck() * 6.3)
      g.fillStyle = ['#c4381a', pair, light, pair][i % 4]
      g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 0.85, r, 0); g.quadraticCurveTo(0, r * 0.85, -r, 0); g.fill()
      g.strokeStyle = '#3a1606'
      tube(g, [[-r * 1.3, 0], [r * 0.8, 0]], r * 0.06)
      for (const d of [-0.35, 0, 0.35]) for (const s of [-1, 1]) tube(g, [[d * r, 0], [(d + 0.28) * r, s * r * 0.24]], r * 0.045)
      g.restore()
    }
  },
}

interface Sheet { side(f: (g: Draw) => void): void; top(f: (g: Draw) => void): void }

function draw(sheet: Sheet, fit: Fit, style: Style, ink: string, natural: boolean): void {
  const { tail, nose, axles: [front, rear], arch: [arch] } = fit
  const sill = fit.under((front + rear) / 2)
  const [h0, h1] = hoodSpan(fit)
  const { stripe, hood } = style
  if (stripe === 'poyga') sheet.top((g) => {
    for (const z of [-1, 1]) { g.fillRect(X0, Math.min(z * 0.06, z * 0.25), X1 - X0, 0.19); g.fillRect(X0, Math.min(z * 0.285, z * 0.303), X1 - X0, 0.018) }
  })
  else if (stripe === 'yakka') sheet.top((g) => { g.fillRect(X0, 0.14, X1 - X0, 0.3); g.fillRect(X0, 0.485, X1 - X0, 0.025); g.fillRect(X0, 0.07, X1 - X0, 0.025) })
  else if (stripe === 'yon') sheet.side((g) => {
    const xs = Array.from({ length: 40 }, (_, i) => mix(tail - 0.05, front + 0.5, i / 39))
    const edge = (x: number, d: number) => [x, fit.belt(x) - d - 0.05 * ((x - tail) / (nose - tail))]
    poly(g, [...xs.map((x) => edge(x, 0.13)), ...[...xs].reverse().map((x) => edge(x, 0.235))])
    poly(g, [...xs.map((x) => edge(x, 0.262)), ...[...xs].reverse().map((x) => edge(x, 0.284))])
  })
  else if (stripe === 'raqam') {
    const [cx, cy] = [(front + rear) / 2 - 0.12, (fit.belt(0) + sill) / 2 + 0.05]
    const r = Math.min(0.24, (fit.belt(0) - sill) * 0.42)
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
          if ((i + j) % 2 || y > fit.belt(x) - 0.06 || j / 14 > 1.02 - t * 1.15) continue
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
        const high = (fit.belt(x) - 0.05 - sill) * k * (1 - 0.5 * (i / n) ** 1.5)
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
      const top = fit.belt(front) - 0.02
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
    sheet.side((g) => adras(g, tail - 0.1, nose - 0.2, () => sill - 0.02, (x) => fit.belt(x) - 0.12 + 0.02 * lift(x), ink))
    sheet.top((g) => { g.save(); adras(g, X0, X1, () => -0.2, () => 0.2, ink); g.restore() })
  }
  else if (stripe === 'qirra') {
    // Dumda zich, oldga qarab siyraklashadi: mashina kristallga aylanayotgandek.
    const thin = (x: number) => Math.max(0, Math.min(1, 1.12 - (x - tail) / (nose - tail)))
    sheet.side((g) => facets(g, tail - 0.1, front + 0.5, sill - 0.12, 1.3, 0.17, (x, y) => thin(x) * (1.25 - 0.9 * Math.max(0, (y - sill) / (fit.belt(x) - sill)))))
    sheet.top((g) => facets(g, tail - 0.1, nose, -1.02, 1.02, 0.17, (x, z) => 0.16 + 0.5 * thin(x) + 0.35 * Math.abs(z) ** 2))
  } else if (stripe === 'suzani') {
    // Rang tanlanmasa — kashtaning o'z iplari: qirmizi, zangori, za'faron, qaymoq.
    const many = natural ? ['#8f1024', '#f3e7cf', '#1d3f7a', '#b3152c', '#e9a820'] : null
    const one = (g: Draw, x: number, y: number, r: number, petals: number) => {
      if (many) return rosette(g, x, y, r, petals, many)
      // Bitta rangda: oralari o'yiladi, ostidagi bo'yoq ko'rinib turadi.
      rosette(g, x, y, r, petals, [ink, 'cut', ink, 'cut', ink])
    }
    const leaf = (g: Draw, x: number, y: number, long: number, turn: number) => {
      g.fillStyle = many ? '#1c6b52' : ink
      g.beginPath(); g.ellipse(x, y, long, long * 0.3, turn, 0, 7); g.fill()
    }
    sheet.side((g) => {
      const high = fit.belt((front + rear) / 2) - sill
      const step = high * 0.98
      for (let i = 0, x = tail + step * 0.42; x < front + 0.2; i++, x += step) {
        const mid = (sill + fit.belt(x)) / 2 - 0.02
        one(g, x, mid, high * 0.4, 9)
        for (const k of [-1, 1]) {
          one(g, x + step / 2, mid + k * high * 0.3, high * 0.12, 6)
          for (const way of [-1, 1]) leaf(g, x + step / 2 + way * high * 0.13, mid + k * high * 0.13, high * 0.1, way * k * 0.9)
        }
      }
    })
    sheet.top((g) => {
      const mid = (h0 + h1) / 2
      const r = Math.min(0.36, (h1 - h0) * 0.42)
      for (let x = X0; x < h0 - 0.1; x += 0.42) one(g, x, 0, 0.17, 8)
      one(g, mid, 0, r, 12)
      for (const k of [-1, 1]) { one(g, mid - r * 0.5, k * r * 1.45, r * 0.34, 7); for (const way of [-1, 1]) leaf(g, mid + way * r * 0.75 - r * 0.3, k * r * 1.12, r * 0.24, way * k * 0.8) }
    })
  } else if (stripe === 'yulduz') {
    const luck = dice(97)
    const sky = (g: Draw, x0: number, x1: number, y0: number, y1: number) => {
      const at = (): [number, number] => [mix(x0, x1, luck()), mix(y0, y1, luck())]
      // Tumanlik: katta yumshoq dog'lar.
      for (let i = 0; i < 16; i++) {
        const [x, y] = at()
        const r = 0.22 + luck() * 0.42
        const cloud = g.createRadialGradient(x, y, 0, x, y, r)
        const tone = natural ? ['224 60 190', '40 190 255', '122 70 255'][i % 3] : null
        cloud.addColorStop(0, tone ? `rgb(${tone} / 0.5)` : ink + '66')
        cloud.addColorStop(1, tone ? `rgb(${tone} / 0)` : ink + '00')
        g.fillStyle = cloud
        g.fillRect(x - r, y - r, r * 2, r * 2)
      }
      for (let i = 0; i < 420; i++) {
        const [x, y] = at()
        g.globalAlpha = 0.45 + luck() * 0.55
        g.fillStyle = natural ? ['#ffffff', '#ffffff', '#bfe9ff', '#ffd9f4'][i % 4] : ink
        g.beginPath(); g.arc(x, y, 0.0025 + 0.0065 * luck() ** 4, 0, 7); g.fill()
      }
      // Eng yorug'lari to'rt uchli.
      for (let i = 0; i < 13; i++) {
        const [x, y] = at()
        const r = 0.022 + 0.034 * luck()
        g.globalAlpha = 1
        g.fillStyle = natural ? '#ffffff' : ink
        poly(g, Array.from({ length: 8 }, (_, k) => { const a = (k / 8) * Math.PI * 2; const d = k % 2 ? r * 0.16 : r; return [x + Math.cos(a) * d, y + Math.sin(a) * d] }))
      }
      g.globalAlpha = 1
    }
    sheet.side((g) => sky(g, tail - 0.1, nose + 0.1, sill - 0.1, 1.2))
    sheet.top((g) => sky(g, tail - 0.1, nose + 0.1, -0.95, 0.95))
  } else {
    const season = STRIPES.find((s) => s.id === stripe)
    if (season?.art) {
      // O'yinchi naqsh rangini tanlagan bo'lsa, juft rang o'rniga o'sha tushadi.
      const [main, pair, light] = season.tones!.map(hex)
      const tones = [main, natural ? pair : ink, light]
      const luck = dice(53)
      const paint = (x0: number, x1: number, y0: number, y1: number) => (g: Draw) => { SEASON[season.art!](g, tones, x0, x1, y0, y1, luck); g.globalAlpha = 1 }
      sheet.side(paint(tail - 0.1, nose + 0.1, sill - 0.1, 1.2))
      sheet.top(paint(tail - 0.1, nose + 0.1, -0.95, 0.95))
    }
  }
  if (hood === 'karbon' || hood === 'panjara' || hood === 'motor') sheet.top((g) => {
    const wide = (x: number) => fit.width(Math.min(x, nose - 0.25)) * mix(0.76, 0.6, Math.max(0, (x - front) / (nose - front)) ** 1.6)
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
export function decalTexture(fit: Fit, style: Style, ink: number | null, onLight: boolean, width = 2048): THREE.CanvasTexture | null {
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
  draw({ side: area(...SHEET.y, 0), top: area(...SHEET.z, half) }, fit, style, color, ink === null)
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
