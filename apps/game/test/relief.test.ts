import * as THREE from 'three'
import { expect, test } from 'vitest'
import { grounded, reliefTexture } from '../src/world/relief.ts'

test('relyef rasmi oʻrtacha tekis va chetlari bir-biriga ulanadi', () => {
  const { data, width: n } = reliefTexture().image as { data: Uint8Array; width: number }
  for (let c = 0; c < 4; c++) {
    let sum = 0, seam = 0, inside = 0
    for (let i = 0; i < n * n; i++) sum += data[i * 4 + c]
    expect(Math.abs(sum / (n * n) - 127.5)).toBeLessThan(2.5) // og'ishi bir tomonga emas: yer qiyshayib ko'rinmaydi
    for (let y = 0; y < n; y++) {
      seam += Math.abs(data[y * n * 4 + c] - data[(y * n + n - 1) * 4 + c])
      inside += Math.abs(data[(y * n + 200) * 4 + c] - data[(y * n + 199) * 4 + c])
    }
    expect(seam).toBeLessThan(inside * 1.6)
  }
})
test('narsaning faqat yerga yaqin qismi qorayadi', () => {
  const g = new THREE.BoxGeometry(1, 4, 1).translate(0, 2, 0)
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3))
  grounded(g, 0.5, 0.4)
  const { position: p, color: c } = g.attributes
  for (let i = 0; i < p.count; i++) p.getY(i) > 1 ? expect(c.getX(i)).toBe(1) : expect(c.getX(i)).toBeLessThan(0.7)
})
