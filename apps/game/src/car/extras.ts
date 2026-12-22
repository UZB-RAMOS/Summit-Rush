import * as THREE from 'three'
import type { Lofts } from './body.ts'
import type { Extra, Shape } from './shapes.ts'

type Material = 'paint' | 'black' | 'matte' | 'headLamp' | 'tailLamp'
interface Kit {
  shape: Shape
  belt: number
  half: number
  inner: number
  loft: Lofts
  add(g: THREE.BufferGeometry, m: Material): void
}

const block = (w: number, h: number, d: number, x: number, y: number, z = 0, tilt = 0) => new THREE.BoxGeometry(w, h, d).rotateZ(tilt).translate(x, y, z)

/** Qanot kesimi: old qirrasi yumaloq, orqasi ingichka. */
function foil(chord: number, thick: number, span: number, x: number, y: number, tilt: number): THREE.BufferGeometry {
  const s = new THREE.Shape()
  s.moveTo(chord / 2, 0)
  s.bezierCurveTo(chord / 2, thick, 0, thick, -chord / 2, 0.004)
  s.lineTo(-chord / 2, -0.004)
  s.bezierCurveTo(0, -thick * 0.2, chord / 2, -thick * 0.5, chord / 2, 0)
  return new THREE.ExtrudeGeometry(s, { depth: span, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 1, curveSegments: 10 }).translate(0, 0, -span / 2).rotateZ(tilt).translate(x, y, 0)
}

/** Kuzovga qo'shiladigan alohida qismlar. */
export function addExtras(list: Extra[], kit: Kit): void {
  const { shape, half, inner, loft, add } = kit
  const tail = Math.min(...shape.body.map((b) => b[0]))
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
  const roof = Math.max(...shape.cabin.y)
  for (const e of list) {
    if (e === 'lip') {
      const x = tail + 0.2
      add(foil(0.3, 0.035, inner * 1.62, x, deck(x) + 0.045, -0.16), 'paint')
    } else if (e === 'wing') {
      const x = tail + 0.26
      const y = deck(x) + 0.17
      add(foil(0.3, 0.032, inner * 1.6, x, y, -0.1), 'black')
      for (const z of [-0.42, 0.42]) add(block(0.13, 0.2, 0.018, x + 0.04, y - 0.09, z, -0.25), 'black')
    } else if (e === 'bridge') {
      // Qanot yelkalardan o'sib chiqadi, ostidan havo o'tadi.
      const x = tail + 0.4
      const y = deck(x) + 0.12
      add(foil(0.4, 0.04, inner * 1.7, x, y, -0.08), 'paint')
      for (const z of [-1, 1]) add(foil(0.42, 0.05, 0.05, x + 0.02, y - 0.07, -0.04).translate(0, 0, z * inner * 0.83), 'paint')
      add(block(0.02, 0.018, inner * 1.5, x - 0.2, y + 0.004), 'tailLamp')
    } else if (e === 'fin') {
      const s = new THREE.Shape()
      s.moveTo(-0.55, 0)
      s.quadraticCurveTo(0.2, 0.05, 0.62, 0)
      s.lineTo(-0.55, -0.14)
      s.closePath()
      const x = tail + 1.02
      add(new THREE.ExtrudeGeometry(s, { depth: 0.014, bevelEnabled: false, curveSegments: 12 }).rotateZ(0.13).translate(x, deck(x) + 0.13, -0.007), 'black')
    } else if (e === 'splitter') {
      const low = shape.body[11][2]
      add(block(0.34, 0.022, inner * 1.62, half - 0.26, low - 0.005), 'black')
      add(block(0.36, 0.03, inner * 1.4, tail + 0.24, shape.body[3][2] - 0.02, 0, -0.16), 'black')
      for (const z of [-0.45, -0.15, 0.15, 0.45]) add(block(0.3, 0.09, 0.012, tail + 0.22, shape.body[3][2] - 0.02, z, -0.16), 'black')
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
      add(g.rotateY(-Math.PI / 2).translate(tail - 0.03, 0.62, 0.12), 'black')
    }
  }
}
