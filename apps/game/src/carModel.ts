import type { CarSpec } from '@sr/content'
import * as THREE from 'three'
import { ARCH_RADIUS, bodyLoft, buildCoupe, FRONT_AXLE, REAR_AXLE, type Opening } from './car/coupe.ts'
import { cross, resample, unit, type Loft, type Patch, type V3 } from './car/loft.ts'
import { applyStrips, type StripLights } from './car/strips.ts'

/** Shu qatlam faqat asosiy kamerada chiziladi. */
export const INSIDE = 1

export interface CarModel {
  root: THREE.Group
  body: THREE.Group
  front: THREE.Group
  rear: THREE.Group
  /** G'ildirak bilan yurib, aylanmaydigan qism (tormoz tutqichi). */
  frontHub: THREE.Group
  rearHub: THREE.Group
  head: THREE.Object3D
  headLamp: THREE.MeshStandardMaterial
  tailLamp: THREE.MeshStandardMaterial
}

/** Yarim yuzani ko'zgu nusxasi bilan bitta geometriyaga birlashtiradi. */
function toGeometry(patches: Patch[], offset = 0): THREE.BufferGeometry {
  const pos: number[] = []
  const nor: number[] = []
  const index: number[] = []
  for (const m of patches)
    for (const side of [1, -1]) {
      const base = pos.length / 3
      m.p.forEach((p, i) => {
        const n = m.n[i]
        pos.push(p[0] + n[0] * offset, p[1] + n[1] * offset, (p[2] + n[2] * offset) * side)
        nor.push(n[0], n[1], n[2] * side)
      })
      for (let i = 0; i < m.tri.length; i += 3) {
        const [a, b, c] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]
        index.push(base + a, base + (side > 0 ? b : c), base + (side > 0 ? c : b))
      }
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setIndex(index)
  return g
}

/** Uchburchaklarni normal tomonga qaratadi. */
function orient(m: Patch): Patch {
  for (let i = 0; i < m.tri.length; i += 3) {
    const [a, b, c] = [m.tri[i], m.tri[i + 1], m.tri[i + 2]]
    const sub = (p: V3, q: V3): V3 => [p[0] - q[0], p[1] - q[1], p[2] - q[2]]
    const g = cross(sub(m.p[b], m.p[a]), sub(m.p[c], m.p[a]))
    if (g[0] * m.n[a][0] + g[1] * m.n[a][1] + g[2] * m.n[a][2] < 0) { m.tri[i + 1] = c; m.tri[i + 2] = b }
  }
  return m
}

/** Teshik chetidagi yumaloq lab (rolled lip) va ichkariga qaytgan qirra. */
function lips(openings: Opening[], radius: number, depth: number): THREE.BufferGeometry[] {
  const RING = 7
  const out: THREE.BufferGeometry[] = []
  for (const o of openings)
    o.loops.forEach((raw, k) => {
      const { p, n, closed } = resample(raw, o.normals[k], 0.022)
      const count = p.length
      const tube: Patch = { p: [], n: [], tri: [] }
      const wall: Patch = { p: [], n: [], tri: [] }
      const steps = closed ? count + 1 : count
      const mid = [0, 1, 2].map((c) => p.reduce((sum, q) => sum + q[c], 0) / count)
      for (let s = 0; s < steps; s++) {
        const i = s % count
        const q = closed ? p[(i + 1) % count] : p[Math.min(i + 1, count - 1)]
        const r = closed ? p[(i + count - 1) % count] : p[Math.max(i - 1, 0)]
        // Halqa yuza normali bo'ylab yo'naltiriladi, shuning uchun buralib ketmaydi.
        const side = unit(cross([q[0] - r[0], q[1] - r[1], q[2] - r[2]], n[i]))
        for (let j = 0; j <= RING; j++) {
          const a = (j / RING) * Math.PI * 2
          const d = [0, 1, 2].map((c) => side[c] * Math.cos(a) + n[i][c] * Math.sin(a)) as V3
          tube.p.push([0, 1, 2].map((c) => p[i][c] + d[c] * radius) as V3)
          tube.n.push(d)
        }
        wall.p.push(p[i], [0, 1, 2].map((c) => p[i][c] - n[i][c] * depth) as V3)
        const inward = side[0] * (mid[0] - p[i][0]) + side[1] * (mid[1] - p[i][1]) + side[2] * (mid[2] - p[i][2]) < 0 ? (side.map((v) => -v) as V3) : side
        wall.n.push(inward, inward)
        if (!s) continue
        for (let j = 0; j < RING; j++) {
          const a = (s - 1) * (RING + 1) + j
          tube.tri.push(a, a + 1, a + RING + 1, a + 1, a + RING + 2, a + RING + 1)
        }
        const a = (s - 1) * 2
        wall.tri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2)
      }
      if (radius > 0) out.push(toGeometry([orient(tube)]))
      if (depth > 0) out.push(toGeometry([orient(wall)]))
    })
  return out
}

function merge(list: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const sum = (f: (g: THREE.BufferGeometry) => number) => list.reduce((n, g) => n + f(g), 0)
  const count = sum((g) => g.attributes.position.count)
  const pos = new Float32Array(count * 3)
  const nor = new Float32Array(count * 3)
  const uv = list.every((g) => g.attributes.uv) ? new Float32Array(count * 2) : null
  const index = new Uint32Array(sum((g) => g.index?.count ?? g.attributes.position.count))
  let base = 0
  let at = 0
  for (const g of list) {
    pos.set(g.attributes.position.array, base * 3)
    nor.set(g.attributes.normal.array, base * 3)
    uv?.set(g.attributes.uv.array, base * 2)
    const n = g.index?.count ?? g.attributes.position.count
    for (let i = 0; i < n; i++) index[at++] = base + (g.index ? g.index.array[i] : i)
    base += g.attributes.position.count
    g.dispose()
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3))
  if (uv) g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Bir materialdagi qo'zg'almas bo'laklarni bitta chizishga birlashtiradi (telefon uchun muhim). */
function bake(group: THREE.Group, material: { hidden: Set<THREE.Material> }): void {
  group.updateMatrixWorld(true)
  const sets = new Map<THREE.Material, THREE.Mesh[]>()
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) sets.set(o.material, [...(sets.get(o.material) ?? []), o])
  })
  const toGroup = group.matrixWorld.clone().invert()
  group.clear()
  for (const [m, parts] of sets) {
    const one = new THREE.Mesh(merge(parts.map((o) => o.geometry.clone().applyMatrix4(toGroup.clone().multiply(o.matrixWorld)))), m)
    one.castShadow = parts.some((o) => o.castShadow)
    one.renderOrder = parts[0].renderOrder
    // Pol aksida ko'rinmaydigan ichki qismlar ikkinchi kameraga chizilmaydi.
    if (material.hidden.has(m)) one.layers.set(INSIDE)
    group.add(one)
  }
}

/** Yuzaga yopishgan ingichka chiroq: uchlari ingichkalashadi. */
function blade(loft: Loft, v: number, from: number, to: number, half: number, roundFrom = true): THREE.BufferGeometry {
  const n = 40
  const m: Patch = { p: [], n: [], tri: [] }
  for (let i = 0; i <= n; i++) {
    const t = i / n
    const u = from + (to - from) * t
    const end = Math.min(1, Math.sqrt(Math.min(roundFrom ? t : 1, 1 - t) * 9))
    for (const s of [-1, 1]) {
      const vv = v + s * half * Math.max(0.02, end)
      m.p.push(loft.point(u, vv))
      m.n.push(loft.normal(u, vv))
    }
    if (i) { const a = (i - 1) * 2; from < to ? m.tri.push(a, a + 2, a + 1, a + 2, a + 3, a + 1) : m.tri.push(a, a + 1, a + 2, a + 2, a + 1, a + 3) }
  }
  return toGeometry([m], 0.004)
}

function rotorTexture(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#8b9095'
  ctx.fillRect(0, 0, 256, 256)
  ctx.translate(128, 128)
  // Charxlangan yuza: konsentrik chiziqlar.
  for (let r = 40; r < 128; r += 1) {
    const v = 120 + Math.round((Math.sin(r * 12.9898) * 43758.5453 % 1) * 46)
    ctx.strokeStyle = `rgb(${v},${v + 3},${v + 6})`
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.stroke()
  }
  ctx.fillStyle = '#17191b'
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2
    const r = [70, 88, 106][i % 3]
    ctx.beginPath()
    ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 3.4, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(0, 0, 50, 0, Math.PI * 2)
  ctx.fillStyle = '#2a2d30'
  ctx.fill()
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** Velkor City Coupe: past tumshuq, ikki ko'tarilgan qanot, torayuvchi dum. To'liq kodda qurilgan. */
export function createCoupe(car: CarSpec, lights: StripLights, detail: number): CarModel {
  if (Math.abs(car.axle.front - FRONT_AXLE) + Math.abs(car.axle.rear - REAR_AXLE) > 1e-6) throw new Error('Kuzov va fizika oʻqlari mos emas')
  const paint = applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x8c0610, metalness: 0.45, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.8,
  }), lights, { coat: 2.3, base: 0.75, sharp: 0.012, broad: 0.5, flake: 0.55, gaps: true })
  // Kamar labi ingichka: donador bo'yoq unda miltillaydi, shuning uchun sokinroq pardoz.
  const trim = applyStrips(new THREE.MeshStandardMaterial({ color: 0x5c040a, roughness: 0.5, metalness: 0.3 }), lights, { coat: 0.5, base: 0.8, sharp: 0.15, broad: 0.6 })
  const black = applyStrips(new THREE.MeshStandardMaterial({ color: 0x08090a, roughness: 0.4, metalness: 0.1 }), lights, { coat: 0.5, base: 0.4, sharp: 0.05, broad: 0.4 })
  const matte = new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.95, side: THREE.DoubleSide })
  const glass = applyStrips(new THREE.MeshPhysicalMaterial({
    color: 0x07090b, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.42, envMapIntensity: 0.7, depthWrite: false,
  }), lights, { coat: 1.9, base: 0, sharp: 0.006, broad: 0.1, glass: true })
  const headLamp = new THREE.MeshStandardMaterial({ color: 0x3a3d40, emissive: 0xfff6e6, emissiveIntensity: 0, roughness: 0.2 })
  const tailLamp = new THREE.MeshStandardMaterial({ color: 0x3a0204, emissive: 0xff1410, emissiveIntensity: 0, roughness: 0.3 })

  const root = new THREE.Group()
  const body = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = body, shadow = false) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = shadow
    parent.add(o)
    return o
  }

  const s = buildCoupe(detail)
  mesh(toGeometry([s.body, s.cabin]), paint, body, true)
  mesh(merge(lips(s.arches, 0.011, 0)), trim)
  mesh(merge(lips(s.arches, 0, 0.05)), matte)
  mesh(merge(lips(s.windows, 0.0075, 0.02)), black)
  mesh(merge(lips(s.intakes, 0.012, 0.09)), black)
  mesh(toGeometry(s.intakes.map((o) => o.patch), -0.085), matte)
  const panes = mesh(toGeometry(s.windows.map((o) => o.patch), -0.008), glass)
  panes.renderOrder = 2

  // Chiroqlar: old tig'lar va butun kenglikdagi orqa chiziq.
  const u = bodyLoft.uMax
  mesh(merge([blade(bodyLoft, 4.05, u - 1.35, u - 2.75, 0.1), blade(bodyLoft, 3.35, u - 1.5, u - 2.05, 0.07)]), headLamp)
  mesh(merge([blade(bodyLoft, 3.45, 0, 2.1, 0.085, false)]), tailLamp)

  // Ichki qism: pol, g'ildirak uyalari.
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m)
    o.position.set(x, y, z)
    o.rotation.z = rot
    return o
  }
  box(1.62, 0.4, 1.5, 0.01, 0.07, 0, matte)
  box(3.5, 0.3, 0.72, 0.02, 0.06, 0, matte)
  for (const x of [FRONT_AXLE, REAR_AXLE])
    for (const z of [-1, 1]) {
      // Yuqori yarim silindr: pastki qismi yo'q, aks holda polga tegib turadi.
      const liner = mesh(new THREE.CylinderGeometry(ARCH_RADIUS + 0.008, ARCH_RADIUS + 0.008, 0.46, 28, 1, true, -0.2 - Math.PI / 2, Math.PI + 0.4).rotateX(-Math.PI / 2), matte)
      liner.position.set(x, 0, z * 0.6)
      const cap = mesh(new THREE.CircleGeometry(ARCH_RADIUS + 0.006, 28, -0.2, Math.PI + 0.4), matte)
      cap.position.set(x, 0, z * 0.38)
    }
  // Yon oynachalar.
  for (const z of [-1, 1]) {
    const pod = mesh(new THREE.SphereGeometry(1, 20, 14).scale(0.085, 0.045, 0.075), paint)
    pod.position.set(0.52, 0.53, z * 0.9)
    const stalk = mesh(new THREE.CylinderGeometry(0.011, 0.014, 0.17, 8).rotateX(Math.PI / 2 - z * 0.35), black)
    stalk.position.set(0.53, 0.5, z * 0.81)
  }

  // Sayra: to'q sariq dubulg'a, ko'k sharf.
  const seat = new THREE.MeshStandardMaterial({ color: 0x1a1c1f, roughness: 0.8 })
  const helmet = new THREE.MeshStandardMaterial({ color: 0xff8a14, roughness: 0.35, emissive: 0xff7a08, emissiveIntensity: 0.1 })
  const scarf = new THREE.MeshStandardMaterial({ color: 0x2c6fb0, roughness: 0.9, emissive: 0x1d5a99, emissiveIntensity: 0.12 })
  const visor = new THREE.MeshStandardMaterial({ color: 0x0a0d10, roughness: 0.15, metalness: 0.5 })
  for (const z of [-0.33, 0.33]) box(0.12, 0.46, 0.4, -0.44, 0.48, z, seat, 0.32)
  const torso = mesh(new THREE.CapsuleGeometry(0.13, 0.14, 4, 10), seat)
  torso.position.set(-0.24, 0.4, 0.33)
  const head = new THREE.Group()
  head.position.set(-0.2, 0.52, 0.33)
  mesh(new THREE.TorusGeometry(0.07, 0.035, 8, 14), scarf, head).rotation.x = Math.PI / 2
  mesh(new THREE.SphereGeometry(0.115, 18, 14), helmet, head).position.y = 0.105
  const v = mesh(new THREE.SphereGeometry(0.1175, 18, 10, -0.75, 1.5, 1.15, 0.62), visor, head)
  v.position.y = 0.105
  v.rotation.y = Math.PI
  body.add(head)
  const wheelRing = mesh(new THREE.TorusGeometry(0.11, 0.012, 8, 24), seat)
  wheelRing.position.set(0.12, 0.5, 0.33)
  wheelRing.rotation.set(0, Math.PI / 2 - 0.35, 0)

  // G'ildirak: rezina, yaltiroq gardish, vilkasimon kegaylar, charxlangan disk — alohida materiallar.
  const r = car.wheel.radius
  const lathe = (pts: number[][], seg: number) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateX(Math.PI / 2)
  const seg = detail < 1 ? 36 : 56
  const rubber = applyStrips(new THREE.MeshStandardMaterial({ color: 0x0c0d0e, roughness: 0.88 }), lights, { coat: 0.04, base: 0.9, sharp: 0.3, broad: 0.7 })
  const bright = applyStrips(new THREE.MeshStandardMaterial({ color: 0xc9ced2, metalness: 1, roughness: 0.16 }), lights, { coat: 2.6, base: 0.5, sharp: 0.02, broad: 0.3 })
  const satin = applyStrips(new THREE.MeshStandardMaterial({ color: 0x4a4e53, metalness: 0.9, roughness: 0.36 }), lights, { coat: 1.1, base: 0.8, sharp: 0.06, broad: 0.4 })
  const rotorFace = applyStrips(new THREE.MeshStandardMaterial({ map: rotorTexture(), metalness: 0.85, roughness: 0.34 }), lights, { coat: 0.7, base: 0.5, sharp: 0.12, broad: 0.6 })
  const tyre = lathe([[0.236, -0.105], [0.262, -0.118], [0.3, -0.119], [r - 0.012, -0.106], [r - 0.002, -0.088], [r, -0.05], [r, 0.05], [r - 0.002, 0.088], [r - 0.012, 0.106], [0.3, 0.119], [0.262, 0.118], [0.236, 0.105]], seg)
  const barrel = lathe([[0.232, -0.1], [0.215, -0.08], [0.205, 0], [0.215, 0.08], [0.232, 0.1]], seg)
  const lip = new THREE.TorusGeometry(0.238, 0.0075, 8, seg)
  // Kegay: poyasi bitta, uchi ikkiga ajraladi.
  const fork = new THREE.Shape()
  fork.moveTo(0.03, -0.022)
  fork.lineTo(0.105, -0.017)
  fork.quadraticCurveTo(0.15, -0.024, 0.234, -0.066)
  fork.lineTo(0.236, -0.044)
  fork.quadraticCurveTo(0.17, -0.01, 0.142, 0)
  fork.quadraticCurveTo(0.17, 0.01, 0.236, 0.044)
  fork.lineTo(0.234, 0.066)
  fork.quadraticCurveTo(0.15, 0.024, 0.105, 0.017)
  fork.lineTo(0.03, 0.022)
  fork.closePath()
  const spokes = (side: number) => {
    const list: THREE.BufferGeometry[] = []
    for (let i = 0; i < 5; i++) {
      const g = new THREE.ExtrudeGeometry(fork, { depth: 0.016, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 6 })
      list.push(g.rotateZ((i * Math.PI * 2) / 5).translate(0, 0, side > 0 ? 0.072 : -0.088))
    }
    list.push(new THREE.CylinderGeometry(0.034, 0.042, 0.03, 20).rotateX(side * Math.PI / 2).translate(0, 0, side * 0.09))
    return merge(list)
  }
  const spokeSet = { 1: spokes(1), [-1]: spokes(-1) } as Record<number, THREE.BufferGeometry>
  const rotor = new THREE.CylinderGeometry(0.165, 0.165, 0.022, 40).rotateX(Math.PI / 2)
  const TRACK_Z = 0.725
  const wheel = () => {
    const g = new THREE.Group()
    for (const side of [-1, 1]) {
      const w = new THREE.Group()
      w.position.z = side * TRACK_Z
      mesh(tyre, rubber, w, true)
      mesh(barrel, satin, w)
      mesh(lip, bright, w).position.z = side * 0.103
      mesh(spokeSet[side], bright, w)
      mesh(rotor, rotorFace, w).position.z = side * 0.02
      g.add(w)
    }
    return g
  }
  const caliper = applyStrips(new THREE.MeshStandardMaterial({ color: 0xd8a514, roughness: 0.4 }), lights, { coat: 0.6, base: 0.3, sharp: 0.05, broad: 0.4 })
  const hub = () => {
    const g = new THREE.Group()
    for (const side of [-1, 1]) {
      const shape = new THREE.TorusGeometry(0.14, 0.03, 8, 12, 1.1).scale(1, 1, 1.1)
      const c = mesh(shape, caliper, g)
      c.position.z = side * (TRACK_Z + 0.025)
      c.rotation.z = Math.PI - 0.55
    }
    return g
  }
  const hidden = { hidden: new Set<THREE.Material>([matte, seat, glass, satin]) }
  const [front, rear, frontHub, rearHub] = [wheel(), wheel(), hub(), hub()]
  body.remove(head)
  for (const g of [body, head, front, rear, frontHub, rearHub]) bake(g, hidden)
  body.add(head)
  const model: CarModel = { root, body, front, rear, frontHub, rearHub, head, headLamp, tailLamp }
  root.add(model.body, model.front, model.rear, model.frontHub, model.rearHub)
  return model
}
