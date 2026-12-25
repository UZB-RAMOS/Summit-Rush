import * as THREE from 'three'
import type { Part } from './decode.ts'

export interface Spokes { style: 'fork' | 'blade' | 'twin' | 'disc' | 'star' | 'mesh' | 'turbine' | 'facet'; count: number }

const TAU = Math.PI * 2

let rotorMap: THREE.Texture | null = null
/** Tormoz diski: charxlangan yuza, teshiklar va markazdagi qalpoq. */
export function rotorTexture(): THREE.Texture {
  return (rotorMap ??= paintRotor())
}

function paintRotor(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.translate(256, 256)
  // Kolodka tegib turadigan halqa: aylana bo'ylab yumshoq jilo, mayda charx izlari.
  const shine = g.createConicGradient(0.4, 0, 0)
  for (let i = 0; i <= 12; i++) shine.addColorStop(i / 12, i % 2 ? '#8d9196' : '#b9bdc1')
  g.fillStyle = shine
  g.beginPath(); g.arc(0, 0, 256, 0, TAU); g.fill()
  for (let r = 118; r < 256; r += 1.5) {
    g.strokeStyle = `rgb(20 22 25 / ${0.05 + 0.07 * Math.abs(Math.sin(r * 12.9898))})`
    g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke()
  }
  g.fillStyle = '#0d0f11'
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU
    const r = [142, 178, 214, 232][i % 4]
    g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 5, 0, TAU); g.fill()
  }
  g.beginPath(); g.arc(0, 0, 116, 0, TAU); g.fillStyle = '#191b1e'; g.fill()
  g.beginPath(); g.arc(0, 0, 92, 0, TAU); g.fillStyle = '#33373b'; g.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Gardish kegaylari: har mashinada o'z uslubi. O'lchamlar gardish radiusiga nisbatan. */
function spokeShapes(style: Spokes['style'], R: number): THREE.Shape[] {
  const s = new THREE.Shape()
  const p = (x: number, y: number): [number, number] => [x * R, y * R]
  if (style === 'fork') {
    // Poyasi bitta, uchi ikkiga ajraladi.
    s.moveTo(...p(0.127, -0.093))
    s.lineTo(...p(0.445, -0.072))
    s.quadraticCurveTo(...p(0.635, -0.102), ...p(0.99, -0.28))
    s.lineTo(...p(1, -0.186))
    s.quadraticCurveTo(...p(0.72, -0.042), ...p(0.6, 0))
    s.quadraticCurveTo(...p(0.72, 0.042), ...p(1, 0.186))
    s.lineTo(...p(0.99, 0.28))
    s.quadraticCurveTo(...p(0.635, 0.102), ...p(0.445, 0.072))
    s.lineTo(...p(0.127, 0.093))
    s.closePath()
    return [s]
  }
  if (style === 'blade') {
    // Bir tomonga egilgan ingichka tig'.
    s.moveTo(...p(0.12, -0.05))
    s.quadraticCurveTo(...p(0.55, -0.075), ...p(1, 0.05))
    s.lineTo(...p(0.985, 0.13))
    s.quadraticCurveTo(...p(0.55, 0.03), ...p(0.12, 0.06))
    s.closePath()
    return [s]
  }
  if (style === 'twin') {
    return [-1, 1].map((k) => {
      const t = new THREE.Shape()
      t.moveTo(...p(0.12, k * 0.02))
      t.lineTo(...p(1, k * 0.085))
      t.lineTo(...p(1, k * 0.2))
      t.lineTo(...p(0.12, k * 0.125))
      t.closePath()
      return t
    })
  }
  if (style === 'star') {
    // Yo'g'on, uchi keng kegay, o'rtasi o'yilgan.
    s.moveTo(...p(0.13, -0.12))
    s.quadraticCurveTo(...p(0.5, -0.1), ...p(1, -0.235))
    s.lineTo(...p(1, 0.235))
    s.quadraticCurveTo(...p(0.5, 0.1), ...p(0.13, 0.12))
    s.closePath()
    const slot = new THREE.Path()
    slot.moveTo(...p(0.42, 0))
    slot.lineTo(...p(0.93, 0.13))
    slot.lineTo(...p(0.93, -0.13))
    slot.closePath()
    s.holes.push(slot)
    return [s]
  }
  if (style === 'mesh') {
    // Kesishgan ingichka novdalar.
    return [-1, 1].map((k) => {
      const t = new THREE.Shape()
      t.moveTo(...p(0.12, -k * 0.07))
      t.quadraticCurveTo(...p(0.55, -k * 0.06), ...p(1, k * 0.2))
      t.lineTo(...p(0.985, k * 0.265))
      t.quadraticCurveTo(...p(0.52, k * 0.01), ...p(0.12, -k * 0.005))
      t.closePath()
      return t
    })
  }
  if (style === 'turbine') {
    // Keng egik parrak: orasidan ozgina tirqish qoladi.
    s.moveTo(...p(0.11, -0.05))
    s.quadraticCurveTo(...p(0.5, -0.2), ...p(0.985, -0.15))
    s.lineTo(...p(0.97, 0.22))
    s.quadraticCurveTo(...p(0.5, 0.06), ...p(0.11, 0.06))
    s.closePath()
    return [s]
  }
  if (style === 'facet') {
    // Olmos kesimi: rombsimon kegay, ichi ham romb bo'lib o'yilgan.
    s.moveTo(...p(0.12, -0.05))
    s.lineTo(...p(0.56, -0.225))
    s.lineTo(...p(1, -0.075))
    s.lineTo(...p(1, 0.075))
    s.lineTo(...p(0.56, 0.225))
    s.lineTo(...p(0.12, 0.05))
    s.closePath()
    const cut = new THREE.Path()
    cut.moveTo(...p(0.34, 0))
    cut.lineTo(...p(0.57, 0.12))
    cut.lineTo(...p(0.86, 0))
    cut.lineTo(...p(0.57, -0.12))
    cut.closePath()
    s.holes.push(cut)
    return [s]
  }
  // Po'lat disk: bitta bo'lak va yumaloq teshik.
  s.moveTo(...p(0.1, -0.045))
  s.lineTo(...p(1, -0.4))
  s.lineTo(...p(1, 0.4))
  s.lineTo(...p(0.1, 0.045))
  s.closePath()
  const hole = new THREE.Path()
  hole.absarc(0.74 * R, 0, 0.125 * R, 0, Math.PI * 2, true)
  s.holes.push(hole)
  return [s]
}


export interface WheelParts {
  tyre: THREE.BufferGeometry
  barrel: THREE.BufferGeometry
  lip: THREE.BufferGeometry
  /** Kegayning old yuzasi va yonlari alohida: haqiqiy quyma diskda old yuza charxlangan, yoni bo'yalgan bo'ladi. */
  face: Record<1 | -1, THREE.BufferGeometry>
  flank: Record<1 | -1, THREE.BufferGeometry>
  rotor: THREE.BufferGeometry
  caliper: THREE.BufferGeometry
}

/** Uchburchaklari indekssiz geometriyadan bir qismini ajratadi. */
function pickFaces(g: THREE.BufferGeometry, keep: (nz: number) => boolean): THREE.BufferGeometry {
  const [p, n] = [g.attributes.position, g.attributes.normal]
  const pos: number[] = []
  const nor: number[] = []
  for (let i = 0; i < p.count; i += 3) {
    if (!keep((n.getZ(i) + n.getZ(i + 1) + n.getZ(i + 2)) / 3)) continue
    for (let k = i; k < i + 3; k++) { pos.push(p.getX(k), p.getY(k), p.getZ(k)); nor.push(n.getX(k), n.getY(k), n.getZ(k)) }
  }
  const out = new THREE.BufferGeometry()
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  return out
}

/** Blender'da yasalgan gardish: radiusi 1 ga teng, z — tashqi yuzadan ichkariga, metrda. */
function modelled(parts: Part[], R: number, hw: number, at: 1 | -1): THREE.BufferGeometry[] {
  return ['rim', 'rimback'].map((name) => {
    const list = parts.filter((p) => p.material === name)
    const pos: number[] = []
    const nor: number[] = []
    const index: number[] = []
    for (const p of list) {
      const base = pos.length / 3
      for (let i = 0; i < p.pos.length; i += 3) {
        pos.push(p.pos[i] * R, p.pos[i + 1] * R, (p.pos[i + 2] + hw - 0.012) * at)
        nor.push(p.nor[i], p.nor[i + 1], p.nor[i + 2] * at)
      }
      for (let i = 0; i < p.index.length; i += 3) index.push(base + p.index[i], base + p.index[i + (at > 0 ? 1 : 2)], base + p.index[i + (at > 0 ? 2 : 1)])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
    g.setIndex(index)
    return g
  })
}

/** r — shina radiusi, R — gardish radiusi, hw — yarim kenglik. wheels — tuningdagi kegay yoki modelning o'z gardishi. */
export function wheelParts(wheels: Spokes | Part[], r: number, R: number, hw: number, seg: number, merge: (list: THREE.BufferGeometry[]) => THREE.BufferGeometry): WheelParts {
  const lathe = (pts: number[][]) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateX(Math.PI / 2)
  const wall = r - R
  // Yon devor biroz bo'rtgan, yelkasi yumaloq, yurish yuzasida to'rtta ariqcha.
  const half: number[][] = [[R - 0.002, hw - 0.016], [R + wall * 0.1, hw - 0.004], [R + wall * 0.38, hw + 0.004], [R + wall * 0.62, hw + 0.002], [R + wall * 0.82, hw - 0.007], [r - 0.006, hw - 0.022], [r - 0.001, hw - 0.036]]
  const grooves: number[][] = []
  for (const at of [0.52, 0.17]) {
    const z = (hw - 0.03) * at
    grooves.push([r, z + 0.009], [r - 0.007, z + 0.006], [r - 0.007, z - 0.006], [r, z - 0.009])
  }
  const up = [...half, ...grooves]
  const tyre = lathe([...up.map(([x, z]) => [x, -z]), ...[...up].reverse()])
  const barrel = lathe([[R - 0.003, -hw + 0.017], [R - 0.012, -hw + 0.03], [R - 0.03, -hw + 0.06], [R - 0.034, 0], [R - 0.03, hw - 0.06], [R - 0.012, hw - 0.03], [R - 0.003, hw - 0.017]])
  const lip = new THREE.TorusGeometry(R - 0.001, 0.0062, 8, seg)
  const blades = Array.isArray(wheels) ? [] : spokeShapes(wheels.style, R)
  const build = (at: 1 | -1) => {
    if (Array.isArray(wheels)) return modelled(wheels, R, hw, at)
    const list: THREE.BufferGeometry[] = []
    for (let i = 0; i < wheels.count; i++)
      for (const b of blades) {
        const g = new THREE.ExtrudeGeometry(b, { depth: 0.02, bevelEnabled: true, bevelSize: 0.0035, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 6 })
        // Botiq gardish: kegay markazga qarab ichkariga ketadi, gupchakda yana sal ko'tariladi.
        const q = g.attributes.position
        for (let k = 0; k < q.count; k++) {
          const t = Math.max(0, 1 - q.getX(k) / R)
          q.setZ(k, q.getZ(k) - 0.05 * t ** 1.2 + 0.012 * Math.max(0, t - 0.7))
        }
        g.computeVertexNormals()
        // Egilgan kegaylar ikki tomonda ham oldinga qaraydi.
        if (at < 0 && wheels.style !== 'blade' && wheels.style !== 'turbine') g.scale(1, 1, -1)
        else if (at < 0) g.rotateX(Math.PI)
        list.push(g.rotateZ((i * TAU) / wheels.count).translate(0, 0, at > 0 ? hw - 0.036 : -hw + 0.036))
      }
    const flat = (nz: number) => nz * at > 0.86
    const [face, flank] = [list.map((g) => pickFaces(g, flat)), list.map((g) => pickFaces(g, (nz) => !flat(nz)))]
    for (const g of list) g.dispose()
    // Gupchak: qalpoq, atrofida beshta bolt.
    const z = at * (hw - 0.072)
    face.push(new THREE.CylinderGeometry(0.027, 0.032, 0.016, 24).rotateX((at * Math.PI) / 2).translate(0, 0, z + at * 0.014))
    flank.push(new THREE.CylinderGeometry(0.068, 0.074, 0.02, 28).rotateX((at * Math.PI) / 2).translate(0, 0, z))
    for (let i = 0; i < 5; i++) {
      const a = ((i + 0.5) / 5) * TAU
      face.push(new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 6).rotateX((at * Math.PI) / 2).translate(Math.cos(a) * 0.05, Math.sin(a) * 0.05, z + at * 0.014))
    }
    return [merge(face), merge(flank)]
  }
  const [a, b] = [build(1), build(-1)]
  const rotor = new THREE.CylinderGeometry(R * 0.78, R * 0.78, 0.026, 44).rotateX(Math.PI / 2)
  // Tormoz qisqichi: diskni quchib turgan yoy, chetlari yumaloq.
  const arc = new THREE.Shape()
  const [near, wide, from, to] = [R * 0.6, R * 0.84, -0.4, 0.4]
  arc.absarc(0, 0, wide, from, to, false)
  arc.lineTo(Math.cos(to) * near, Math.sin(to) * near)
  arc.absarc(0, 0, near, to * 0.96, from * 0.96, true)
  arc.closePath()
  const caliper = new THREE.ExtrudeGeometry(arc, { depth: 0.05, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.01, bevelSegments: 3, curveSegments: 14 }).translate(0, 0, -0.025)
  return { tyre, barrel, lip, face: { 1: a[0], [-1]: b[0] } as WheelParts['face'], flank: { 1: a[1], [-1]: b[1] } as WheelParts['flank'], rotor, caliper }
}
