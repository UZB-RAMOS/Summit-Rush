import * as THREE from 'three'
import type { Lofts } from './body.ts'
import type { Extra, Shape } from './frame.ts'
import type { P2 } from './loft.ts'

type Material = 'paint' | 'black' | 'matte' | 'chrome' | 'headLamp' | 'tailLamp'
interface Kit {
  shape: Shape
  roof: number
  loft: Lofts
  /** Kuzovning (x, z) nuqtadagi balandligi. */
  top(x: number, z: number): number | null
  add(g: THREE.BufferGeometry, m: Material): void
}

export const block = (w: number, h: number, d: number, x: number, y: number, z = 0, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z)

/** Qanot kesimi: old qirrasi yumaloq, orqasi ingichka. bow — o'rtasi oldinga egiladi. */
export function foil(chord: number, thick: number, span: number, x: number, y: number, tilt: number, bow = 0): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(chord / 2, 0)
  s.bezierCurveTo(chord / 2, thick, 0, thick, -chord / 2, 0.004)
  s.lineTo(-chord / 2, -0.004)
  s.bezierCurveTo(0, -thick * 0.2, chord / 2, -thick * 0.5, chord / 2, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: span, steps: bow ? 16 : 1, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -span / 2).rotateZ(tilt)
  if (bow) {
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + bow * (1 - (p.getZ(i) / (span / 2)) ** 2))
    g.computeVertexNormals()
  }
  return g.translate(x, y, 0)
}

/** Yassi plita: tepadan ko'rinishdagi (x, z) ko'pburchak, qalinligi bilan. */
export function plate(points: P2[], y: number, thick: number): THREE.BufferGeometry {
  const s = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, z)))
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.004, bevelSegments: 1 }).rotateX(Math.PI / 2).translate(0, y + thick / 2, 0)
}

/** Yon ko'rinishdagi yupqa qirqma: qanot tirgagi, suzgich. */
export function fin(points: P2[], z: number, thick: number, straight = false): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(...points[0])
  if (straight) for (const p of points.slice(1, -1)) s.lineTo(...p)
  else s.splineThru(points.slice(1, -1).map(([x, y]) => new THREE.Vector2(x, y)))
  s.lineTo(...points[points.length - 1])
  s.closePath()
  return new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false, curveSegments: 16 }).translate(0, 0, z - thick / 2)
}

const SPOILERS: Extra[] = ['lip', 'duck', 'wing', 'swan', 'bridge', 'twinFin']
/** Tuningda tanlangan spoyler zavodnikining o'rniga turadi. Tomi dumigacha cho'zilgan mashinada u tom chetiga o'rnatiladi. */
export function withSpoiler(shape: Shape, id: string): Extra[] {
  if (!id) return shape.extras
  const rest = shape.extras.filter((e) => !SPOILERS.includes(e))
  const chosen = ({ lab: 'lip', dum: 'duck', qanot: 'wing', baland: 'swan' } as Record<string, Extra>)[id]
  if (!chosen) return rest
  const { x, y } = shape.cabin
  const last = y.length - 1
  const boxy = x[0][last] < shape.frame.x[0] + 0.62
  return [...rest, boxy ? ({ lip: 'roofLip', duck: 'roofDuck', wing: 'roofWing', swan: 'roofSwan' } as Record<string, Extra>)[chosen] : chosen]
}

/** Kuzov pastki chetining tepadan ko'rinishi, ozgina tashqariga surilgan. */
export function outlineOf(loft: Lofts, from: number, to: number, out: number): P2[] {
  const line: P2[] = []
  for (let u = 0; u <= loft.body.uMax + 1e-9; u += 0.1) {
    const { p, n } = loft.body.spot(Math.min(u, loft.body.uMax), 1.6)
    if (p[0] < from || p[0] > to) continue
    const k = Math.hypot(n[0], n[2]) || 1
    line.push([p[0] + (n[0] / k) * out, Math.max(0, p[2] + (n[2] / k) * out)])
  }
  return line
}
export const both = (line: P2[]): P2[] => [...line, ...[...line].reverse().map(([x, z]): P2 => [x, -z])]

/** Kuzovga qo'shiladigan alohida qismlar. */
export function addExtras(list: Extra[], { shape, roof, loft, top, add }: Kit): void {
  const { frame, axles, arch } = shape
  const [tail, nose] = frame.x
  const inner = Math.max(...frame.w)
  const wide = frame.w[1]
  const deck = (x: number) => {
    // Orqa kapotning shu nuqtadagi haqiqiy balandligi.
    let best = 0
    let near = Infinity
    for (let u = 0; u < loft.body.uMax; u += 0.05) {
      const p = loft.body.point(u, loft.body.vMax)
      if (Math.abs(p[0] - x) < near) { near = Math.abs(p[0] - x); best = p[1] }
    }
    return best
  }
  const outline = (from: number, to: number, out: number) => outlineOf(loft, from, to, out)
  /** Kuzov tagining haqiqiy balandligi: qo'shimcha plita shunga yopishib turadi. */
  const foot = (u: number) => loft.body.spot(u, 0.35).p[1]
  const under = frame.under[0]

  for (const e of list) {
    if (e === 'lip' || e === 'duck') {
      // Dum qanotchasi kuzovdan o'sib chiqadi: har nuqtasi ostidagi yuzaga ergashadi. duck — baland qayrilgani.
      const high = e === 'duck' ? 0.095 : 0.062
      const x = tail + 0.2
      const span = wide * 1.7
      const g = new THREE.BoxGeometry(0.34, 0.1, span, 6, 1, 40)
      const p = g.attributes.position
      let ground = deck(x)
      const heights = Array.from({ length: 21 }, (_, i) => (ground = top(x, (i / 20) * span * 0.5) ?? ground))
      for (let i = 0; i < p.count; i++) {
        const back = 0.5 - p.getX(i) / 0.34
        const side = Math.abs(p.getZ(i)) / (span / 2)
        const rise = p.getY(i) > 0 ? 0.004 + high * back * back * (1 - side ** 6) : -0.05
        p.setXYZ(i, x + p.getX(i) + 0.05 * (1 - side * side) * -1 + 0.03 * side ** 4, heights[Math.round(side * 20)] + rise - back * 0.012, p.getZ(i))
      }
      g.computeVertexNormals()
      add(g, 'paint')
    } else if (e === 'wing') {
      const x = tail + 0.2
      const y = deck(x + 0.1) + 0.21
      add(foil(0.31, 0.034, wide * 1.78, x, y, -0.1), 'black')
      for (const z of [-1, 1]) {
        add(fin([[x + 0.19, y - 0.1], [x + 0.17, y + 0.04], [x - 0.17, y + 0.075], [x - 0.18, y - 0.07]], z * wide * 0.89, 0.014), 'black')
        add(block(0.15, 0.25, 0.02, x + 0.05, y - 0.115, z * 0.42, -0.28), 'black')
      }
    } else if (e === 'swan') {
      // Tirgaklar qanotni tepasidan ushlaydi: osti toza qoladi.
      const x = tail + 0.12
      const base = deck(x + 0.3)
      const y = base + 0.29
      add(foil(0.34, 0.036, wide * 1.84, x, y, -0.14), 'black')
      add(foil(0.13, 0.02, wide * 1.84, x - 0.21, y + 0.075, -0.42), 'black')
      for (const z of [-1, 1]) {
        add(fin([[x + 0.2, y - 0.09], [x + 0.18, y + 0.05], [x - 0.24, y + 0.13], [x - 0.27, y - 0.06]], z * wide * 0.92, 0.014), 'black')
        add(fin([[x + 0.42, base - 0.05], [x + 0.36, base + 0.17], [x + 0.21, y + 0.09], [x + 0.03, y + 0.075], [x + 0.02, y + 0.03], [x + 0.17, y + 0.04], [x + 0.27, base + 0.12], [x + 0.28, base - 0.05]], z * 0.36, 0.018), 'black')
      }
    } else if (e === 'roofLip' || e === 'roofDuck' || e === 'roofWing' || e === 'roofSwan') {
      // Tom chetidagi soyabon: past qismi kuzov rangida, balandi qora va tirgakli.
      const { x: posts, w, y, drop } = shape.cabin
      const last = y.length - 1
      const edge = posts[0][last]
      const half = w[Math.min(1, w.length - 1)] * 0.86
      const up = y[last] - drop[last]
      if (e === 'roofLip') add(foil(0.36, 0.05, half * 2, edge - 0.08, up - 0.005, 0.05), 'paint')
      else if (e === 'roofDuck') {
        // Uzunroq soyabon, uchi yuqoriga qayrilgan va ostida qora taxta.
        add(foil(0.5, 0.055, half * 2, edge - 0.13, up + 0.004, 0.02), 'paint')
        add(foil(0.17, 0.034, half * 1.96, edge - 0.33, up + 0.034, -0.3), 'black')
      } else {
        const [rise, out, chord] = e === 'roofWing' ? [0.13, 0.1, 0.34] : [0.27, 0.16, 0.38]
        add(foil(chord, 0.036, half * 2, edge - out, up + rise, -0.1), 'black')
        for (const z of [-1, 1]) {
          add(fin([[edge + 0.16, up - 0.03], [edge + 0.18 - out, up + rise], [edge - 0.02 - out, up + rise], [edge - 0.02, up - 0.03]], z * half * 0.7, 0.02, true), 'black')
          if (e === 'roofSwan') add(fin([[edge - out + 0.2, up + rise - 0.07], [edge - out + 0.2, up + rise + 0.05], [edge - out - 0.21, up + rise + 0.09], [edge - out - 0.21, up + rise - 0.05]], z * half, 0.018, true), 'black')
        }
      }
    } else if (e === 'bridge') {
      // Qanot yelkalardan o'sib chiqadi, ostidan havo o'tadi.
      const x = tail + 0.34
      const y = deck(x) + 0.13
      add(foil(0.4, 0.04, wide * 1.7, x, y, -0.08, -0.08), 'paint')
      for (const z of [-1, 1]) add(foil(0.42, 0.05, 0.05, x + 0.02, y - 0.07, -0.04).translate(0, 0, z * wide * 0.83), 'paint')
      add(block(0.02, 0.018, wide * 1.4, x - 0.23, y + 0.012), 'tailLamp')
    } else if (e === 'fin') {
      const x = tail + 1.02
      const y = deck(x)
      add(fin([[x + 0.6, y + 0.12], [x + 0.2, y + 0.165], [x - 0.3, y + 0.15], [x - 0.6, y + 0.13], [x - 0.62, y - 0.05]], 0, 0.014), 'black')
    } else if (e === 'twinFin') {
      // Uzun dumdagi ikki suzgich, orasida qanot.
      const x = tail + 0.45
      const y = deck(x)
      for (const z of [-1, 1]) add(fin([[x + 0.55, y - 0.02], [x + 0.2, y + 0.09], [x - 0.2, y + 0.19], [x - 0.42, y + 0.21], [x - 0.36, y - 0.04]], z * wide * 0.62, 0.02), 'black')
      add(foil(0.2, 0.024, wide * 1.24, x - 0.27, y + 0.15, -0.08), 'black')
    } else if (e === 'scoop') {
      // Tomdagi havo yo'li.
      const y = roof - 0.02
      add(foil(0.62, 0.09, 0.3, shape.seat[0] - 0.42, y, -0.03), 'black')
      add(block(0.03, 0.055, 0.24, shape.seat[0] - 0.105, y + 0.032), 'matte')
    } else if (e === 'splitter') {
      add(plate(both(outline(axles[0] + arch + 0.05, nose, 0.035)), foot(loft.body.uMax - 1.2) - 0.002, 0.018), 'black')
    } else if (e === 'skirts') {
      const line = outline(axles[1] + arch + 0.03, axles[0] - arch - 0.03, 0.028)
      for (const z of [-1, 1]) add(plate([...line.map(([x, w]): P2 => [x, w * z]), [line[line.length - 1][0], 0.5 * z], [line[0][0], 0.5 * z]], foot(loft.body.uMax / 2) - 0.004, 0.024), 'black')
    } else if (e === 'diffuser') {
      const line = outline(tail, axles[1] - arch - 0.06, 0.012)
      add(plate(both(line), foot(1.2) - 0.004, 0.018), 'black')
      const count = 3
      const end = loft.body.spot(0.02, 1.2).p[0]
      for (let i = -count; i <= count; i++) add(fin([[end - 0.02, under + 0.1], [end - 0.02, under + 0.03], [end + 0.05, under - 0.035], [end + 0.3, under - 0.05], [end + 0.38, under]], (i * wide * 0.62) / count, 0.01, true), 'black')
    } else if (e === 'bar') {
      // Kabina ortidagi quvur va tomdagi projektorlar.
      const x = -1.06
      const bow = new THREE.CatmullRomCurve3([[x - 0.06, 0.66, -0.8], [x, 1.3, -0.76], [x + 0.02, 1.46, -0.6], [x + 0.02, 1.47, 0], [x + 0.02, 1.46, 0.6], [x, 1.3, 0.76], [x - 0.06, 0.66, 0.8]].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2)
      add(new THREE.TubeGeometry(bow, 48, 0.032, 8), 'black')
      add(block(0.07, 0.075, 1.1, 0.42, roof + 0.045), 'black')
      for (let i = 0; i < 4; i++) add(block(0.02, 0.05, 0.2, 0.46, roof + 0.045, -0.39 + i * 0.26), 'headLamp')
    } else if (e === 'bed') {
      // Yukxona: qora qopqoq va ko'ndalang chiziqlar.
      const y = deck(-1.8)
      add(block(1.36, 0.03, 1.56, -1.76, y + 0.012), 'black')
      for (let i = 0; i < 4; i++) add(block(0.03, 0.02, 1.5, -2.3 + i * 0.36, y + 0.034), 'matte')
    } else if (e === 'rails') {
      // Tom bo'ylab ikki naycha, uchlari tomga egilib tushadi.
      const { x, w, y, drop } = shape.cabin
      const last = y.length - 1
      const [back, ahead] = [x[0][last] + 0.16, x[x.length - 1][last] - 0.22]
      const top = (k: number) => y[last] - drop[last] * (1 - k)
      const z = w[4] * 0.79
      const line = [[0, -0.03], [0.05, 0.05], [0.5, 0.062], [0.95, 0.05], [1, -0.03]].map(([k, up]) => [back + (ahead - back) * k, top(k) + up])
      for (const k of [-1, 1]) add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line.map(([a, b]) => new THREE.Vector3(a, b, z * k)), false, 'catmullrom', 0.15), 40, 0.017, 8), 'chrome')
    } else if (e === 'rack') {
      const y = roof + 0.075
      for (const z of [-0.66, 0.66]) {
        add(block(2.05, 0.03, 0.045, -0.82, y, z), 'black')
        for (const x of [-1.75, -0.82, 0.12]) add(block(0.06, 0.09, 0.04, x, y - 0.045, z), 'black')
      }
      for (let i = 0; i < 5; i++) add(block(0.05, 0.02, 1.32, -1.7 + i * 0.44, y), 'black')
    } else {
      // Orqa eshikdagi zaxira g'ildirak: tekis qopqoqli, burchaklari yumaloq g'ilof ichida.
      const s = new THREE.Shape()
      const [w, r] = [0.33, 0.13]
      s.moveTo(-w + r, -w)
      s.lineTo(w - r, -w); s.quadraticCurveTo(w, -w, w, -w + r)
      s.lineTo(w, w - r); s.quadraticCurveTo(w, w, w - r, w)
      s.lineTo(-w + r, w); s.quadraticCurveTo(-w, w, -w, w - r)
      s.lineTo(-w, -w + r); s.quadraticCurveTo(-w, -w, -w + r, -w)
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.13, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 8 })
      add(g.rotateY(-Math.PI / 2).translate(tail - 0.03, 0.62, inner * 0.12), 'black')
    }
  }
}
