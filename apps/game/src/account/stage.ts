import near from '../assets/start/oldi.webp'
import { music } from '../sound/music.ts'

const [W, H] = [1920, 1080]
/** Faralar joyi (tools/start/uchlik.py aytadi) va kattaligi: chap, o'ng va oldingi mashina. */
const LAMPS = [[763, 679, 0.7], [968, 680, 0.8], [1691, 673, 0.8], [1879, 673, 0.75], [1128, 701, 1.15], [1563, 703, 1.15]] as const
/** Yorug'lik oldingi mashina kuzovi ustidan shuncha soniyada bir o'tadi. */
const SWEEP = 7.5

let flash = 0
/** O'ynash bosildi: hamma fara birdan yonadi, uchqun sochiladi. */
export const ignite = (): void => { flash = 1 }

interface Spark { x: number; y: number; vx: number; vy: number; life: number; size: number }

/** Boshlanish rasmi ustidagi jonli qatlam: faralar kuy zarbiga qarab yonadi, nami bor yo'lda aksi yaltiraydi, uchqunlar uchadi. */
export function stage(boot: HTMLElement): void {
  const art = boot.querySelector('.art')
  if (!art || matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const canvas = document.createElement('canvas')
  canvas.className = 'glow'
  art.append(canvas)
  const g = canvas.getContext('2d')!
  const body = new Image()
  body.src = `${near}`
  const shine = document.createElement('canvas')
  shine.width = W / 2
  shine.height = H / 2
  const s = shine.getContext('2d')!
  const sparks: Spark[] = []
  let last = performance.now()
  let time = 0

  const glow = (x: number, y: number, r: number, power: number, squash = 1) => {
    g.save()
    g.translate(x, y)
    g.scale(squash, 1)
    const c = g.createRadialGradient(0, 0, 0, 0, 0, r)
    c.addColorStop(0, `rgb(255 250 238 / ${Math.min(1, power)})`)
    c.addColorStop(0.22, `rgb(214 228 255 / ${Math.min(1, power * 0.36)})`)
    c.addColorStop(1, 'rgb(170 205 255 / 0)')
    g.fillStyle = c
    g.fillRect(-r, -r, 2 * r, 2 * r)
    g.restore()
  }
  const draw = (at: number) => {
    if (boot.hidden || !canvas.isConnected) return
    requestAnimationFrame(draw)
    const dt = Math.min(0.05, (at - last) / 1000)
    last = at
    time += dt
    const wide = Math.min(W, Math.round(canvas.clientWidth * Math.min(1.5, devicePixelRatio)))
    if (canvas.width !== wide) { canvas.width = wide; canvas.height = Math.round((wide * H) / W) }
    const beat = music.beat(dt)
    flash *= Math.exp(-dt * 1.7)
    g.setTransform(canvas.width / W, 0, 0, canvas.width / W, 0, 0)
    g.clearRect(0, 0, W, H)
    g.globalCompositeOperation = 'lighter'
    // Mashinalar joyiga kelib to'xtaguncha faralar yonmaydi.
    const on = Math.min(1, Math.max(0, (time - 1.1) * 2))
    for (const [x, y, k] of LAMPS) {
      const p = on * k * (0.1 + 0.8 * beat + 0.75 * flash)
      glow(x, y, 80 + 190 * p, p)
      const half = 120 + 620 * p
      const line = g.createLinearGradient(x - half, 0, x + half, 0)
      line.addColorStop(0, 'rgb(190 216 255 / 0)')
      line.addColorStop(0.5, `rgb(235 243 255 / ${Math.min(0.85, p)})`)
      line.addColorStop(1, 'rgb(190 216 255 / 0)')
      g.fillStyle = line
      g.fillRect(x - half, y - 1.4, half * 2, 2.8)
      // Ho'l asfaltdagi aksi: uzun va tor.
      glow(x, k > 1 ? 1010 : 850, 150, p * 0.34, 0.24)
    }
    // Kuzov ustidan o'tayotgan yorug'lik faqat mashina shaklida ko'rinadi.
    const turn = (time - 2.4) % SWEEP
    if (body.complete && body.naturalWidth && time > 2.4 && turn < 1.5) {
      const x = 480 + (turn / 1.5) * 560
      s.globalCompositeOperation = 'source-over'
      s.clearRect(0, 0, W / 2, H / 2)
      s.save()
      s.transform(1, 0, -0.55, 1, 200, 0)
      const band = s.createLinearGradient(x - 70, 0, x + 70, 0)
      band.addColorStop(0, 'rgb(255 236 214 / 0)')
      band.addColorStop(0.5, 'rgb(255 240 222 / 0.34)')
      band.addColorStop(1, 'rgb(255 236 214 / 0)')
      s.fillStyle = band
      s.fillRect(x - 70, 255, 140, 165)
      s.restore()
      s.globalCompositeOperation = 'destination-in'
      s.drawImage(body, 0, 0, W / 2, H / 2)
      g.drawImage(shine, 0, 0, W, H)
    }
    // Uchqunlar: zarb kuchli bo'lsa ko'proq.
    const want = beat > 0.3 || flash > 0.3 ? 3 : Math.random() < dt * 5 ? 1 : 0
    for (let i = 0; i < want && sparks.length < 110; i++) sparks.push({ x: Math.random() * W, y: 760 + Math.random() * 330, vx: -30 - Math.random() * 70, vy: -50 - Math.random() * 150 - 160 * flash, life: 1, size: 1.2 + Math.random() * 2.4 })
    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i]
      p.life -= dt * 0.42
      if (p.life <= 0) { sparks.splice(i, 1); continue }
      p.vx += Math.sin(time * 2 + p.y * 0.02) * 40 * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
      g.fillStyle = `rgb(255 ${Math.round(130 + 90 * p.life)} 70 / ${0.75 * Math.sin(Math.PI * p.life)})`
      g.beginPath()
      g.arc(p.x, p.y, p.size, 0, 7)
      g.fill()
    }
  }
  requestAnimationFrame(draw)
}
