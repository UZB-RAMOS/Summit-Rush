import { PLATES } from '@sr/content'
import * as THREE from 'three'

/** Mayda rasmlar: taksi belgisi, bayroq, raqam, shina yozuvi, do'ppi guli. Hammasi shu yerda chiziladi. */
const kept = new Map<string, THREE.Texture>()

function paint(id: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.Texture {
  let t = kept.get(id)
  if (t) return t
  const c = document.createElement('canvas')
  ;[c.width, c.height] = [w, h]
  draw(c.getContext('2d')!)
  t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  kept.set(id, t)
  return t
}

const FONT = '"Sofia Sans Extra Condensed", "Sofia Sans", "Arial Narrow", system-ui, sans-serif'

/** O'zimizning nishon: tog' cho'qqisi ostida JGU harflari. */
function emblem(g: CanvasRenderingContext2D, w: number, h: number): void {
  const metal = g.createLinearGradient(0, 0, 0, h)
  metal.addColorStop(0, '#fbfcfd')
  metal.addColorStop(0.48, '#aeb5bc')
  metal.addColorStop(0.52, '#6f767d')
  metal.addColorStop(1, '#dfe3e6')
  const shape = (k: number) => {
    g.beginPath()
    g.moveTo(k * 1.4, h * 0.3 + k * 0.4)
    g.lineTo(w * 0.36, h * 0.3 + k * 0.4)
    g.lineTo(w * 0.5, k)
    g.lineTo(w * 0.64, h * 0.3 + k * 0.4)
    g.lineTo(w - k * 1.4, h * 0.3 + k * 0.4)
    g.lineTo(w * 0.86 - k * 0.5, h - k)
    g.lineTo(w * 0.14 + k * 0.5, h - k)
    g.closePath()
  }
  shape(4)
  g.fillStyle = metal
  g.fill()
  shape(13)
  g.fillStyle = '#101317'
  g.fill()
  g.fillStyle = metal
  g.font = `800 ${h * 0.56}px ${FONT}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.letterSpacing = `${w * 0.02}px`
  g.fillText('JGU', w * 0.51, h * 0.66)
}

export function picture(kind: 'taxi' | 'flag' | 'plate' | 'emblem' | 'script', text = ''): THREE.Texture {
  if (kind === 'emblem') return paint(kind, 256, 144, (g) => emblem(g, 256, 144))
  if (kind === 'script') return paint(kind, 384, 64, (g) => {
    const metal = g.createLinearGradient(0, 8, 0, 56)
    metal.addColorStop(0, '#ffffff')
    metal.addColorStop(0.5, '#a9b0b7')
    metal.addColorStop(1, '#e6eaed')
    g.fillStyle = metal
    g.font = `800 62px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.letterSpacing = '92px'
    g.fillText('JGU', 238, 35)
  })
  if (kind === 'flag') return paint(kind, 128, 80, (g) => {
    for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { g.fillStyle = (i + j) % 2 ? '#101114' : '#f4f4f2'; g.fillRect(i * 16, j * 16, 16, 16) }
  })
  if (kind === 'taxi') return paint(kind, 320, 100, (g) => {
    g.fillStyle = '#f5b916'
    g.fillRect(0, 0, 320, 100)
    g.fillStyle = '#101114'
    for (let i = 0; i < 32; i++) { g.fillRect(i * 10, i % 2 ? 0 : 10, 10, 10); g.fillRect(i * 10, i % 2 ? 80 : 90, 10, 10) }
    g.font = `800 62px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText('TAKSI', 160, 53)
  })
  // Noyob raqam: qora fonda tilla harflar.
  const rare = PLATES.some((p) => p.name === text && p.gems)
  const [ground, letters] = rare ? ['#101216', '#e6b04a'] : ['#f3f3ee', '#15161a']
  return paint(`plate:${text}`, 480, 108, (g) => {
    g.fillStyle = ground
    g.fillRect(0, 0, 480, 108)
    g.strokeStyle = letters
    g.lineWidth = 5
    g.beginPath()
    g.roundRect(6, 6, 468, 96, 12)
    g.stroke()
    g.fillStyle = '#12a0a8'
    g.fillRect(16, 16, 26, 76)
    g.fillStyle = letters
    g.font = `800 84px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.letterSpacing = '6px'
    g.fillText(text, 262, 59, 400)
  })
}

/** Shina yon devoridagi oq yozuv: halqa bo'ylab ikki marta. `inner` — ichki radius ulushi. */
export function letterRing(inner: number): THREE.Texture {
  return paint(`ring:${inner.toFixed(2)}`, 512, 512, (g) => {
    const r = 256 * (inner + 1) * 0.5
    const size = 256 * (1 - inner) * 0.92
    g.translate(256, 256)
    g.fillStyle = '#f1efe8'
    g.font = `800 ${size}px ${FONT}`
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    for (const [text, at] of [['TOGʻ YOʻLI', 0], ['TOGʻ YOʻLI', Math.PI]] as const) {
      const letters = [...text]
      const step = (size * 0.62) / r
      letters.forEach((l, i) => {
        g.save()
        g.rotate(at + (i - (letters.length - 1) / 2) * step)
        g.fillText(l, 0, -r + size * 0.05)
        g.restore()
      })
    }
  })
}

/** Do'ppi yoni: qora mato, to'rt oq qalampir gul va pastda jiyak. */
export function doppiTexture(): THREE.Texture {
  return paint('doppi', 512, 96, (g) => {
    g.fillStyle = '#0d0e11'
    g.fillRect(0, 0, 512, 96)
    g.strokeStyle = g.fillStyle = '#f1f0ea'
    for (let i = 0; i < 4; i++) {
      g.save()
      g.translate(64 + i * 128, 44)
      g.lineWidth = 5
      g.beginPath()
      g.moveTo(-26, 22)
      g.bezierCurveTo(-34, -22, 14, -40, 30, -12)
      g.bezierCurveTo(36, 6, 10, 10, 12, -6)
      g.bezierCurveTo(-4, -20, -14, 6, -26, 22)
      g.stroke()
      g.beginPath(); g.arc(4, 16, 4, 0, 7); g.fill()
      g.restore()
    }
    for (let i = 0; i < 64; i++) g.fillRect(i * 8, 82 + (i % 2) * 5, 5, 5)
  })
}
