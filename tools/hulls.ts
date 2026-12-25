/**
 * To'qnashuv shakllari: Blender'da yasalgan kuzovning yon soyasidan qavariq ko'pburchak.
 * Ishga tushirish: npm run hulls  (packages/content/src/hulls.ts ga yangi mashinalarni qo'shadi)
 * Eski mashinalarning shakli o'zgarmaydi: o'zgarsa fizika ham o'zgarib, saqlangan rekord va arvohlar eskiradi.
 * Bittasini ataylab qayta hisoblash: npm run hulls -- sedan
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { CARS, type CarKey } from '../packages/content/src/cars.ts'
import { HULLS } from '../packages/content/src/hulls.ts'
import { decode, type Part } from '../apps/game/src/car/decode.ts'
import type { Meta } from '../apps/game/src/car/fit.ts'

type P = [number, number]

function convex(points: P[]): P[] {
  const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turn = (o: P, a: P, b: P) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const half = (list: P[]) => {
    const h: P[] = []
    for (const p of list) {
      while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], p) <= 0) h.pop()
      h.push(p)
    }
    return h.slice(0, -1)
  }
  return [...half(s), ...half(s.reverse())]
}

/** Eng kam yuza yo'qotadigan nuqtani olib tashlab, soddalashtiradi. */
function simplify(points: P[], max: number): P[] {
  const p = [...points]
  while (p.length > max) {
    let best = 0
    let least = Infinity
    // Eng chetki nuqtalar (tumshuq, dum, tom) hech qachon olib tashlanmaydi.
    const keep = [Math.min(...p.map((q) => q[0])), Math.max(...p.map((q) => q[0]))]
    const top = Math.max(...p.map((q) => q[1]))
    for (let i = 0; i < p.length; i++) {
      if (keep.includes(p[i][0]) || p[i][1] === top) continue
      const [a, b, c] = [p[(i + p.length - 1) % p.length], p[i], p[(i + 1) % p.length]]
      const area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]))
      if (area < least) { least = area; best = i }
    }
    p.splice(best, 1)
  }
  const round: P[] = p.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100])
  // Yaxlitlangach ustma-ust tushgan nuqtalar kerak emas.
  return round.filter(([x, y], i) => { const [a, b] = round[(i || round.length) - 1]; return x !== a || y !== b })
}

const file = (key: CarKey, kind: string) => new URL(`../apps/game/src/assets/models/${key}.${kind}`, import.meta.url)
export const metaOf = (key: CarKey): Meta => JSON.parse(readFileSync(file(key, 'json'), 'utf8'))
export const partsOf = (key: CarKey): Promise<Part[]> => decode(new Uint8Array(readFileSync(file(key, 'bin'))).buffer)

/** Yon soya: har santimetrda past va baland chegara. lod — kuzovning o'zi, body — hamma qismlari bilan. */
export async function silhouette(key: CarKey, group: 'lod' | 'body' = 'lod'): Promise<{ x: number; low: number; high: number }[]> {
  const rows = new Map<number, P>()
  for (const { pos, index } of (await partsOf(key)).filter((q) => q.group === group))
    for (let i = 0; i < index.length; i += 3)
      for (let e = 0; e < 3; e++) {
        const [a, b] = [index[i + e] * 3, index[i + ((e + 1) % 3)] * 3]
        const [from, to] = pos[a] < pos[b] ? [a, b] : [b, a]
        for (let n = Math.ceil(pos[from] * 100); n <= pos[to] * 100; n++) {
          const y = pos[from + 1] + (pos[to + 1] - pos[from + 1]) * ((n / 100 - pos[from]) / (pos[to] - pos[from] || 1))
          const row = rows.get(n)
          if (row) { row[0] = Math.min(row[0], y); row[1] = Math.max(row[1], y) } else rows.set(n, [y, y])
        }
      }
  return [...rows].sort((p, q) => p[0] - q[0]).map(([n, [low, high]]) => ({ x: n / 100, low, high }))
}

export async function hullOf(key: CarKey): Promise<{ hull: P[]; cabin: P[] }> {
  const body = await silhouette(key)
  // Pastki chegarani to'liq modeldan olamiz: uzoqdagi nusxada zinapoya va tagidagi plita yo'q (loy to'sgichlari hisobga kirmaydi).
  const under = new Map((await silhouette(key, 'body')).filter((s) => Math.abs(s.x) < 0.6).map((s) => [s.x, s.low]))
  // Past mashina har notekislikka osilib qolmasin: pastki chegara yerdan kamida 16 sm.
  const floor = Math.max(-CARS[key].wheel.radius + 0.16, -0.24)
  const { screen, deck, roof } = metaOf(key)
  // Tomi dumigacha cho'zilganlarda kabina ham dumigacha, boshqalarda old oynadan orqa oynagacha.
  const boxy = roof.x[0] < body[0].x + 0.62
  const shoulder = (boxy ? screen[1] : Math.max(screen[1], deck[2], deck[5])) + 0.02
  const rear = boxy ? -9 : roof.x[0] - 0.75
  const hull = body.flatMap(({ x, low, high }): P[] => [[x, Math.max(Math.min(low, under.get(x) ?? low), floor)], [x, Math.min(high, shoulder)]])
  const cabin = body.filter((s) => s.high > shoulder - 0.05 && s.x > rear && s.x < screen[0] + 0.06).flatMap(({ x, high }): P[] => [[x, shoulder - 0.05], [x, high]])
  return { hull: simplify(convex(hull), 12), cabin: simplify(convex(cabin), 8) }
}

if (process.argv[1]?.endsWith('hulls.ts')) {
  const keys = Object.keys(CARS) as CarKey[]
  const rows = await Promise.all(keys.map(async (k) => {
    const h = !HULLS[k] || process.argv.includes(k) ? await hullOf(k) : HULLS[k]
    return `  ${k}: {\n    hull: ${JSON.stringify(h.hull)},\n    cabin: ${JSON.stringify(h.cabin)},\n  },`
  }))
  writeFileSync(new URL('../packages/content/src/hulls.ts', import.meta.url),
    `// tools/hulls.ts yozgan: qo'lda o'zgartirmang, "npm run hulls" ni ishga tushiring.\ntype P = [number, number][]\nexport const HULLS: Record<string, { hull: P; cabin: P }> = {\n${rows.join('\n')}\n}\n`)
  console.log(rows.join('\n'))
}
