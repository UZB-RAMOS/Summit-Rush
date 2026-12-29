import { NEONS, PAINTS, RIMS, TINTS, type Part, type Slot, type Style, type Tone, type Wheels, type Stripe } from '@sr/content'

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
    if (style === 'facet') return `M${polar(2, a)}L${polar(6, a - 0.36)}L${polar(9, a)}L${polar(6, a + 0.36)}Z`
    if (style === 'star') return `M${polar(2, a)}L${polar(9, a - 0.17)}L${polar(9, a + 0.17)}Z`
    return `M${polar(6.4, a)}L${polar(6.5, a)}`
  }).join('')
  const thick = { fork: 1.3, twin: 1, mesh: 0.8, blade: 1.3, turbine: 2.6, star: 1.2, disc: 3, facet: 1.1 }[style]
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" stroke-width="1.6"/><path d="${lines}" stroke-width="${thick}"/></svg>`
}

/** Mashina dumi yon tomondan, ustida tanlangan qanot. */
const TAILS: Record<string, string> = {
  '': 'M22 9c-4 0-6 4-10 4.500L4 14v6h18', yoq: 'M22 9c-4 0-6 4-10 4.500L4 14v6h18',
  lab: 'M22 9c-4 0-6 4-10 4.500L6 14l-3-1v7h19', dum: 'M22 9c-4 0-6 4-10 4.500L7 13 2 10l1 10h19',
  qanot: 'M22 10c-4 0-6 4-10 4.500L4 15v5h18M7 14.500V10M2 9.500l9 .5', baland: 'M22 11c-4 0-6 3.500-10 4L4 15.500V20h18M8 15c1-3 0-7-2-8.500M1.500 5l10 1.500',
}

const X = 'M3 4l5 5M8 4l-5 5'
const NOSE = 'M2 8c6 0 9 3 15 4.500L21 15v4H2'
const HOOD = 'M6 4h12l3.500 16h-19z'
const SILL = 'M1 7h22M1 14.500h2a4 4 0 0 1 4 3.500h10a4 4 0 0 1 4-3.500h2'
const ARCH = 'M12 13.500a4.500 4.500 0 1 0 .01 0z'
const CABIN = 'M1 20c4 0 4-9 8-9h5c4 0 5 6 9 7'
const TAIL = 'M22 6c-6 0-9 2-14 3L4 10.500V18h18'
const BUMPER = 'M2 5h20v8H2z'
const CAR = 'M2 14c3-1 3-5 7-5h5c3 0 4 3 8 5M5 16.500a2 2 0 1 0 .01 0zM18 16.500a2 2 0 1 0 .01 0z'
/** Kuzov detallarining chizmasi: zavod holati ('') ustiga tanlangan qism qo'shiladi. */
const DRAWN: Partial<Record<Slot, Record<string, string>>> = {
  front: { '': NOSE, yoq: NOSE + X, lab: NOSE + 'M11 21.500h12.500', poyga: NOSE + 'M9 21.500h14.500M15 15l5 1.500M15 17.500l5 1M22.500 21.500V18', temir: 'M2 8c6 0 9 3 13 4.500V19H2M19 8v12M16 11.500h3M16 18h5v-4h-5' },
  hood: { '': HOOD, karbon: HOOD + 'M6 9l5-5M4.500 15L16 4M4 20L19 6M9 20L20 10M15 20l6-6', panjara: HOOD + 'M7 9h3.500M6.500 12h4M6 15h4M13.500 9H17M13.500 12h4M14 15h4', havo: HOOD + 'M9 9h6l1.500 7h-9zM8.500 13h7', motor: HOOD + 'M8 8h8v7H8zM10.700 8v7M13.300 8v7M6.500 17.500h11' },
  skirts: { '': SILL, yoq: SILL + 'M9 10l6 6M15 10l-6 6', lab: SILL + 'M5 21h14', poyga: SILL + 'M5 21h14M6 21l1-6 5 6', quvur: SILL + 'M4 22h16M8 18v4M16 18v4' },
  arches: { '': ARCH + 'M4 18a8 8 0 0 1 16 0', himoya: ARCH + 'M4 18a8 8 0 0 1 16 0M2 18a10 10 0 0 1 20 0', keng: ARCH + 'M5 18a7 7 0 0 1 14 0h4a11 11 0 0 0-22 0zM4 12v.01M8 8.700v.01M16 8.700v.01M20 12v.01', rangli: ARCH + 'M5 18a7 7 0 0 1 14 0h4a11 11 0 0 0-22 0z' },
  roof: { '': CABIN, yoq: CABIN + X, chiroq: CABIN + 'M8 6h9v2.500H8zM11 6v2.500M14 6v2.500', havo: CABIN + 'M8 10.500l5-4h2v4', quti: CABIN + 'M7 8.500V6c0-1.500 1-2 2-2h5l4 4.500z', yuk: CABIN + 'M6 9h12M7 9V4h4.500v5M12.500 9V6h4.500v3', bayroq: CABIN + 'M9 11V2h7v4.500H9', taksi: CABIN + 'M8 9V4.500h8V9zM10.500 6.800h3' },
  rear: { '': TAIL, yoq: TAIL + 'M13 1l4 4M17 1l-4 4', diffuzor: TAIL + 'M2 20.500h11M4 18v2.500', poyga: TAIL + 'M1 21.500h13M5 18l-3 3.500M9 18l-3 3.500M13 18l-3 3.500', loy: TAIL + 'M14 18v5h2.500v-5' },
  exhaust: { '': BUMPER + 'M5.500 15a2 2 0 1 0 .01 0z', markaz: BUMPER + 'M9.500 15a2 2 0 1 0 .01 0zM14.500 15a2 2 0 1 0 .01 0z', tort: BUMPER + 'M4 15a1.700 1.700 0 1 0 .01 0zM8.200 15a1.700 1.700 0 1 0 .01 0zM15.800 15a1.700 1.700 0 1 0 .01 0zM20 15a1.700 1.700 0 1 0 .01 0z', yirik: BUMPER + 'M6 14.500a3.300 3.300 0 1 0 .01 0zM18 14.500a3.300 3.300 0 1 0 .01 0z', yon: SILL + 'M20 21.500H7l-3-1.500', tik: 'M2 14h20v6H2zM6.500 14V6L4 3.500M17.500 14V6L15 3.500M4.500 8.500h4M15.500 8.500h4' },
  stance: { '': CAR, past: CAR + 'M12 1v5M10 4l2 2 2-2', yer: CAR + 'M8 1v5M6 4l2 2 2-2M16 1v5M14 4l2 2 2-2', baland: CAR + 'M12 6V1M10 3l2-2 2 2', keng: 'M7 6h10v9H7zM4 11v9M20 11v9M1 15.500h2M21 15.500h2M7 13H4M17 13h3' },
  helmet: { doppi: 'M4 17V10c5-3.500 11-3.500 16 0v7zM4 14.500h16M7 12.500c0-2 2.500-2 2.500 0M14.500 12.500c0-2 2.500-2 2.500 0' },
}
const drawing = (path: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`

/** Balon: tashqi halqa — rezina, ichkarisi — disk o'lchami. */
const TYRE: Record<string, string> = {
  '': '<circle cx="12" cy="12" r="8.6" stroke-width="4.500" stroke="#6b7078"/>',
  silliq: '<circle cx="12" cy="12" r="8.6" stroke-width="5" stroke="#6b7078"/><circle cx="12" cy="12" r="8.6" stroke="#f0c018" stroke-width="1.2"/>',
  dala: '<circle cx="12" cy="12" r="8" stroke-width="4" stroke="#6b7078"/><circle cx="12" cy="12" r="10.600" stroke-width="2.400" stroke="#8d9299" stroke-dasharray="2.2 2"/>',
  oq: '<circle cx="12" cy="12" r="8.6" stroke-width="5" stroke="#6b7078"/><circle cx="12" cy="12" r="7.900" stroke-width="2.200" stroke="#f1efe8"/>',
  qizil: '<circle cx="12" cy="12" r="8.6" stroke-width="5" stroke="#6b7078"/><circle cx="12" cy="12" r="8.4" stroke-width="1.200" stroke="#e8303a"/>',
  yozuv: '<circle cx="12" cy="12" r="8.6" stroke-width="5" stroke="#6b7078"/><circle cx="12" cy="12" r="8.500" stroke-width="2.200" stroke="#f1efe8" stroke-dasharray="1.500 0.900 1.500 0.900 1.500 5.700"/>',
}

/** Naqsh namunasi: kapotga tepadan qaragandek kvadrat. */
const SWATCH: Record<string, string> = {
  poyga: 'linear-gradient(90deg, #4c535c 32%, #f0f1f2 32% 45%, #4c535c 45% 55%, #f0f1f2 55% 68%, #4c535c 68%)',
  yakka: 'linear-gradient(90deg, #4c535c 54%, #f0f1f2 54% 78%, #4c535c 78%)',
  yon: 'linear-gradient(#4c535c 40%, #f0f1f2 40% 56%, #4c535c 56% 62%, #f0f1f2 62% 67%, #4c535c 67%)',
  raqam: 'radial-gradient(circle, #111215 0 22%, #f0f1f2 24% 52%, #4c535c 55%)',
  shaxmat: 'repeating-conic-gradient(#f0f1f2 0 25%, #4c535c 0 50%) 0 0 / 10px 10px',
  tog: 'linear-gradient(135deg, #4c535c 50%, #f0f1f2 50%) 0 100% / 50% 60% no-repeat, linear-gradient(225deg, #4c535c 50%, #f0f1f2 50%) 100% 100% / 50% 60% no-repeat, #4c535c',
  olov: 'linear-gradient(90deg, #4c535c 18%, #d8200c 40%, #ff8a14 65%, #ffd23c)',
  adras: 'radial-gradient(ellipse 34% 46%, #14305c 0 18%, #efac1e 20% 40%, #b3152c 42% 66%, #14305c 68% 96%, #f4ead4 100%)',
  qirra: 'conic-gradient(from 20deg at 38% 42%, #fff 0 14%, #1d55c8 0 31%, #0a1c44 0 47%, #7fb4ff 0 66%, #1d55c8 0 82%, #cfe4ff 0)',
  suzani: 'radial-gradient(circle, #e9a820 0 9%, #b3152c 10% 22%, #f3e7cf 23% 30%, #1d3f7a 31% 44%, #f3e7cf 45% 54%, #8f1024 55% 68%, #4c535c 70%)',
  yulduz: 'radial-gradient(circle at 24% 30%, #fff 0 5%, transparent 8%), radial-gradient(circle at 70% 24%, #fff 0 3%, transparent 6%), radial-gradient(circle at 56% 70%, #fff 0 6%, transparent 9%), radial-gradient(circle at 86% 78%, #bfe9ff 0 4%, transparent 7%), linear-gradient(120deg, #24107a, #b02fa8 55%, #1590c8)',
}

/** Mavsum naqshi: turiga mos shakl, o'z ranglarida. */
function seasonSwatch({ art, tones }: Stripe): string {
  const [a, b, c] = tones!.map(hex)
  const spots = (size: number, one: string, two: string) => `radial-gradient(circle, ${one} 0 22%, transparent 25%) 0 0 / ${size}px ${size}px, radial-gradient(circle, ${two} 0 16%, transparent 19%) ${size / 2}px ${size / 2}px / ${size}px ${size}px, ${a}`
  switch (art!) {
    case 'snow': return `repeating-conic-gradient(from 25deg, ${c} 0 5%, ${a} 0 16.667%)`
    case 'claw': return `repeating-linear-gradient(102deg, ${a} 0 5px, ${b} 6px 9px, ${a} 10px 12px)`
    case 'bloom': return spots(13, b, c)
    case 'bolt': return `linear-gradient(115deg, ${a} 40%, ${b} 41% 46%, ${c} 47% 50%, ${b} 51% 56%, ${a} 57%)`
    case 'wave': return `repeating-radial-gradient(ellipse at 50% 130%, ${a} 0 4px, ${b} 5px 7px, ${c} 8px 9px)`
    case 'scale': return `radial-gradient(circle at 0 50%, ${b} 0 52%, ${a} 60%) 0 0 / 9px 9px`
    case 'comet': return `linear-gradient(150deg, ${a} 34%, ${b} 46%, ${c} 50%, ${a} 53%)`
    case 'weave': return `repeating-conic-gradient(from 45deg, ${b} 0 25%, ${a} 0 50%) 0 0 / 11px 11px`
    case 'leaf': return spots(11, b, '#c4381a')
  }
}

const dot = (background: string, cls = '') => `<i class="dot ${cls}" style="background:${background}"></i>`

/** Tasodifiy ko'rinish: soqqa. */
export const DICE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5h14v14H5zM8.500 8.500v.01M15.500 8.500v.01M12 12v.01M8.500 15.500v.01M15.500 15.500v.01"/></svg>'

/** Tayyor to'plam: bo'yoq, ustida naqshi va disk rangi. */
export function kitSample({ paint, stripe, rim, neon }: Partial<Style>): string {
  const tone = (list: Tone[], id = '') => hex(list.find((t) => t.id === id)?.color ?? 0x8d9299)
  const rare = stripe && ({ qirra: '#fff, #1d55c8, #0a1c44, #7fb4ff', suzani: '#15161a, #d99a2b, #15161a, #d99a2b, #15161a', yulduz: '#24107a, #e03cbe, #fff, #28beff' } as Record<string, string>)[stripe]
  const band = rare || stripe === 'adras' ? rare || '#f4ead4, #b3152c, #efac1e, #14305c' : stripe === 'olov' ? '#d8200c, #ff8a14, #ffd23c' : stripe ? '#c4121c, #c4121c' : ''
  return `<i class="kit" style="background:${band ? `linear-gradient(90deg, ${band}) 50% 62% / 100% 26% no-repeat, ` : ''}${tone(PAINTS, paint)};--rim:${tone(RIMS, rim)};--glow:${neon ? tone(NEONS, neon) : 'transparent'}"></i>`
}

/** Tuning ro'yxatidagi namuna. */
export function sample(slot: Slot, part: Part | null, stock: string): string {
  const drawn = DRAWN[slot]?.[part?.id ?? '']
  if (drawn) return drawing(drawn)
  if (slot === 'wheels') return part ? wheel(part as Wheels) : '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.2" stroke-width="1.6"/><path d="M8 12.500l3 3 5-6"/></svg>'
  if (slot === 'size') return `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.6" stroke="#6b7078"/><circle cx="12" cy="12" r="${({ kichik: 5, katta: 8, ulkan: 9.2 } as Record<string, number>)[part?.id ?? ''] ?? 6.8}"/><path d="M12 12v.01"/></svg>`
  if (slot === 'tyre') return `<svg viewBox="0 0 24 24" aria-hidden="true">${TYRE[part?.id ?? '']}</svg>`
  if (slot === 'spoiler') return `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${TAILS[part?.id ?? '']}"/>${part?.id === 'yoq' ? '<path d="M3 4l6 6M9 4l-6 6"/>' : part ? '' : '<path d="M3 7l2.500 2.500L10 4"/>'}</svg>`
  if (slot === 'stripe') return part ? `<i class="swatch" style="background:${SWATCH[part.id] ?? seasonSwatch(part as Stripe)}"></i>` : '<i class="swatch" style="background:#4c535c"></i>'
  if (slot === 'plate') return `<i class="tag${part?.gems ? ' rare' : ''}">${part?.name ?? ''}</i>`
  if (!part) return ['neon', 'smoke'].includes(slot) ? dot('none', 'empty') : dot(slot === 'tint' ? '#0a0b0d' : slot === 'ink' ? 'linear-gradient(135deg, #f0f1f2 50%, #121316 50%)' : slot === 'helmet' ? '#ff8a14' : stock)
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
  const { to } = part as Tone
  if (slot === 'smoke') return dot(`radial-gradient(circle at 40% 45%, ${color}, ${to === undefined ? '' : `${hex(to)} 45%, `}transparent 72%)`, 'puff')
  return slot === 'neon' || slot === 'lamps' ? `<i class="dot lit" style="background:${to === undefined ? color : `linear-gradient(90deg, ${color}, ${hex(to)}, ${color})`};--glow:${color}"></i>` : dot(color, slot === 'rim' ? 'metal' : 'gloss')
}
