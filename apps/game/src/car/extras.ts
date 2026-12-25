import * as THREE from 'three'
import type { Fit } from './fit.ts'
import type { P2 } from './loft.ts'

type Material = 'paint' | 'black' | 'matte' | 'chrome' | 'headLamp' | 'tailLamp'
/** Tuningda tanlanadigan alohida qismlar; roof… — tomi dumigacha cho'zilgan mashinada tom chetiga o'rnatiladi. */
export type Extra = 'wing' | 'swan' | 'lip' | 'duck' | 'splitter' | 'skirts' | 'diffuser' | 'scoop' | 'roofLip' | 'roofDuck' | 'roofWing' | 'roofSwan'
interface Kit {
  fit: Fit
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

/** Tuningda tanlangan spoyler. */
export function spoilerOf(fit: Fit, id: string): Extra[] {
  const chosen = ({ lab: 'lip', dum: 'duck', qanot: 'wing', baland: 'swan' } as Record<string, Extra>)[id]
  if (!chosen) return []
  return [fit.boxy ? ({ lip: 'roofLip', duck: 'roofDuck', wing: 'roofWing', swan: 'roofSwan' } as Record<string, Extra>)[chosen] : chosen]
}

export const both = (line: P2[]): P2[] => [...line, ...[...line].reverse().map(([x, z]): P2 => [x, -z])]

/** Kuzovga qo'shiladigan alohida qismlar. */
export function addExtras(list: Extra[], { fit, top, add }: Kit): void {
  const { tail, nose, axles, arch, roof } = fit
  const wide = fit.width(tail + 0.4)
  const deck = (x: number) => fit.deck(x)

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
      const edge = roof.x[0]
      const half = roof.half * 0.96
      const up = deck(edge + 0.03) - 0.012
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
    } else if (e === 'scoop') {
      // Tomdagi havo yo'li.
      const x = (roof.x[0] + roof.x[1]) / 2
      const y = roof.y - 0.02
      add(foil(0.62, 0.09, 0.3, x, y, -0.03), 'black')
      add(block(0.03, 0.055, 0.24, x + 0.315, y + 0.032), 'matte')
    } else if (e === 'splitter') {
      add(plate(both(fit.outline(axles[0] + arch[0] + 0.05, nose, 0.035)), fit.under(nose - 0.2) - 0.002, 0.018), 'black')
    } else if (e === 'skirts') {
      const line = fit.outline(axles[1] + arch[1] + 0.03, axles[0] - arch[0] - 0.03, 0.028)
      for (const z of [-1, 1]) add(plate([...line.map(([x, w]): P2 => [x, w * z]), [line[line.length - 1][0], 0.5 * z], [line[0][0], 0.5 * z]], fit.under(0) - 0.004, 0.024), 'black')
    } else if (e === 'diffuser') {
      const line = fit.outline(tail, axles[1] - arch[1] - 0.06, 0.012)
      add(plate(both(line), fit.under(axles[1] - arch[1] - 0.1) - 0.004, 0.018), 'black')
      const count = 3
      const under = fit.under(axles[1] - arch[1] - 0.1)
      const end = fit.find('rear', 0, under + 0.12)?.p[0] ?? tail
      for (let i = -count; i <= count; i++) add(fin([[end - 0.02, under + 0.1], [end - 0.02, under + 0.03], [end + 0.05, under - 0.035], [end + 0.3, under - 0.05], [end + 0.38, under]], (i * wide * 0.62) / count, 0.01, true), 'black')
    }
  }
}
