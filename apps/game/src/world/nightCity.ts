/** Tungi shahar ufqi: osmono'par uylar, yonib turgan oynalar, neon yozuvlar va ko'prik ustidagi poyezd. Faqat `npm run scenes` uchun. */
import * as THREE from 'three'
import { grow, Mesher, mix, random, range, spread, type Scene } from './diorama.ts'
import { hash } from './noise.ts'
import type { Woods } from './panorama.ts'

type G = CanvasRenderingContext2D
function sheet(w: number, h: number, paint: (g: G) => void): HTMLCanvasElement {
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  paint(c.getContext('2d')!)
  return c
}
const WARM = ['#ffd58a', '#ffc46b', '#ffe6b8', '#f6b25a']
const COOL = ['#bfe4ff', '#9fd0ff', '#e3f2ff', '#8fb8ff']
const NEON = [0x2fd6ff, 0xff3f9e, 0x9a6bff, 0x46ffb0, 0xffb02e]

/** Bino yuzi: qavatlar va oynalar, bir qismi yonib turadi. `kind` — oynalarning joylashuvi. */
function facade(seed: number, cols: number, rows: number, kind: number, near = false): HTMLCanvasElement {
  const [cw, ch] = near ? [26, 34] : [13, 13]
  return sheet(cols * cw, rows * ch, (g) => {
    const r = random(seed * 7 + 3)
    const wall = ['#171a2b', '#1d1c30', '#14202e', '#221c2e', '#1a1a26'][seed % 5]
    g.fillStyle = wall
    g.fillRect(0, 0, cols * cw, rows * ch)
    const share = 0.26 + r() * 0.32
    const lights = r() < 0.55 ? WARM : COOL
    for (let j = 0; j < rows; j++) {
      const whole = r() < 0.1 // butun qavat yonib turadi
      for (let i = 0; i < cols; i++) {
        const on = whole || r() < share * (kind === 2 ? 0.8 + 0.6 * hash(i, seed) : 1)
        const [x, y] = [i * cw, j * ch]
        const [mx, my] = kind === 1 ? [0.06, 0.3] : kind === 2 ? [0.28, 0.08] : [0.2, 0.22]
        g.fillStyle = on ? (r() < 0.12 ? COOL[1] : lights[Math.floor(r() * 4)]) : ['#232a42', '#1f2740', '#2a2c44'][Math.floor(r() * 3)]
        g.globalAlpha = on ? 0.55 + r() * 0.45 : 1
        g.fillRect(x + cw * mx, y + ch * my, cw * (1 - 2 * mx), ch * (1 - 2 * my))
        g.globalAlpha = 1
        if (near) {
          g.fillStyle = wall
          g.fillRect(x + cw * 0.48, y + ch * my, 1.6, ch * (1 - 2 * my))
          if (on && r() < 0.4) { g.fillStyle = 'rgba(40,26,40,.55)'; g.fillRect(x + cw * mx, y + ch * my, cw * (0.12 + r() * 0.22), ch * (1 - 2 * my)) } // parda
          if (on && r() < 0.16) { g.fillStyle = 'rgba(20,16,28,.8)'; g.beginPath(); g.arc(x + cw * 0.62, y + ch * 0.46, 2.6, 0, 7); g.fill(); g.fillRect(x + cw * 0.62 - 3.5, y + ch * 0.53, 7, ch * 0.26) } // derazadagi odam
        }
      }
    }
  })
}
/** Neon yozuv. */
const neonText = (text: string, color: string) => sheet(Math.max(160, text.length * 74), 128, (g) => {
  const w = g.canvas.width
  g.font = '700 86px "Roboto Condensed", Arial, sans-serif'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  for (const [blur, width, c] of [[26, 12, color], [12, 8, color], [0, 5, '#ffffff']] as const) { g.shadowColor = color; g.shadowBlur = blur; g.strokeStyle = c; g.lineWidth = width; g.strokeText(text, w / 2, 68, w - 30) }
})
/** Do'kon vitrinasi: yorug' ichkari, tokchalar va soyalar. */
const shop = (seed: number) => sheet(512, 160, (g) => {
  const r = random(seed + 60)
  const tint = [['#ffdf9e', '#c98a3a'], ['#c9ecff', '#4a86b4'], ['#ffd0e6', '#b0487e'], ['#e8ffd6', '#5e9a5a']][seed % 4]
  const bg = g.createLinearGradient(0, 0, 0, 160)
  bg.addColorStop(0, tint[0]); bg.addColorStop(1, tint[1])
  g.fillStyle = bg
  g.fillRect(0, 0, 512, 160)
  for (const i of range(46)) { g.fillStyle = ['#7a3b2a', '#2d5677', '#8a6a2a', '#3c6a44', '#6a2f5a', '#e8e0d0'][i % 6]; const [x, y] = [r() * 500, 40 + Math.floor(r() * 3) * 38]; g.fillRect(x, y - 16 * r(), 8 + r() * 14, 26) }
  g.fillStyle = 'rgba(30,18,30,.55)'
  for (const y of [70, 108, 146]) g.fillRect(0, y, 512, 4)
  for (const i of range(5)) { g.fillStyle = '#12131c'; g.fillRect(i * 126, 0, 9, 160) }
  g.fillStyle = '#12131c'
  for (let i = 0; i < 3; i++) { const x = 60 + r() * 400; g.beginPath(); g.arc(x, 78, 11, 0, 7); g.fill(); g.fillRect(x - 13, 88, 26, 72) }
})

export function shaharFar(s: Scene): void {
  const f = (x: number, z: number) => -1 + s.fbm(x, z, 60, 3, 2) * 2
  s.field(f, () => new THREE.Color(0x191a26), 8, -230, 300, 40)
  const [m, glow] = [new Mesher(), new Mesher()]
  const looks = range(14).map((i) => facade(i + 1, 12 + (i % 4) * 4, 34 + (i % 3) * 14, i % 3))
  /** Minora uy: old va yon yuzi rasmli, tepasi har xil. */
  const tower = (x: number, z: number, w: number, h: number, k: number) => {
    const y = f(x, z)
    const d = w * 0.8
    m.box(w, h, d, x, y, z, 0x15172a)
    const g = new THREE.PlaneGeometry(w, h).translate(x, y + h / 2, z + d / 2 + 0.05)
    s.sheet(g, looks[k % looks.length], true)
    const crown = hash(k, 31)
    const neon = NEON[Math.floor(hash(k, 32) * NEON.length)]
    if (crown < 0.24) { m.box(w * 0.7, h * 0.08, d * 0.7, x, y + h, z, 0x1b1e33); m.box(w * 0.42, h * 0.07, d * 0.42, x, y + h * 1.08, z, 0x1b1e33); m.rod([x, y + h * 1.14, z], [x, y + h * 1.36, z], 0.35, 0x3a3d55, 0.08); glow.box(0.7, 0.7, 0.7, x, y + h * 1.36, z, 0xff4030) }
    else if (crown < 0.44) for (const i of range(3)) glow.box(w * 1.02, 0.35, 0.3, x, y + h - 0.6 - i * 1.5, z + d / 2 + 0.2, neon)
    else if (crown < 0.6) for (const e of [-1, 1]) glow.box(0.38, h * 0.96, 0.3, x + (e * w) / 2, y + h * 0.02, z + d / 2 + 0.2, neon)
    else if (crown < 0.72) { m.add(new THREE.ConeGeometry(w * 0.7, h * 0.16, 4, 1).rotateY(Math.PI / 4).scale(1, 1, 0.8).translate(x, y + h * 1.08, z), 0x20233c); glow.box(w * 1.02, 0.4, 0.3, x, y + h, z + d / 2 + 0.2, 0xffd28a) }
    else { m.box(w * 0.3, 2.4, d * 0.3, x - w * 0.2, y + h, z, 0x1b1e33); if (h > 34) glow.box(0.6, 0.6, 0.6, x + w * 0.3, y + h + 0.6, z, 0xff4030) }
  }
  let k = 0
  for (const row of range(5)) {
    const z = -190 + row * 38
    for (let x = hash(row, 77) * 10; x < s.P - 8;) {
      const w = 9 + hash(k, 1) * 11
      // Markazda baland, chetda past: shaharning o'z qomati bor.
      const middle = Math.max(0, Math.cos(((x - 330) / s.P) * Math.PI * 2)) * 0.9 + Math.max(0, Math.cos(((x - 80) / s.P) * Math.PI * 4)) * 0.25
      const h = (13 + hash(k, 2) ** 1.6 * 30 + middle * (14 + hash(k, 3) * 24)) * (1.05 - row * 0.13)
      tower(x + w / 2, z - hash(k, 4) * 12, w, h, k)
      x += w + 1 + hash(k, 5) * (4 + row * 2)
      k++
    }
  }
  // Baland mast: uch oyoqli, halqa chiroqlar bilan. Hech qaysi haqiqiy minoraga o'xshatilmagan.
  for (const [mx, mz, mh] of [[214, -120, 74], [560, -150, 62]] as const) {
    for (const a of [0, 2.094, 4.189]) m.rod([mx + Math.cos(a) * 7, 0, mz + Math.sin(a) * 7], [mx, mh * 0.56, mz], 0.9, 0x2a2d44, 0.5)
    m.rod([mx, 0, mz], [mx, mh, mz], 1.1, 0x2a2d44, 0.16)
    for (const [i, at] of [0.36, 0.5, 0.56, 0.62].entries()) glow.add(new THREE.TorusGeometry(3.6 - i * 0.5, 0.3, 6, 40).rotateX(Math.PI / 2).translate(mx, mh * at, mz), NEON[(i + (mx > 300 ? 2 : 0)) % 5])
    m.tube(4, 3.2, 2.4, mx, mh * 0.57, mz, 0x20233c, 28)
    for (const i of range(5)) glow.box(0.6, 0.6, 0.6, mx, mh * (0.7 + i * 0.075), mz + 0.6, 0xff4030)
  }
  s.put(m)
  s.put(glow, true)
}

export function shaharNear(s: Scene, { broadleaf }: Woods): void {
  const f = () => -3.4
  s.field(f, (x, _y, z) => mix(0x1b1c26, 0x2b2d3a, s.fbm(x, z, 9, 20, 3)), 14, -86, 300, 30)
  const [m, glow] = [new Mesher(), new Mesher()]
  const looks = range(10).map((i) => facade(i + 40, 10 + (i % 3) * 3, 7 + (i % 4) * 2, i % 3, true))
  const shops = range(4).map(shop)
  const names = ([['CHOYXONA', '#2fd6ff'], ['NON', '#ffb02e'], ['KINO', '#ff3f9e'], ['GULLAR', '#ff6fc0'], ['MUZQAYMOQ', '#7fe9ff'], ['KITOB', '#9a8bff'], ['OSHXONA', '#ff8a3a'], ['24 SOAT', '#46ffb0']] as const).map(([t, c]) => neonText(t, c))
  let k = 0
  for (const row of range(3)) {
    const z = -46 + row * 17
    for (let x = hash(row, 71) * 5; x < s.P - 5;) {
      const w = 10 + hash(k, 41) * 8
      const h = (row === 2 ? 6 + hash(k, 42) * 7 : 10 + hash(k, 42) * 11) * (row === 1 ? 0.92 : 1)
      const mid = x + w / 2
      const face = z + 4.05
      m.box(w, h, 8, mid, f(), z, 0x181a2a).box(w + 0.4, 0.35, 8.4, mid, f() + h, z, 0x262a40)
      s.sheet(new THREE.PlaneGeometry(w - 0.4, h - 3.4).translate(mid, f() + 3.2 + (h - 3.4) / 2, face), looks[k % looks.length], true)
      if (row > 0) {
        s.sheet(new THREE.PlaneGeometry(w - 0.6, 2.5).translate(mid, f() + 1.4, face + 0.02), shops[k % 4], true)
        glow.box(w - 0.4, 0.1, 0.12, mid, f() + 2.78, face + 0.1, NEON[k % 5])
        // Soyabon va neon yozuv.
        m.add(new THREE.BoxGeometry(w - 0.8, 0.08, 1.3).rotateX(0.25).translate(mid, f() + 2.86, face + 0.55), [0x3a2440, 0x1d3a4a, 0x4a2a24][k % 3])
        const sign = names[k % names.length]
        const wide = Math.min(w * 0.86, (sign.width / 128) * 2.3)
        s.sheet(new THREE.PlaneGeometry(wide, (wide * 128) / sign.width).translate(mid - w * 0.08, Math.min(f() + 8.1, f() + h - 0.9), face + 0.3), sign, true)
      }
      if (hash(k, 43) < 0.5) for (const e of [-1, 1]) glow.box(0.12, h - 3.6, 0.1, mid + e * (w / 2 - 0.1), f() + 3.3, face + 0.06, NEON[(k + 2) % 5])
      if (hash(k, 44) < 0.6) for (const i of range(3)) m.box(0.9, 0.7, 0.7, mid - w * 0.25 + i * 1.5, f() + h + 0.3, z + 1.5, 0x30344a) // tomdagi uskunalar
      if (hash(k, 45) < 0.35) { m.rod([mid + w * 0.3, f() + h, z], [mid + w * 0.3, f() + h + 4, z], 0.06, 0x454a66); glow.box(0.22, 0.22, 0.22, mid + w * 0.3, f() + h + 4, z, 0xff4030) }
      x += w + (row === 2 ? 1.5 + hash(k, 46) * 9 : 0.4 + hash(k, 46) * 2)
      k++
    }
  }
  // Estakada va yonib turgan poyezd.
  const rail = 2.1
  m.box(s.P, 0.7, 2.6, s.P / 2, rail, -4.4, 0x2b2e42)
  for (const i of range(16)) { const x = ((i + 0.5) / 16) * s.P; m.box(1, rail + 3.6, 1.2, x, f() - 0.2, -4.4, 0x343850).box(2.4, 0.6, 2.4, x, rail - 0.6, -4.4, 0x343850) }
  glow.box(s.P, 0.07, 0.05, s.P / 2, rail + 0.1, -3.05, 0x2fd6ff)
  const cars = sheet(1024, 96, (g) => {
    g.fillStyle = '#dfe6f2'; g.fillRect(0, 0, 1024, 96)
    g.fillStyle = '#2f7fd6'; g.fillRect(0, 66, 1024, 12)
    for (const i of range(16)) { g.fillStyle = i % 4 === 3 ? '#8f9ab0' : '#ffe9b8'; g.fillRect(14 + i * 63, 16, i % 4 === 3 ? 34 : 50, i % 4 === 3 ? 72 : 36); if (i % 4 !== 3) { g.fillStyle = 'rgba(40,40,70,.6)'; for (const n of range(2)) { g.beginPath(); g.arc(28 + i * 63 + n * 20, 36, 6, 0, 7); g.fill(); g.fillRect(21 + i * 63 + n * 20, 42, 14, 10) } } }
  })
  for (const i of range(3)) { const x = 120 + i * 15.6; m.box(15, 2.7, 2.2, x, rail + 0.8, -4.4, 0x9aa6c0).box(14.6, 0.3, 1.8, x, rail + 3.5, -4.4, 0x5a6480); s.sheet(new THREE.PlaneGeometry(14.9, 2.5).translate(x, rail + 2.2, -3.27), cars, true) }
  glow.box(0.3, 0.4, 0.3, 120 + 46.9 - 7.8, rail + 1.5, -3.5, 0xfff6d8)
  s.put(m)
  s.put(glow, true)
  const dark = { low: 0x142a22, high: 0x355a3c, accent: 0x4a6a44, trunk: 0x2a2420 }
  const trees = [broadleaf(301, 1, 0.9, dark), broadleaf(302, 1, 1, dark)]
  grow(s, trees, spread(s, 44, 5, [2, -2], [2.8, 4.4], f))
}
