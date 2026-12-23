/**
 * To'qnashuv shakllari: ko'rinadigan kuzovning yon soyasidan qavariq ko'pburchak.
 * Ishga tushirish: npm run hulls  (packages/content/src/hulls.ts ga yangi mashinalarni qo'shadi)
 * Eski mashinalarning shakli o'zgarmaydi: o'zgarsa fizika ham o'zgarib, saqlangan rekord va arvohlar eskiradi.
 * Bittasini ataylab qayta hisoblash: npm run hulls -- sedan
 */
import { writeFileSync } from 'node:fs'
import { CARS, type CarKey } from '../packages/content/src/cars.ts'
import { HULLS } from '../packages/content/src/hulls.ts'
import { buildBody, lofts } from '../apps/game/src/car/body.ts'
import { SHAPES } from '../apps/game/src/car/shapes.ts'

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
  return p.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100])
}

export function hullOf(key: CarKey): { hull: P[]; cabin: P[] } {
  const shape = SHAPES[key]
  const s = buildBody(shape, lofts(shape), 0.5)
  // Past mashina har notekislikka osilib qolmasin: pastki chegara yerdan kamida 16 sm.
  const floor = Math.max(-CARS[key].wheel.radius + 0.16, -0.24)
  const side = (list: number[][]): P[] => list.map((p) => [p[0], Math.max(p[1], floor)])
  const shoulder = Math.max(...s.body.p.map((p) => p[1]))
  return {
    hull: simplify(convex(side([...s.body.p, ...(s.lower?.p ?? [])])), 10),
    cabin: simplify(convex(side([...s.cabin.p, ...s.windows.flatMap((w) => w.patch.p)]).filter((p) => p[1] > shoulder - 0.08)), 7),
  }
}

if (process.argv[1]?.endsWith('hulls.ts')) {
  const keys = (Object.keys(CARS) as CarKey[]).filter((k) => k !== 'cityCoupe')
  const rows = keys.map((k) => {
    const h = !HULLS[k] || process.argv.includes(k) ? hullOf(k) : HULLS[k]
    return `  ${k}: {\n    hull: ${JSON.stringify(h.hull)},\n    cabin: ${JSON.stringify(h.cabin)},\n  },`
  })
  writeFileSync(new URL('../packages/content/src/hulls.ts', import.meta.url),
    `// tools/hulls.ts yozgan: qo'lda o'zgartirmang, "npm run hulls" ni ishga tushiring.\ntype P = [number, number][]\nexport const HULLS: Record<string, { hull: P; cabin: P }> = {\n${rows.join('\n')}\n}\n`)
  console.log(rows.join('\n'))
}
