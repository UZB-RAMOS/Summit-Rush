import { GLOW } from '../src/world/glow.ts'
import { generateTrack } from '@sr/sim'
import * as THREE from 'three'
import { expect, test } from 'vitest'
import { ASIDE, ROAD, type GroundUniforms } from '../src/world/ground.ts'
import { MID, Orchard } from '../src/world/orchard.ts'
import { Street } from '../src/world/street.ts'
import { READY, STYLES } from '../src/world/styles.ts'

const EYE = 1.2
interface Box { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
/** Bo'laklardagi hamma jismlar: material nomi bo'yicha. */
function boxes(street: Street, key: string): Box[] {
  const out: Box[] = []
  const m = new THREE.Matrix4()
  for (const g of street.group.children) for (const o of g.children) {
    if (!(o instanceof THREE.InstancedMesh)) continue
    const mat = o.material as THREE.Material
    if ((mat instanceof THREE.ShaderMaterial ? (mat.blending === GLOW.blending ? 'aks' : o.geometry.attributes.part ? 'lavha' : 'tutun') : mat.customProgramCacheKey()) !== key) continue
    o.geometry.computeBoundingBox()
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m)
      const b = o.geometry.boundingBox!.clone().applyMatrix4(m)
      out.push({ x0: b.min.x, x1: b.max.x, y0: b.min.y, y1: b.max.y, z0: b.min.z, z1: b.max.z })
    }
  }
  return out
}
const near = (b: Box) => Math.min(Math.abs(b.z0), Math.abs(b.z1))

test.each(READY.flatMap((map) => [3, 21, 58].map((seed) => [map, seed] as const)))('%s ko‘chasi (trassa %i): yo‘l bo‘sh, jar ustida bino yo‘q, orqada qolgani o‘chadi', (map, seed) => {
  const track = generateTrack(seed, 4000, 0.5, map)
  const style = STYLES[map]
  const street = new Street(track, [1, -1], false, true, style)
  let houses = 0
  for (let x = 0; x < 3800; x += 300) {
    street.update(x, 1)
    for (const b of boxes(street, 'street-facade')) {
      houses++
      expect(near(b)).toBeGreaterThanOrEqual(ROAD + style.front - 0.01)
      expect(track.spans.some((s) => b.x1 > s.x0 && b.x0 < s.x1)).toBe(false)
      // Poydevor yerdan ko'tarilib qolmaydi.
      for (const at of [b.x0, b.x1]) expect(b.y0).toBeLessThan(track.heightAt(at))
    }
    // Lavha va ayvonlar trotuar ustida, odam boshidan baland; yo'lga chiqmaydi.
    for (const b of boxes(street, 'lavha')) {
      expect(near(b)).toBeGreaterThan(ROAD + 3)
      expect(b.y0 - track.heightAt((b.x0 + b.x1) / 2)).toBeGreaterThan(EYE + 1.5)
    }
    // Yo'l ustida faqat chiroqli simlar bor, ular baland.
    for (const b of boxes(street, 'street-bits')) if (b.z0 < ROAD && b.z1 > -ROAD) expect(b.y0 - track.heightAt(b.x0)).toBeGreaterThan(6)
  }
  // Qishloq va zavodda uylar siyrakroq.
  if (style.house.chance) expect(houses).toBeGreaterThan(style.house.chance < 0.4 ? 40 : style.house.chance < 0.9 ? 150 : 300)
  const count = street.group.children.length
  street.update(600, 2)
  expect(Math.abs(street.group.children.length - count)).toBeLessThanOrEqual(2)
  const first = boxes(street, 'street-facade').map((b) => b.x0.toFixed(2)).join()
  street.update(2600, 3)
  street.update(600, 4)
  expect(boxes(street, 'street-facade').map((b) => b.x0.toFixed(2)).sort().join()).toBe(first.split(',').sort().join())
  street.dispose()
})

test('Yashil vodiy: soy yo‘l bilan daraxtlar orasidan oqadi, jar ustida uziladi', () => {
  const track = generateTrack(21, 4000, 0.5, 'vodiy')
  const orchard = new Orchard(track, {} as GroundUniforms, 0.1)
  const g = new THREE.Group()
  orchard.brook(g, 0, 4000, [1, -1], (x) => track.heightAt(x))
  const mesh = g.children[0] as THREE.Mesh
  const [p, index] = [mesh.geometry.attributes.position, mesh.geometry.index!]
  for (let i = 0; i < p.count; i++) expect(Math.abs(p.getZ(i))).toBeGreaterThan(ROAD + 1.8)
  for (let i = 0; i < index.count; i += 3) {
    const x = p.getX(index.getX(i))
    expect(track.spans.some((s) => x > s.x0 && x < s.x1)).toBe(false)
  }
  // Daraxt tanasi suvda turmaydi, uylar soydan narida.
  for (const [prop, , [z0, z1]] of STYLES.vodiy.scatter) if (prop === 'blossom' || prop === 'poplar') for (let x = 0; x < 400; x += 3) for (const z of [z0, z1]) expect(orchard.wet(x, z - ASIDE)).toBe(false)
  expect(STYLES.vodiy.front).toBeGreaterThan(MID + 3)
  orchard.dispose()
})

test('Botqoq: nilufar va tuman yo‘lga chiqmaydi, daraxt uy ichidan o‘smaydi', () => {
  const track = generateTrack(21, 4000, 0.5, 'botqoq')
  const marsh = new Orchard(track, {} as GroundUniforms, 0.5, true)
  const m = new THREE.Matrix4()
  for (let from = 0; from < 4000; from += 100) {
    const g = new THREE.Group()
    marsh.bog(g, from, from + 100, [1, -1])
    for (const o of g.children as THREE.InstancedMesh[]) for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, m)
      const [at, size] = [new THREE.Vector3().setFromMatrixPosition(m), new THREE.Vector3().setFromMatrixScale(m)]
      // Nilufar to'pi z bo'ylab, tuman kameraga qarab yon tomonga yoyiladi.
      const reach = o.renderOrder === 2.5 ? size.x : size.z
      expect(Math.abs(at.z) - reach).toBeGreaterThan(ROAD)
      expect(track.spans.some((s) => at.x > s.x0 && at.x < s.x1)).toBe(false)
    }
  }
  marsh.dispose()
  const street = new Street(track, [1, -1], false, true, STYLES.botqoq)
  street.update(600, 1)
  const homes = boxes(street, 'street-facade')
  expect(homes.length).toBeGreaterThan(5)
  for (const b of homes) for (const x of [b.x0 - 1, (b.x0 + b.x1) / 2, b.x1 + 1]) expect(street.busy(x, b.z0 > 0 ? 1 : -1, 2.6)).toBe(true)
  street.dispose()
})

test('Neft: zavod idishlari yo‘ldan narida, poydevori yerda, uy ustiga tushmaydi', () => {
  const track = generateTrack(58, 4000, 0.5, 'neft')
  const street = new Street(track, [1, -1], false, true, STYLES.neft)
  let units = 0
  for (let x = 0; x < 3800; x += 300) {
    street.update(x, 1)
    const homes = boxes(street, 'street-facade')
    for (const b of boxes(street, 'street-steel')) {
      units++
      expect(near(b)).toBeGreaterThan(ROAD + 8)
      expect(track.spans.some((s) => b.x0 > s.x0 && b.x1 < s.x1)).toBe(false)
      // Faqat ingichka mo'rilar sex orqasida turishi mumkin.
      if (b.x1 - b.x0 > 1.2) for (const h of homes) expect(b.x1 > h.x0 + 0.5 && b.x0 < h.x1 - 0.5 && b.z1 > h.z0 && b.z0 < h.z1).toBe(false)
    }
    for (const b of boxes(street, 'street-nod')) expect(near(b)).toBeGreaterThan(ROAD + 8)
  }
  expect(units).toBeGreaterThan(100)
  street.dispose()
})

test('Oq dovon: qor uyumi va kabinalar yo‘lga chiqmaydi, tom qori uylar ustida', () => {
  const track = generateTrack(21, 4000, 0.5, 'qor')
  const street = new Street(track, [1, -1], false, true, STYLES.qor)
  let heaps = 0
  for (let x = 0; x < 3800; x += 300) {
    street.update(x, 1)
    for (const b of boxes(street, 'street-ride')) { expect(near(b)).toBeGreaterThan(ROAD + 20); expect(b.y0 - track.heightAt((b.x0 + b.x1) / 2)).toBeGreaterThan(10) }
    for (const g of street.group.children) for (const o of g.children) {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !(o.material as THREE.Material).customProgramCacheKey().startsWith('street-bank')) continue
      heaps++
      const p = o.geometry.attributes.position
      const index = o.geometry.index!
      for (let i = 0; i < index.count; i++) {
        const at = index.getX(i)
        expect(Math.abs(p.getZ(at))).toBeGreaterThan(ROAD + 0.8)
        expect(p.getY(at) - track.heightAt(p.getX(at))).toBeLessThan(1.4)
      }
    }
  }
  expect(heaps).toBeGreaterThan(100)
  street.dispose()
})

test('Tuz: o‘tovlar va sharlar yo‘lga chiqmaydi, har birining aksi bor', () => {
  const track = generateTrack(21, 4000, 0.5, 'tuz')
  const street = new Street(track, [1, -1], false, true, STYLES.tuz)
  let homes = 0
  for (let x = 0; x < 3800; x += 300) {
    street.update(x, 1)
    const [real, mirrored] = [0, 0].map(() => [] as THREE.Mesh[])
    for (const g of street.group.children) for (const o of g.children) if (o instanceof THREE.Mesh && !(o instanceof THREE.InstancedMesh)) {
      const key = (o.material as THREE.Material).customProgramCacheKey()
      if (key === 'street-ghost') mirrored.push(o)
      else if (o.geometry.attributes.color) real.push(o)
    }
    expect(real.length).toBe(mirrored.length)
    for (const o of real) {
      homes++
      o.geometry.computeBoundingBox()
      const b = o.geometry.boundingBox!
      expect(Math.min(Math.abs(b.min.z), Math.abs(b.max.z))).toBeGreaterThan(ROAD + 5)
    }
  }
  expect(homes).toBeGreaterThan(60)
  street.dispose()
})

test('Qizil qum: tosh ravoq yo‘lni to‘smaydi, o‘tovlar yo‘ldan narida', () => {
  const track = generateTrack(21, 4000, 0.5, 'qum')
  const street = new Street(track, [1, -1], false, true, STYLES.qum)
  let seen = 0
  for (let x = 0; x < 3800; x += 300) {
    street.update(x, 1)
    for (const g of street.group.children) for (const o of g.children) {
      if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh || !o.geometry.attributes.color) continue
      seen++
      const p = o.geometry.attributes.position
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i)) < ROAD) expect(p.getY(i) - track.heightAt(p.getX(i))).toBeGreaterThan(5)
    }
  }
  expect(seen).toBeGreaterThan(20)
  street.dispose()
})
