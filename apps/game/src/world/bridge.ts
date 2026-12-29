import { t } from '../lang/index.ts'
import { DECK_THICKNESS, deckLine, NOSE, type Deck } from '@sr/sim'
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { ROAD } from './ground.ts'
import { hash } from './noise.ts'
import { weathered } from './skin.ts'

const HALF = ROAD + 0.12
const PLANK = 0.3

/** Bir qutining ikki uchi (x, y, z) va qalinligi: ustun, to'sin va tirgaklar shundan yig'iladi. */
export function beam(a: [number, number, number], b: [number, number, number], w: number, d = w): THREE.BufferGeometry {
  const from = new THREE.Vector3(...a)
  const to = new THREE.Vector3(...b)
  const way = to.clone().sub(from)
  const g = new THREE.BoxGeometry(way.length(), w, d)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), way.normalize()))
  return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
}

/** Ogohlantiruvchi sariq-qora chiziqlar. */
function hazard(): THREE.Texture {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 32
  const x = c.getContext('2d')!
  x.fillStyle = '#e9b414'
  x.fillRect(0, 0, 128, 32)
  x.fillStyle = '#141414'
  for (let i = -1; i < 5; i++) {
    x.beginPath()
    x.moveTo(i * 32, 32); x.lineTo(i * 32 + 16, 32); x.lineTo(i * 32 + 32, 0); x.lineTo(i * 32 + 16, 0)
    x.fill()
  }
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

/** Yo'l chetidagi belgi: yuqoriga chiqish va kerakli tezlik. */
function sign(speed: number): THREE.Mesh {
  const c = document.createElement('canvas')
  c.width = 384
  c.height = 256
  const x = c.getContext('2d')!
  x.fillStyle = '#12326b'
  x.fillRect(0, 0, 384, 256)
  x.strokeStyle = x.fillStyle = '#f4f1ea'
  x.lineWidth = 10
  x.strokeRect(12, 12, 360, 232)
  // Pastdan yuqoriga ko'tariladigan yo'l va strelka.
  x.lineWidth = 20
  x.beginPath(); x.moveTo(46, 190); x.lineTo(96, 190); x.lineTo(150, 92); x.stroke()
  x.beginPath(); x.moveTo(168, 58); x.lineTo(172, 120); x.lineTo(118, 88); x.fill()
  x.textAlign = 'center'
  x.font = '700 118px Bahnschrift, "Roboto Condensed", sans-serif'
  x.fillText(String(speed), 272, 142)
  x.font = '600 38px Bahnschrift, "Roboto Condensed", sans-serif'
  x.fillText(t('km/soat'), 272, 198)
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.2), new THREE.MeshBasicMaterial({ map, toneMapped: false }))
}

/** Jarlik ustidagi yog'och ko'prik: taxtalar, po'lat to'sinlar, orqa tomonida panjara. Old tomoni ochiq — mashina ko'rinib turadi. */
export function createBridge(deck: Deck, height: (x: number, z: number) => number, along = false): THREE.Group {
  const { x0, x1 } = deck
  const top = (x: number) => deckLine(deck, x)
  const group = new THREE.Group()
  const add = (parts: THREE.BufferGeometry[], material: THREE.Material) => {
    const mesh = new THREE.Mesh(mergeGeometries(parts)!, material)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
    for (const p of parts) p.dispose()
  }

  // Taxtalar: har biri biroz boshqacha rangda va uzunlikda.
  const count = Math.floor((x1 - x0 - 0.35) / PLANK)
  const tilt = Math.atan((deck.y1 - deck.y0) / (x1 - x0))
  const planks: THREE.BufferGeometry[] = []
  const tone = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const x = x0 + 0.35 + (i + 0.5) * PLANK
    const g = new THREE.BoxGeometry(PLANK - 0.025, 0.07, HALF * 2 + hash(i, 3) * 0.16).rotateZ(tilt).translate(x, top(x) - 0.035, (hash(i, 4) - 0.5) * 0.1)
    tone.set(0x94683f).multiplyScalar(0.8 + hash(i, 5) * 0.4)
    const n = g.attributes.position.count
    g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, k) => [tone.r, tone.g, tone.b][k % 3]), 3))
    planks.push(g)
  }
  add(planks, weathered(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }), { snow: 0.75 }))

  // Kirish tumshug'i.
  const yellow = hazard()
  const lip = beam([x0 - NOSE.length, deck.y0 - NOSE.drop - 0.03, 0], [x0 + 0.38, top(x0 + 0.38) - 0.02, 0], 0.06, HALF * 2)
  const uv = lip.attributes.uv
  const at = lip.attributes.position
  for (let i = 0; i < uv.count; i++) uv.setXY(i, at.getZ(i) / 1.1, (at.getX(i) - x0 + NOSE.length) / 1.3)
  yellow.wrapS = THREE.RepeatWrapping
  add([lip], new THREE.MeshStandardMaterial({ map: yellow, roughness: 0.7, emissive: 0xffffff, emissiveMap: yellow, emissiveIntensity: 0.15 }))

  // Po'lat: ikki bo'ylama to'sin va siyrak ustunlar. Tagi ochiq: mashina bemalol o'tadi.
  const steel: THREE.BufferGeometry[] = []
  const under = DECK_THICKNESS - 0.05
  for (const z of [-HALF + 0.12, HALF - 0.12]) steel.push(beam([x0, top(x0) - 0.07 - under / 2, z], [x1, top(x1) - 0.07 - under / 2, z], under, 0.1))
  const legs = Math.max(2, Math.round((x1 - x0) / 15))
  for (let i = 0; i <= legs; i++) {
    const x = x0 + 0.3 + ((x1 - x0 - 0.6) * i) / legs
    const y = top(x) - 0.3
    for (const z of [-HALF + 0.12, HALF - 0.12]) steel.push(beam([x, height(x, z) - 0.6, z], [x, y, z], 0.24))
    steel.push(beam([x, y, -HALF], [x, y, HALF], 0.3, 0.2))
  }
  // Panjara: faqat orqada.
  const rail = -HALF + 0.05
  for (let x = x0 + 0.4; x < x1; x += 2.4) steel.push(beam([x, top(x) - 0.05, rail], [x, top(x) + 0.82, rail], 0.06))
  for (const up of [0.45, 0.82]) steel.push(beam([x0 + 0.4, top(x0 + 0.4) + up, rail], [x1 - 0.2, top(x1 - 0.2) + up, rail], 0.045))
  const pole = deck.foot - 14
  const off = -ROAD - 1.4
  steel.push(beam([pole, height(pole, off) - 0.3, off], [pole, height(pole, off) + 3, off], 0.09))
  add(steel, weathered(new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.55, metalness: 0.45 })))

  const plate = sign(Math.ceil((deck.speed * 3.6) / 5) * 5)
  plate.position.set(pole, height(pole, off) + 2.5, off + 0.08)
  // Yo'l bo'ylab qaralganda belgi kelayotgan mashinaga qaraydi.
  if (along) { plate.position.set(pole - 0.08, plate.position.y, off); plate.rotation.y = -Math.PI / 2 }
  group.add(plate)
  return group
}
