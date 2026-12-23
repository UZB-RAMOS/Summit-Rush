import { PAINTS, TINTS, type Part, type Slot, type Tone, type Wheels } from '@sr/content'

const hex = (n: number) => '#' + n.toString(16).padStart(6, '0')
const polar = (r: number, a: number) => `${(12 + Math.cos(a) * r).toFixed(1)} ${(12 + Math.sin(a) * r).toFixed(1)}`

/** Disk naqshining kichik chizmasi: kegaylar soni va turi haqiqiysiniki. */
function wheel({ style, count }: Wheels): string {
  const step = (Math.PI * 2) / count
  const lines = Array.from({ length: count }, (_, i) => {
    const a = i * step - Math.PI / 2
    if (style === 'fork') return `M${polar(2, a)}L${polar(5.5, a)}L${polar(9, a - 0.2)}M${polar(5.5, a)}L${polar(9, a + 0.2)}`
    if (style === 'twin') return `M${polar(2, a - 0.3)}L${polar(9, a - 0.13)}M${polar(2, a + 0.3)}L${polar(9, a + 0.13)}`
    if (style === 'mesh') return `M${polar(2, a)}L${polar(9, a + 0.3)}M${polar(2, a)}L${polar(9, a - 0.3)}`
    if (style === 'blade' || style === 'turbine') return `M${polar(2, a)}L${polar(9, a + 0.35)}`
    if (style === 'star') return `M${polar(2, a)}L${polar(9, a - 0.17)}L${polar(9, a + 0.17)}Z`
    return `M${polar(6.4, a)}L${polar(6.5, a)}`
  }).join('')
  const thick = { fork: 1.3, twin: 1, mesh: 0.8, blade: 1.3, turbine: 2.6, star: 1.2, disc: 3 }[style]
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" stroke-width="1.6"/><path d="${lines}" stroke-width="${thick}"/></svg>`
}

/** Mashina dumi yon tomondan, ustida tanlangan qanot. */
const TAILS: Record<string, string> = {
  '': 'M22 9c-4 0-6 4-10 4.500L4 14v6h18', yoq: 'M22 9c-4 0-6 4-10 4.500L4 14v6h18',
  lab: 'M22 9c-4 0-6 4-10 4.500L6 14l-3-1v7h19', dum: 'M22 9c-4 0-6 4-10 4.500L7 13 2 10l1 10h19',
  qanot: 'M22 10c-4 0-6 4-10 4.500L4 15v5h18M7 14.500V10M2 9.500l9 .5', baland: 'M22 11c-4 0-6 3.500-10 4L4 15.500V20h18M8 15c1-3 0-7-2-8.500M1.500 5l10 1.500',
}

const dot = (background: string, cls = '') => `<i class="dot ${cls}" style="background:${background}"></i>`

/** Tuning ro'yxatidagi namuna. */
export function sample(slot: Slot, part: Part | null, stock: string): string {
  if (slot === 'wheels') return part ? wheel(part as Wheels) : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" stroke-width="1.6"/><path d="M8 12.500l3 3 5-6"/></svg>'
  if (slot === 'spoiler') return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TAILS[part?.id ?? '']}"/>${part?.id === 'yoq' ? '<path d="M3 4l6 6M9 4l-6 6"/>' : part ? '' : '<path d="M3 7l2.500 2.500L10 4"/>'}</svg>`
  if (!part) return slot === 'neon' ? dot('none', 'empty') : dot(slot === 'tint' ? '#0a0b0d' : stock)
  if (slot === 'paint') {
    const p = PAINTS.find((x) => x.id === part.id)!
    return p.shift === undefined ? dot(hex(p.color), p.finish) : dot(`linear-gradient(130deg, ${hex(p.color)} 35%, ${hex(p.shift)} 80%)`, 'metal')
  }
  if (slot === 'tint') {
    const t = TINTS.find((x) => x.id === part.id)!
    return dot(t.mirror ? `linear-gradient(150deg, ${hex(t.color)} 30%, color-mix(in srgb, ${hex(t.color)} 45%, white) 52%, ${hex(t.color)} 74%)` : `rgb(20 22 26 / ${t.opacity})`, 'pane')
  }
  if (part.id === 'kamalak') return dot('conic-gradient(#f33, #fc3, #3f6, #3cf, #83f, #f3a, #f33)')
  const color = hex((part as Tone).color)
  return slot === 'neon' || slot === 'lamps' ? `<i class="dot lit" style="background:${color};--glow:${color}"></i>` : dot(color, slot === 'rim' ? 'metal' : 'gloss')
}
