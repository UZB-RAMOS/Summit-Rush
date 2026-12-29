import { FACTORY, type Style } from '@sr/content'
import * as THREE from 'three'
import { hoodSpan } from './decal.ts'
import { addExtras, block, both, fin, foil, plate, spoilerOf, type Extra } from './extras.ts'
import type { Fit } from './fit.ts'
import type { P2, V3 } from './loft.ts'

/** red, bag, green — bo'yalgan mayda qismlar; taxi, flag, plate — rasmli yuzalar. */
export type Stuff = 'paint' | 'black' | 'matte' | 'chrome' | 'headLamp' | 'tailLamp' | 'red' | 'bag' | 'green' | 'taxi' | 'flag' | 'plate'

export interface Bench {
  fit: Fit
  add(g: THREE.BufferGeometry, m: Stuff): void
}

const { clamp, lerp } = THREE.MathUtils

/** Geometriyani belgilaydigan qismlar: shular bir xil bo'lsa, tayyor model qayta quriladi, faqat bo'yaladi. */
const SHAPED = ['wheels', 'spoiler', 'front', 'hood', 'skirts', 'arches', 'roof', 'rear', 'exhaust', 'plate', 'size', 'tyre'] as const
export const shapeKey = (style: Style): string =>
  [...SHAPED.map((k) => (k === 'hood' && (style.hood === 'karbon') ? '' : style[k])), style.stance === 'keng' ? 'keng' : '', style.helmet === 'doppi' ? 'doppi' : ''].join('/')

/** Model faylidagi guruh → tuning bo'limi: qism tanlansa, zavodniki olib tashlanadi. */
export const REPLACED: Record<string, (style: Style) => boolean> = {
  spoiler: (s) => !!s.spoiler, front: (s) => !!s.front, skirts: (s) => !!s.skirts, rear: (s) => !!s.rear, roof: (s) => !!s.roof, exhaust: (s) => !!s.exhaust, wheel: (s) => !!s.wheels,
}

/** Ikki nuqta orasidagi sterjen. */
function rod(a: V3, b: V3, r: number, sides = 8): THREE.BufferGeometry {
  const [from, to] = [new THREE.Vector3(...a), new THREE.Vector3(...b)]
  const way = to.clone().sub(from)
  return new THREE.CylinderGeometry(r, r, way.length(), sides).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize())).translate(...from.add(to).multiplyScalar(0.5).toArray())
}
const tube = (points: V3[], r: number, steps = 40, sides = 10, tension = 0.3) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, 'catmullrom', tension), steps, r, sides)
/** Burchaklari yumaloq quti. */
function chest(w: number, h: number, d: number, x: number, y: number, z: number, r = 0.03): THREE.BufferGeometry {
  const s = new THREE.Shape()
  const [a, b] = [w / 2 - r, h / 2 - r]
  s.moveTo(-a, -b); s.lineTo(a, -b); s.lineTo(a, b); s.lineTo(-a, b); s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3 }).translate(x, y + h / 2, z - d / 2 + r)
}

/** Kuzov bo'laklarini yig'adi: zavod bezaklari, ustiga tuningdagilar. Fizikadagi mashina o'zgarmaydi. */
export function fitParts({ fit, add }: Bench, style: Style = FACTORY): void {
  const { tail, nose, axles, arch, wide } = fit
  const [front, rear] = axles
  const [ut, um, un] = [fit.under(rear - arch[1] - 0.1), fit.under((front + rear) / 2), fit.under(nose - 0.2)]
  const [belt0, belt6] = [fit.belt(tail + 0.12), fit.belt(nose - 0.15)]
  const [w0, w4] = [fit.width(tail + 0.12), fit.width(nose - 0.2)]
  const roofY = fit.roof.y
  const top = (x: number, z: number) => fit.find('top', x, Math.abs(z))?.p[1] ?? null

  const extras: Extra[] = [...spoilerOf(fit, style.spoiler), ...(style.rear === 'diffuzor' ? ['diffuser' as const] : []), ...(style.roof === 'havo' ? ['scoop' as const] : [])]
  addExtras(extras, { fit, top, add })

  // ——— Old bamper
  if (style.front === 'lab' || style.front === 'poyga') {
    const race = style.front === 'poyga'
    const out = race ? 0.1 : 0.058
    const y = un - 0.004
    add(plate(both(fit.outline(front + arch[0] + 0.05, nose, out)), y, 0.022), 'black')
    if (race) {
      const line = fit.outline(front + arch[0] + 0.05, nose, out - 0.012)
      // Ustunchalar, chekka devorcha va burchakdagi qanotchalar.
      for (const z of [-0.34, 0.34]) add(rod([nose + out * 0.35, y, z], [nose - 0.035, y + 0.17, z], 0.008), 'chrome')
      const [ex, ez] = line[Math.min(line.length - 1, 1)]
      for (const k of [-1, 1]) add(fin([[ex - 0.02, y], [ex - 0.02, y + 0.1], [ex + 0.24, y + 0.075], [ex + 0.27, y]], k * ez, 0.012, true), 'black')
      for (const up of [0.1, 0.2]) {
        const at = fit.find('side', nose - 0.27, y + up)
        if (!at) continue
        const g = plate([[0.13, 0], [-0.13, 0], [-0.15, 0.1], [-0.06, 0.1]], 0, 0.01).rotateZ(-0.2).translate(nose - 0.27, y + up, at.p[2] - 0.01)
        add(mirrorZ(g), 'black')
        add(g, 'black')
      }
    }
  } else if (style.front === 'temir') {
    // Temir bamper: og'ir to'sin, quvur yoy, ikki projektor, ostida himoya taxtasi.
    const x = nose + 0.09
    const low = Math.max(un - 0.02, -0.16)
    const high = Math.min(belt6 + 0.1, low + 0.6)
    const half = w4 * 0.94
    add(chest(0.13, 0.15, half * 2, x - 0.02, low + 0.03, 0, 0.025), 'black')
    add(tube([[x + 0.02, low + 0.1, -half * 0.62], [x + 0.05, high * 0.75 + low * 0.25, -half * 0.6], [x + 0.03, high, -half * 0.42], [x + 0.03, high + 0.02, 0], [x + 0.03, high, half * 0.42], [x + 0.05, high * 0.75 + low * 0.25, half * 0.6], [x + 0.02, low + 0.1, half * 0.62]], 0.03, 64, 10), 'black')
    add(rod([x + 0.045, (low + high) / 2 + 0.05, -half * 0.58], [x + 0.045, (low + high) / 2 + 0.05, half * 0.58], 0.022), 'black')
    for (const z of [-0.24, 0.24]) {
      add(new THREE.CylinderGeometry(0.08, 0.066, 0.08, 20).rotateZ(-Math.PI / 2).translate(x + 0.08, (low + high) / 2 + 0.05, z), 'black')
      add(new THREE.CircleGeometry(0.068, 20).rotateY(Math.PI / 2).translate(x + 0.122, (low + high) / 2 + 0.05, z), 'headLamp')
      add(new THREE.TorusGeometry(0.022, 0.009, 8, 16).rotateY(Math.PI / 2).translate(x + 0.055, low + 0.1, z * 2.2), 'red')
    }
    add(block(0.32, 0.014, half * 1.05, x - 0.13, low - 0.005, 0, 0.42), 'chrome')
  }

  // ——— Ostona
  if (style.skirts === 'lab' || style.skirts === 'poyga') {
    const race = style.skirts === 'poyga'
    const line = fit.outline(rear + arch[1] + 0.03, front - arch[0] - 0.03, race ? 0.078 : 0.05)
    const y = um - 0.006
    for (const z of [-1, 1]) add(plate([...line.map(([x, w]): P2 => [x, w * z]), [line[line.length - 1][0], 0.5 * z], [line[0][0], 0.5 * z]], y, 0.026), 'black')
    if (race) for (const z of [-1, 1]) {
      const [x, w] = line[0]
      add(fin([[x + 0.34, y], [x + 0.1, y + 0.15], [x + 0.01, y + 0.17], [x, y]], z * (w - 0.012), 0.014, true), 'black')
      add(fin([[line[line.length - 1][0], y], [line[line.length - 1][0] - 0.02, y + 0.06], [line[line.length - 1][0] - 0.2, y]], z * (line[line.length - 1][1] - 0.012), 0.012, true), 'red')
    }
  } else if (style.skirts === 'quvur') {
    const line = fit.outline(rear + arch[1] + 0.06, front - arch[0] - 0.06, 0.1)
    const y = um - 0.01
    for (const z of [-1, 1]) {
      const [a, b] = [line[0], line[line.length - 1]]
      add(tube([[a[0] - 0.03, y + 0.05, z * (a[1] - 0.17)], ...line.filter((_, i) => i % 6 === 0 || i === line.length - 1).map(([x, w]): V3 => [x, y, z * w]), [b[0] + 0.03, y + 0.05, z * (b[1] - 0.17)]], 0.034, 60, 12), 'chrome')
      for (const t of [0.2, 0.5, 0.8]) {
        const [x, w] = line[Math.round(t * (line.length - 1))]
        add(rod([x, y, z * w], [x, y + 0.04, z * (w - 0.24)], 0.016), 'black')
      }
      for (const t of [0.33, 0.67]) { const [x, w] = line[Math.round(t * (line.length - 1))]; add(block(0.3, 0.012, 0.06, x, y + 0.034, z * w), 'black') }
    }
  }

  // ——— G'ildirak qanoti: kuzovdan chiqib turgan yoy, murvatlari bilan
  if (style.arches) {
    const slim = style.arches === 'himoya'
    const [reach, puff] = slim ? [0.058, 0.026] : [0.105, 0.062]
    const profile: P2[] = [[reach, 0.002], [reach * 0.82, puff * 0.62], [reach * 0.45, puff * 0.98], [0.012, puff], [-0.004, puff * 0.7], [-0.004, -0.05]]
    for (const [i0, x0] of axles.entries()) {
      const R = arch[i0]
      const steps = 44
      const [a0, a1] = [-0.12, Math.PI + 0.12]
      const p: number[] = []
      const index: number[] = []
      const skin: number[] = []
      let held = wide
      const depth = (x: number, y: number) => (held = fit.find('side', x, Math.max(y, um + 0.03))?.p[2] ?? held)
      const at = (i: number) => lerp(a0, a1, i / steps)
      for (let i = 0; i <= steps; i++) for (const [r] of profile) skin.push(depth(x0 + Math.cos(at(i)) * (R + Math.max(0.004, r)), Math.sin(at(i)) * (R + Math.max(0.004, r))))
      for (let i = 0; i <= steps; i++) {
        const ends = Math.min(1, i / 4, (steps - i) / 4) // uchlari kuzovga singadi
        profile.forEach(([r, z], j) => {
          const base = Math.max(skin[i * profile.length + j], j ? skin[i * profile.length + 3] : 0)
          const q = R + r
          p.push(x0 + Math.cos(at(i)) * q, Math.sin(at(i)) * q, base + (z > 0 ? z * lerp(0.55, 1, ends) : z))
          if (i && j) {
            const n = profile.length
            const [a, b, c, d] = [(i - 1) * n + j - 1, (i - 1) * n + j, i * n + j - 1, i * n + j]
            index.push(a, c, b, b, c, d)
          }
        })
      }
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
      g.setIndex(index)
      g.computeVertexNormals()
      // Normal tashqariga qarasin.
      if (g.attributes.normal.getZ(Math.floor(steps / 2) * profile.length + 2) < 0) { reverse(g); g.computeVertexNormals() }
      const stuff: Stuff = style.arches === 'rangli' ? 'paint' : 'black'
      add(mirrorZ(g), stuff)
      add(g, stuff)
      if (!slim) for (let i = 0; i < 7; i++) {
        const a = lerp(0.18, Math.PI - 0.18, i / 6)
        const r = R + reach * 0.62
        const [bx, by] = [x0 + Math.cos(a) * r, Math.sin(a) * r]
        const z = depth(bx, by) + puff * 0.86
        for (const k of [-1, 1]) add(new THREE.CylinderGeometry(0.011, 0.013, 0.012, 6).rotateX((k * Math.PI) / 2).translate(bx, by, k * z), 'chrome')
      }
    }
  }

  // ——— Kapot
  const [h0, h1] = hoodSpan(fit)
  const long = h1 - h0
  if (style.hood === 'havo') {
    const [L, W, high] = [clamp(long * 0.62, 0.34, 0.62), 0.46, 0.09]
    const x = lerp(h0, h1, 0.42)
    const g = new THREE.BoxGeometry(L, 1, W, 12, 2, 12)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const u = p.getX(i) / L + 0.5
      const side = Math.abs(p.getZ(i)) / (W / 2)
      const skin = top(x + p.getX(i), p.getZ(i)) ?? top(x, 0) ?? 0
      const rise = 0.006 + high * u * u * (3 - 2 * u) * (1 - 0.35 * side ** 4)
      p.setXYZ(i, x + p.getX(i) + (p.getY(i) > 0.1 ? 0.03 * u : 0), skin + (p.getY(i) + 0.5) * rise - (p.getY(i) < -0.1 ? 0.03 : 0), p.getZ(i) * (1 - 0.12 * (p.getY(i) + 0.5)))
    }
    g.computeVertexNormals()
    add(g, 'paint')
    const y = top(x + L / 2, 0) ?? 0
    add(chest(0.03, high * 0.62, W * 0.76, x + L / 2 + 0.008, y + high * 0.22, 0, 0.012), 'matte')
  } else if (style.hood === 'panjara') {
    for (const z of [-0.31, 0.31]) for (let i = 0; i < 6; i++) {
      const x = lerp(lerp(h0, h1, 0.2), lerp(h0, h1, 0.68), i / 5)
      const y = top(x, z)
      if (y === null) continue
      const slope = Math.atan(((top(x + 0.03, z) ?? y) - (top(x - 0.03, z) ?? y)) / 0.06)
      add(block(long * 0.085, 0.008, 0.26, 0, 0, 0, slope - 0.32).translate(x, y + 0.012, z), 'black')
    }
  } else if (style.hood === 'motor') {
    // Kapotdan chiqib turgan motor: blok, kompressor, havo karnaylari va tasma.
    const x = lerp(h0, h1, 0.42)
    const y = (top(x, 0) ?? 0.4) - 0.03
    const k = clamp(long / 0.9, 0.72, 1)
    add(chest(0.36 * k, 0.12, 0.34, x, y, 0, 0.02), 'black')
    for (const z of [-1, 1]) add(chest(0.4 * k, 0.05, 0.1, x, y + 0.07, z * 0.13, 0.018), 'red')
    add(chest(0.32 * k, 0.12, 0.2, x, y + 0.12, 0, 0.03), 'chrome')
    for (let i = 0; i < 6; i++) add(block(0.012, 0.13, 0.215, x + (i - 2.5) * 0.045 * k, y + 0.18), 'chrome')
    add(chest(0.26 * k, 0.03, 0.19, x, y + 0.235, 0, 0.01), 'black')
    add(chest(0.24 * k, 0.085, 0.25, x - 0.01, y + 0.26, 0, 0.026), 'chrome')
    for (const z of [-0.075, 0, 0.075]) {
      add(new THREE.CircleGeometry(0.031, 18).rotateY(Math.PI / 2).translate(x + 0.121 * k, y + 0.303, z), 'matte')
      add(new THREE.TorusGeometry(0.031, 0.006, 6, 18).rotateY(Math.PI / 2).translate(x + 0.121 * k, y + 0.303, z), 'red')
    }
    for (const [dy, r] of [[0.18, 0.058], [0.05, 0.05]]) add(new THREE.CylinderGeometry(r, r, 0.03, 20).rotateZ(Math.PI / 2).translate(x + 0.205 * k, y + dy, 0), 'chrome')
    for (const z of [-0.05, 0.05]) add(rod([x + 0.205 * k, y + 0.05, z], [x + 0.205 * k, y + 0.18, z * 1.12], 0.006, 5), 'black')
  }

  // ——— Tom
  const [r0, r1] = fit.roof.x
  const over = (x: number, z: number) => top(x, z) ?? roofY - 0.04
  const zw = fit.roof.half * 0.66
  const [mid, span] = [(r0 + r1) / 2, r1 - r0]
  const bars = (up: number) => {
    for (const x of [lerp(r0, r1, 0.22), lerp(r0, r1, 0.78)]) {
      add(chest(0.045, 0.02, zw * 2 + 0.06, x, roofY + up - 0.02, 0, 0.008), 'black')
      for (const z of [-zw, zw]) add(rod([x, over(x, z) - 0.01, z], [x, roofY + up, z], 0.016), 'black')
    }
  }
  if (style.roof === 'chiroq') {
    const x = lerp(r0, r1, 0.86)
    const y = over(x, 0) + 0.035
    add(chest(0.075, 0.085, zw * 2.1, x, y, 0, 0.018), 'black')
    for (let i = 0; i < 6; i++) add(block(0.012, 0.05, (zw * 2.1) / 7.4, x + 0.042, y + 0.043, (i - 2.5) * ((zw * 2.1) / 6.4)), 'headLamp')
    for (const z of [-zw * 0.8, zw * 0.8]) add(rod([x, over(x, z) - 0.01, z], [x, y + 0.02, z], 0.014), 'black')
  } else if (style.roof === 'quti') {
    bars(0.05)
    const L = clamp(span * 1.05, 0.85, 1.35)
    const c = new THREE.Shape()
    c.moveTo(-L / 2, 0.03)
    c.quadraticCurveTo(-L / 2, 0.2, -L * 0.36, 0.215)
    c.lineTo(L * 0.1, 0.215)
    c.quadraticCurveTo(L * 0.42, 0.2, L / 2, 0.05)
    c.quadraticCurveTo(L / 2, 0, L * 0.45, 0)
    c.lineTo(-L * 0.46, 0)
    c.closePath()
    add(new THREE.ExtrudeGeometry(c, { depth: zw * 1.1, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.06, bevelSegments: 4, curveSegments: 14 }).translate(mid, roofY + 0.085, -zw * 0.55), 'black')
    for (const z of [-1, 1]) add(block(L * 0.94, 0.012, 0.008, mid, roofY + 0.15, z * (zw * 0.55 + 0.062)), 'chrome')
  } else if (style.roof === 'yuk') {
    bars(0.06)
    const L = clamp(span * 0.95, 0.8, 1.5)
    const y = roofY + 0.075
    const rim = (up: number): V3[] => [[mid - L / 2, y + up, -zw], [mid + L / 2, y + up, -zw], [mid + L / 2, y + up, zw], [mid - L / 2, y + up, zw]]
    for (const up of [0, 0.1]) rim(up).forEach((a, i, all) => add(rod(a, all[(i + 1) % 4], 0.012, 6), 'black'))
    for (const [x, , z] of [...rim(0), [mid, 0, -zw], [mid, 0, zw]] as V3[]) add(rod([x, y, z], [x, y + 0.1, z], 0.01, 6), 'black')
    for (let i = 0; i < 6; i++) add(rod([mid - L / 2 + ((i + 0.5) * L) / 6, y, -zw], [mid - L / 2 + ((i + 0.5) * L) / 6, y, zw], 0.009, 5), 'black')
    add(chest(L * 0.4, 0.2, zw * 0.95, mid - L * 0.24, y + 0.012, zw * 0.42), 'bag')
    for (const k of [-0.1, 0.1]) add(chest(0.03, 0.212, zw * 0.97, mid - L * 0.24 + k * L, y + 0.008, zw * 0.42, 0.008), 'black')
    add(chest(L * 0.32, 0.27, zw * 0.75, mid - L * 0.25, y + 0.012, -zw * 0.5), 'green')
    add(chest(L * 0.3, 0.15, zw * 0.8, mid + L * 0.19, y + 0.012, zw * 0.45), 'red')
    add(new THREE.CylinderGeometry(0.085, 0.085, zw * 1.5, 18).rotateX(Math.PI / 2).translate(mid + L * 0.41, y + 0.09, 0), 'green')
  } else if (style.roof === 'bayroq') {
    const x = lerp(r0, r1, 0.12)
    const y = over(x, zw * 0.7)
    add(rod([x, y - 0.02, zw * 0.7], [x - 0.05, y + 0.7, zw * 0.7], 0.008, 6), 'black')
    const cloth = new THREE.PlaneGeometry(0.4, 0.25, 12, 1).translate(-0.2, 0, 0)
    const p = cloth.attributes.position
    for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 15) * 0.032 * Math.min(1, -p.getX(i) * 6))
    cloth.computeVertexNormals()
    add(cloth.translate(x - 0.05, y + 0.57, zw * 0.7), 'flag')
  } else if (style.roof === 'taksi') {
    const y = over(mid, 0) + 0.012
    add(chest(0.52, 0.03, 0.2, mid, y, 0, 0.01), 'black')
    add(chest(0.46, 0.15, 0.15, mid, y + 0.03, 0, 0.02), 'black')
    for (const k of [0, Math.PI]) add(new THREE.PlaneGeometry(0.45, 0.14).translate(0, 0, 0.078).rotateY(k).translate(mid, y + 0.105, 0), 'taxi')
  }

  // ——— Orqa bamper
  if (style.rear === 'poyga') {
    const line = fit.outline(tail, rear - arch[1] - 0.06, 0.03)
    const y = ut - 0.006
    add(plate(both(line), y, 0.02), 'black')
    const end = fit.find('rear', 0, ut + 0.12)?.p[0] ?? tail
    for (let i = -4; i <= 4; i++) add(fin([[end - 0.09, y + 0.09], [end - 0.11, y - 0.012], [end + 0.06, ut - 0.06], [end + 0.32, ut - 0.07], [end + 0.42, y]], (i * wide * 0.68) / 4, 0.012, true), 'black')
    add(foil(0.12, 0.018, wide * 1.36, end - 0.09, y + 0.02, 0.3), 'black')
    add(chest(0.05, 0.05, 0.13, end - 0.04, y + 0.06, 0, 0.01), 'black')
    add(block(0.008, 0.032, 0.1, end - 0.068, y + 0.085), 'tailLamp')
  } else if (style.rear === 'loy') {
    for (const [i, x] of axles.entries()) for (const z of [-1, 1]) {
      const R = arch[i]
      const w = fit.find('side', x - R - 0.05, um + 0.06)?.p[2] ?? wide
      // Pastki cheti g'ildirak tagidan 11 sm yuqorida.
      const [low, high] = [Math.max(um - 0.185, 0.11 - R), um + 0.085]
      add(block(0.012, high - low, 0.23, x - R - 0.015, (low + high) / 2, z * (w - 0.12), 0.08), 'red')
      add(block(0.02, 0.04, 0.24, x - R - 0.012, um + 0.07, z * (w - 0.12), 0.08), 'black')
    }
  }

  // ——— Egzoz
  const { list, side } = pipes(fit, w0, ut, style)
  for (const [z, y, r] of list) {
    const x = (fit.find('rear', z, y)?.p[0] ?? tail) - 0.012
    for (const k of z ? [-1, 1] : [1]) {
      add(new THREE.CylinderGeometry(r, r, 0.14, 24, 1, true).rotateZ(Math.PI / 2).translate(x + 0.06, y, z * k), 'chrome')
      add(new THREE.TorusGeometry(r * 0.96, r * 0.12, 8, 24).rotateY(Math.PI / 2).translate(x - 0.01, y, z * k), 'chrome')
      add(new THREE.CircleGeometry(r * 0.95, 20).rotateY(-Math.PI / 2).translate(x + 0.03, y, z * k), 'matte')
    }
  }
  if (side === 'yon') {
    const line = fit.outline(rear + arch[1] + 0.1, front - arch[0] - 0.04, 0.045)
    const y = um + 0.035
    for (const z of [-1, 1]) {
      const [a, b] = [line[0], line[line.length - 1]]
      add(tube([[b[0], y + 0.1, z * (b[1] - 0.14)], [b[0] - 0.1, y + 0.02, z * (b[1] - 0.01)], ...line.filter((_, i) => i % 7 === 3).reverse().map(([x, w]): V3 => [x, y, z * w]), [a[0], y, z * (a[1] + 0.01)], [a[0] - 0.06, y - 0.01, z * (a[1] + 0.07)]], 0.042, 70, 14), 'chrome')
      add(new THREE.SphereGeometry(0.043, 14, 10).scale(0.35, 1, 1).rotateY(z * 0.9).translate(a[0] - 0.063, y - 0.01, z * (a[1] + 0.073)), 'matte')
      // Issiqlik to'sig'i: teshikli qora qobiq.
      const [c, d] = [line[Math.round(line.length * 0.38)], line[Math.round(line.length * 0.82)]]
      add(tube([c, d].map(([x, w]): V3 => [x, y, z * w]), 0.05, 12, 14), 'black')
      for (let i = 0; i < 8; i++) { const t = (i + 0.5) / 8; add(block(0.03, 0.03, 0.01, lerp(c[0], d[0], t), y, z * (lerp(c[1], d[1], t) + 0.047)), 'matte') }
    }
  } else if (side === 'tik') {
    const x = Math.max(fit.meta.cabin - 0.1, tail + 0.16)
    const z0 = Math.min(fit.roof.half, wide * 0.7)
    const base = top(x, z0) ?? fit.belt(x)
    const high = roofY + 0.2
    for (const z of [-z0, z0]) {
      add(rod([x, base - 0.06, z], [x, high, z], 0.045, 18), 'chrome')
      add(rod([x, base + 0.05, z], [x, base + (high - base) * 0.6, z], 0.056, 18), 'black')
      add(rod([x, high - 0.02, z], [x - 0.09, high + 0.07, z], 0.045, 18), 'chrome')
      add(new THREE.CircleGeometry(0.038, 18).rotateY(-Math.PI / 2).rotateZ(-0.8).translate(x - 0.093, high + 0.073, z), 'matte')
      for (let i = 0; i < 5; i++) add(new THREE.TorusGeometry(0.057, 0.005, 5, 18).rotateX(Math.PI / 2).translate(x, base + 0.09 + i * (high - base) * 0.11, z), 'chrome')
    }
  }

  // ——— Raqam belgisi: orqada va oldida
  if (style.plate) {
    for (const way of [-1, 1]) {
      const y = way < 0 ? lerp(ut, belt0, 0.52) : lerp(un, belt6, 0.36)
      const at = fit.find(way < 0 ? 'rear' : 'front', 0.12, y)?.p[0] ?? (way < 0 ? tail : nose)
      const x = at + way * 0.022 + (way > 0 && style.front === 'temir' ? 0.16 : 0)
      add(chest(0.02, 0.125, 0.5, x - way * 0.006, y - 0.0625, 0, 0.006), 'black')
      add(new THREE.PlaneGeometry(0.48, 0.108).rotateY((way * Math.PI) / 2).translate(x + way * 0.007, y, 0), 'plate')
    }
  }
}

/** Egzoz og'zi: turbo olovi shu yerdan chiqadi. z — o'rtadan uzoqligi: 0 — bitta, o'rtada; manfiy — faqat chapda. */
export function nozzle(fit: Fit, style: Style): [x: number, y: number, z: number] {
  const { list, side } = pipes(fit, fit.width(fit.tail + 0.12), fit.under(fit.axles[1] - fit.arch[1] - 0.1), style)
  if (side === 'tik') return [Math.max(fit.meta.cabin - 0.1, fit.tail + 0.16) - 0.09, fit.roof.y + 0.27, Math.min(fit.roof.half, fit.wide * 0.7)]
  const stock = fit.meta.exhaust ?? []
  const all = list.length ? list : fit.meta.flame ? [fit.meta.flame] : stock.length ? stock : [[0.45, fit.under(0) + 0.1]]
  const mean = (i: number) => all.reduce((sum, p) => sum + p[i], 0) / all.length
  const [z, y] = [mean(0), mean(1)]
  return [(fit.find('rear', Math.abs(z), y)?.p[0] ?? fit.tail) + 0.03, y, z]
}

/** Tanlangan egzoz quvurlari; zavodniki model faylining o'zida. */
function pipes(fit: Fit, w: number, ut: number, { exhaust: id }: Style): { list: [z: number, y: number, r: number][]; side: string } {
  if (!id) return { list: [], side: '' }
  const y = Math.min(fit.meta.exhaust?.[0]?.[1] ?? ut + 0.07, ut + 0.2)
  if (id === 'markaz') return { list: [[0.075, y, 0.056]], side: '' }
  if (id === 'tort') return { list: [[w * 0.46, y, 0.043], [w * 0.46 + 0.1, y, 0.043]], side: '' }
  if (id === 'yirik') return { list: [[w * 0.56, y, 0.074]], side: '' }
  return { list: [], side: id }
}

/** Uchburchaklar yo'nalishini teskarisiga o'giradi. */
function reverse(g: THREE.BufferGeometry): void {
  const i = g.index!
  for (let k = 0; k < i.count; k += 3) { const b = i.getX(k + 1); i.setX(k + 1, i.getX(k + 2)); i.setX(k + 2, b) }
}
/** Narigi tomon uchun ko'zgu nusxa. */
function mirrorZ(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const m = g.clone().scale(1, 1, -1)
  if (!m.index) m.setIndex(Array.from({ length: m.attributes.position.count }, (_, i) => i))
  reverse(m)
  return m
}
