import { t } from './lang/index.ts'
import { icon } from './symbols.ts'

/** Asbob chizmasi 300 × 130 birlikda. O'rtada tezlik, chapda aylanish va uzatma, o'ngda nitro baloni. */
const BIG = { x: 150, y: 106, r: 88, from: 195, to: -15 }
/** Kichik yoylar tashqariga qaragan va pastdan tepaga to'ladi: ichki yarmini tezlik doirasi yopadi. */
const REVS = { x: 44, y: 80, r: 34, from: 248, to: 68 }
const NITRO = { x: 256, y: 80, r: 34, from: -68, to: 112 }
type Ring = typeof BIG

/** Shundan kam qolganda nitro yoyi ogohlantiruvchi rangga o'tadi. */
const LOW = 0.25
/** Aylanishning shu ulushidan qizil zona boshlanadi. */
const RED = 0.86

const at = (c: Ring, k: number, r = c.r): [number, number] => {
  const a = ((c.from + (c.to - c.from) * k) * Math.PI) / 180
  return [+(c.x + Math.cos(a) * r).toFixed(1), +(c.y - Math.sin(a) * r).toFixed(1)]
}
const arc = (c: Ring, from: number, to: number, r = c.r): string =>
  `M${at(c, from, r)}A${r} ${r} 0 ${Math.abs(c.to - c.from) * (to - from) > 180 ? 1 : 0} ${c.to < c.from ? 1 : 0} ${at(c, to, r)}`
const ticks = (c: Ring, count: number, inner: number): string =>
  Array.from({ length: count + 1 }, (_, i) => `M${at(c, i / count, c.r + 3)}L${at(c, i / count, inner)}`).join('')

/** Shkala oxiri: mashinaning eng yuqori tezligidan sal ko'proq, sonlar 5–8 ta bo'lsin. */
export function scaleOf(kmh: number): { max: number; step: number } {
  const step = [20, 40, 50, 60, 80, 100].find((s) => (kmh * 1.06) / s <= 8) ?? 100
  return { max: Math.ceil((kmh * 1.06) / step) * step, step }
}

/** O'zgarmaydigan yuza: korpus, chiziqlar, sonlar. Mashina almashganda qayta chiziladi. */
export function face(kmh: number): string {
  const { max, step } = scaleOf(kmh)
  const n = max / step
  const middle = (grow: number) => `<circle cx="${BIG.x}" cy="${BIG.y}" r="${BIG.r + 11 + grow}"/>`
  const body = (grow: number) => `${middle(grow)}<circle cx="${REVS.x}" cy="${REVS.y}" r="${44 + grow}"/><circle cx="${NITRO.x}" cy="${NITRO.y}" r="${44 + grow}"/><rect x="${20 - grow}" y="${96 - grow}" width="${260 + grow * 2}" height="${32 + grow * 2}" rx="12"/>`
  return `<clipPath id="dial-edge"><rect width="300" height="129"/></clipPath><g clip-path="url(#dial-edge)"><g class="rim">${body(1.5)}</g><g class="body">${body(0)}</g></g>
    <circle class="well" cx="${REVS.x}" cy="${REVS.y}" r="${REVS.r - 5}"/><circle class="well" cx="${NITRO.x}" cy="${NITRO.y}" r="${NITRO.r - 5}"/>
    <radialGradient id="dial-glow"><stop offset="0" stop-color="#7fe3ff" stop-opacity=".7"/><stop offset="1" stop-color="#7fe3ff" stop-opacity=".14"/></radialGradient><circle class="lit" cx="${NITRO.x}" cy="${NITRO.y}" r="44" fill="url(#dial-glow)"/>
    <path class="track" d="${arc(REVS, 0, 1)}"/><path class="track" d="${arc(NITRO, 0, 1)}"/><path class="hot" d="${arc(REVS, RED, 1, REVS.r + 5)}"/>
    <clipPath id="dial-floor"><rect width="300" height="127"/></clipPath><g clip-path="url(#dial-floor)"><g class="rim in">${middle(0)}</g><g class="middle">${middle(-1.5)}</g></g>
    <path class="track" d="${arc(BIG, 0, 1)}"/><path class="hot" d="${arc(BIG, kmh / max, 1, BIG.r + 5)}"/>
    <path class="minor" d="${ticks(BIG, n * 4, BIG.r - 4)}"/><path class="major" d="${ticks(BIG, n, BIG.r - 9)}"/>
    ${Array.from({ length: n + 1 }, (_, i) => { const [x, y] = at(BIG, i / n, BIG.r - 19); return `<text x="${x}" y="${y + 4}">${i * step}</text>` }).join('')}`
}

export const DIAL = `<div class="dash">
  <svg class="dial-face" viewBox="0 0 300 130" aria-hidden="true"></svg>
  <svg class="dial-arcs" viewBox="0 0 300 130" aria-hidden="true"><path class="kmh" pathLength="100" d="${arc(BIG, 0, 1)}"/><path class="rpm" pathLength="100" d="${arc(REVS, 0, 1)}"/><path class="nitro" pathLength="100" d="${arc(NITRO, 0, 1)}"/></svg>
  <i class="needle" aria-hidden="true"></i>
  <div class="now"><b data-t="speed">0</b><span>${t('km/soat')}</span></div>
  <em data-t="gear">1</em>
  <div class="bar" aria-label="${t('Nitro')}">${icon('flame')}<b data-t="nitro">100</b></div>
</div>`

export class Dial {
  private readonly arcs: Record<'kmh' | 'rpm' | 'nitro', SVGPathElement>
  private readonly needle: HTMLElement
  private readonly left: HTMLElement
  private readonly shown = { kmh: -1, rpm: -1, nitro: -1 }
  private max = 200
  private burning = false

  constructor(private readonly root: HTMLElement) {
    const path = (name: string) => root.querySelector<SVGPathElement>(`.${name}`)!
    this.arcs = { kmh: path('kmh'), rpm: path('rpm'), nitro: path('nitro') }
    this.needle = root.querySelector<HTMLElement>('.needle')!
    this.left = root.querySelector<HTMLElement>('.bar b')!
  }

  /** Shkala mashinaga moslanadi: shahar mashinasida 240, giperkarda 500. */
  car(kmh: number): void {
    this.max = scaleOf(kmh).max
    this.root.querySelector('.dial-face')!.innerHTML = face(kmh)
  }

  private fill(name: 'kmh' | 'rpm' | 'nitro', part: number): boolean {
    const k = Math.round(Math.min(1, Math.max(0, part)) * 250) / 250
    if (this.shown[name] === k) return false
    this.shown[name] = k
    this.arcs[name].style.strokeDashoffset = String(100 - k * 100)
    return true
  }

  /** boost — hozir qanchalik yonyapti, nitro — balonda qolgani. */
  update(kmh: number, revs: number, boost: number, nitro: number): void {
    if (this.fill('kmh', kmh / this.max)) this.needle.style.transform = `rotate(${(this.shown.kmh * (BIG.from - BIG.to) + 180 - BIG.from).toFixed(1)}deg)`
    if (this.fill('rpm', revs)) this.root.classList.toggle('redline', revs > RED)
    if (this.fill('nitro', nitro)) {
      this.root.classList.toggle('low', nitro < LOW)
      this.left.textContent = String(Math.round(nitro * 100))
    }
    const burning = boost > 0.05
    if (burning !== this.burning) this.root.classList.toggle('burning', (this.burning = burning))
  }
}
