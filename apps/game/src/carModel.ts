import type { CarSpec } from '@sr/content'
import * as THREE from 'three'

const HALF = 0.75

function extrude(shape: THREE.Shape, depth: number, bevel: number): THREE.BufferGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 14,
  })
  g.translate(0, 0, -depth / 2)
  return g
}

const poly = (points: [number, number][]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))

export interface CarModel {
  body: THREE.Group
  front: THREE.Group
  rear: THREE.Group
  /** G'ildirak bilan yurib, aylanmaydigan qism (tormoz tutqichi). */
  frontHub: THREE.Group
  rearHub: THREE.Group
  head: THREE.Object3D
  brakeLight: THREE.MeshStandardMaterial
}

/** Velkor City Coupe: burchakli shakl tili, pog'onali chiroq chizig'i. To'liq kodda chizilgan. */
export function createCoupe(car: CarSpec): CarModel {
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xe8430f, metalness: 0.1, roughness: 0.45, clearcoat: 0.45, clearcoatRoughness: 0.2, specularIntensity: 0.5, envMapIntensity: 0.6 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x14171a, roughness: 0.75 })
  const trim = new THREE.MeshStandardMaterial({ color: 0x24292d, roughness: 0.45, metalness: 0.4 })
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9fc4cc, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.26, envMapIntensity: 0.5, depthWrite: false })
  const lamp = new THREE.MeshStandardMaterial({ color: 0xfff4d8, emissive: 0xffe7b0, emissiveIntensity: 1.1, roughness: 0.2 })
  const brakeLight = new THREE.MeshStandardMaterial({ color: 0xa3120c, emissive: 0xff2015, emissiveIntensity: 0.35, roughness: 0.3 })

  const body = new THREE.Group()
  const mesh = (g: THREE.BufferGeometry, m: THREE.Material, parent: THREE.Object3D = body, shadow = true) => {
    const o = new THREE.Mesh(g, m)
    o.castShadow = shadow
    parent.add(o)
    return o
  }
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: THREE.Material, rot = 0) => {
    const o = mesh(new THREE.BoxGeometry(w, h, d), m, body, false)
    o.position.set(x, y, z)
    o.rotation.z = rot
    return o
  }

  // Asosiy kuzov: g'ildirak kamarlari o'yilgan yon profil.
  const { front, rear } = car.axle
  const arch = 0.41
  const s = new THREE.Shape()
  s.moveTo(-1.82, -0.06)
  s.lineTo(rear - arch, -0.06)
  s.absarc(rear, 0.0, arch, Math.PI, 0, true)
  s.lineTo(rear + arch, -0.08)
  s.lineTo(front - arch, -0.08)
  s.absarc(front, 0.0, arch, Math.PI, 0, true)
  s.lineTo(front + arch, -0.05)
  s.lineTo(1.83, -0.04)
  s.lineTo(1.88, 0.16)
  s.lineTo(1.76, 0.35)
  s.lineTo(0.93, 0.5)
  s.lineTo(-1.68, 0.54)
  s.lineTo(-1.86, 0.44)
  s.lineTo(-1.84, 0.1)
  s.closePath()
  mesh(extrude(s, HALF * 2 - 0.12, 0.06), paint)
  box(3.3, 0.5, 1.16, 0, 0.18, 0, dark)
  box(2.05, 0.03, 1.16, -0.36, 0.575, 0, dark)

  // Salon: oyna, ramka va tom.
  const cabin: [number, number][] = [[-1.52, 0.55], [-0.96, 1.0], [0.1, 1.04], [0.86, 0.55]]
  const glassMesh = mesh(extrude(poly(cabin), 1.2, 0.02), glass, body, false)
  glassMesh.renderOrder = 2
  const frame = poly([[-1.62, 0.54], [-0.99, 1.045], [0.13, 1.085], [0.98, 0.54]])
  frame.holes.push(poly([[-1.36, 0.585], [-0.93, 0.955], [-0.5, 0.975], [-0.5, 0.585]]) as THREE.Path)
  frame.holes.push(poly([[-0.4, 0.585], [-0.4, 0.98], [0.08, 0.998], [0.76, 0.585]]) as THREE.Path)
  for (const z of [-0.63, 0.63]) {
    const side = mesh(extrude(frame, 0.03, 0.012), paint)
    side.position.z = z
    side.rotation.x = z > 0 ? -0.05 : 0.05
  }
  mesh(extrude(poly([[-1.02, 1.03], [-0.98, 1.075], [0.1, 1.105], [0.17, 1.06]]), 1.24, 0.02), paint)

  // Old va orqa: pog'onali chiroq chizig'i — Velkor belgisi.
  for (const z of [-1, 1]) {
    box(0.07, 0.09, 0.34, 1.86, 0.27, z * 0.5, lamp, 0.5)
    box(0.07, 0.05, 0.16, 1.9, 0.18, z * 0.6, lamp, 0.2)
    box(0.05, 0.1, 0.36, -1.915, 0.39, z * 0.5, brakeLight)
    box(0.05, 0.05, 0.18, -1.905, 0.29, z * 0.59, brakeLight)
    box(0.16, 0.1, 0.13, 0.72, 0.63, z * 0.84, paint)
    box(0.018, 0.44, 0.012, 0.86, 0.24, z * 0.75, dark, 0.06)
    box(0.018, 0.44, 0.012, -0.46, 0.27, z * 0.75, dark)
    box(0.17, 0.028, 0.03, -0.26, 0.42, z * 0.755, trim)
    box(1.62, 0.09, 0.06, 0.01, -0.09, z * 0.73, trim)
  }
  box(0.06, 0.07, 0.62, 1.905, 0.2, 0, dark)
  box(0.12, 0.12, 1.3, 1.86, 0.0, 0, trim)
  box(0.12, 0.14, 1.3, -1.86, 0.06, 0, trim)
  box(0.03, 0.11, 0.42, -1.925, 0.2, 0, new THREE.MeshStandardMaterial({ color: 0xf3f1e8, roughness: 0.6 }))
  box(0.16, 0.06, 0.06, -1.9, -0.06, 0.45, new THREE.MeshStandardMaterial({ color: 0x9aa1a6, metalness: 0.9, roughness: 0.3 }))

  // Sayra: to'q sariq dubulg'a, ko'k sharf.
  const suit = new THREE.MeshStandardMaterial({ color: 0x33404a, roughness: 0.9 })
  const helmet = new THREE.MeshStandardMaterial({ color: 0xff9d1e, roughness: 0.35 })
  const scarf = new THREE.MeshStandardMaterial({ color: 0x2c6fb0, roughness: 0.9 })
  const visor = new THREE.MeshStandardMaterial({ color: 0x10171c, roughness: 0.15, metalness: 0.5 })
  box(0.16, 0.5, 0.42, -0.62, 0.62, 0.3, dark, 0.18)
  const torso = mesh(new THREE.CapsuleGeometry(0.15, 0.2, 4, 10), suit, body, false)
  torso.position.set(-0.4, 0.58, 0.3)
  const head = new THREE.Group()
  head.position.set(-0.36, 0.74, 0.3)
  mesh(new THREE.TorusGeometry(0.085, 0.045, 8, 14), scarf, head, false).rotation.x = Math.PI / 2
  mesh(new THREE.SphereGeometry(0.145, 18, 14), helmet, head, false).position.y = 0.13
  const v = mesh(new THREE.SphereGeometry(0.148, 18, 10, -0.75, 1.5, 1.15, 0.62), visor, head, false)
  v.position.y = 0.13
  v.rotation.y = Math.PI
  body.add(head)

  // G'ildirak: shina, disk, tormoz diski.
  const r = car.wheel.radius
  const tyreProfile = [[0.21, -0.1], [r - 0.03, -0.105], [r, -0.075], [r, 0.075], [r - 0.03, 0.105], [0.21, 0.1]].map(([x, y]) => new THREE.Vector2(x, y))
  const tyre = new THREE.LatheGeometry(tyreProfile, 32).rotateX(Math.PI / 2)
  const rubber = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.95 })
  const alloy = new THREE.MeshStandardMaterial({ color: 0xd9dde0, metalness: 0.75, roughness: 0.32 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x7d858b, metalness: 0.85, roughness: 0.4 })
  const rim = new THREE.LatheGeometry([[0.2, -0.09], [0.225, -0.09], [0.225, 0.09], [0.2, 0.09], [0.195, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 28).rotateX(Math.PI / 2)
  const spoke = new THREE.BoxGeometry(0.19, 0.05, 0.03).translate(0.115, 0, 0)
  const disc = new THREE.CylinderGeometry(0.15, 0.15, 0.02, 24).rotateX(Math.PI / 2)
  const cap = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 14).rotateX(Math.PI / 2)
  const wheel = () => {
    const g = new THREE.Group()
    for (const side of [-1, 1]) {
      const w = new THREE.Group()
      w.position.z = side * 0.69
      mesh(tyre, rubber, w)
      mesh(rim, alloy, w, false)
      const d = mesh(disc, steel, w, false)
      d.position.z = side * 0.005
      mesh(cap, alloy, w, false).position.z = side * 0.075
      for (let i = 0; i < 5; i++) {
        const o = mesh(spoke, alloy, w, false)
        o.position.z = side * 0.07
        o.rotation.z = (i * Math.PI * 2) / 5
      }
      g.add(w)
    }
    return g
  }
  const caliperMat = new THREE.MeshStandardMaterial({ color: 0xffc21a, roughness: 0.5 })
  const hub = () => {
    const g = new THREE.Group()
    for (const side of [-1, 1]) {
      const c = mesh(new THREE.BoxGeometry(0.06, 0.13, 0.05), caliperMat, g, false)
      c.position.set(-0.135, 0.03, side * 0.7)
    }
    return g
  }
  return { body, front: wheel(), rear: wheel(), frontHub: hub(), rearHub: hub(), head, brakeLight }
}
