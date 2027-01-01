/**
 * O'yindagi hamma o'zbekcha matn ro'yxati: `t()` ga berilganlar va mazmun fayllaridagi nomlar.
 * Lug'atda biror so'z yetishmasa, test aytadi: npx vitest run lang
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { parseAst } from 'rolldown/parseAst'
import { CARS, GROUPS, KITS, LADDERS, PROVING, ROUTES, TUNING, UPGRADES } from '@sr/content'
import { PHRASES } from '@sr/net'

const SRC = join(import.meta.dirname, '../apps/game/src')
/** Shu jadvallardagi matnlar ekranga t(o'zgaruvchi) orqali chiqadi. */
const TABLES = new Set(['TABS', 'TASK_NAME', 'SHELVES', 'NAMES', 'SLIDERS', 'END', 'WHY', 'PAL_WHY', 'STATE', 'QUALITY', 'HOURS', 'SPELL_NAMES', 'LENS_NAMES', 'AIRS', 'GAINS', 'MAP_WORD', 'PART_WORD'])
type Node = { type: string } & Record<string, unknown>
const isNode = (v: unknown): v is Node => !!v && typeof v === 'object' && typeof (v as Node).type === 'string'
const children = (n: Node): Node[] => Object.values(n).flat().filter(isNode)
const literal = (n: Node): string | null => (n.type === 'Literal' && typeof n.value === 'string' ? n.value : null)

/** t() ning birinchi qiymatidagi matnlar: shartning ikkala tomoni ham. */
function texts(n: Node, out: Set<string>): void {
  const text = literal(n)
  if (text) out.add(text)
  else if (n.type === 'ConditionalExpression') { texts(n.consequent as Node, out); texts(n.alternate as Node, out) }
  else if (n.type === 'ParenthesizedExpression') texts(n.expression as Node, out)
  else if (n.type === 'LogicalExpression' || n.type === 'BinaryExpression') { texts(n.left as Node, out); texts(n.right as Node, out) }
}
/** Jadvaldan faqat matnga o'xshaganlari: belgilar nomi va kalitlar emas. */
function inside(n: Node, out: Set<string>): void {
  const text = literal(n)
  if (text && /^\p{Lu}\D/u.test(text) && !/^M\d/.test(text)) out.add(text)
  for (const c of children(n)) inside(c, out)
}

export function gameWords(): Set<string> {
  const out = new Set<string>()
  for (const f of readdirSync(SRC, { recursive: true }) as string[]) {
    if (!f.endsWith('.ts') || /lang[\\/](ru|en|names)\.ts$/.test(f)) continue
    const walk = (n: Node): void => {
      if (n.type === 'CallExpression' && (n.callee as Node).name === 't') { const [first] = n.arguments as Node[]; if (first) texts(first, out) }
      if (n.type === 'VariableDeclarator' && TABLES.has((n.id as Node).name as string) && isNode(n.init)) inside(n.init, out)
      children(n).forEach(walk)
    }
    walk(parseAst(readFileSync(join(SRC, f), 'utf8'), { lang: 'ts' }) as unknown as Node)
  }
  for (const c of Object.values(CARS)) { out.add(c.about); out.add(c.kind) }
  for (const r of [...ROUTES, PROVING]) out.add(r.name)
  for (const u of UPGRADES) out.add(u.name)
  for (const [, name] of GROUPS) out.add(name)
  for (const s of TUNING) { out.add(s.name); out.add(s.stock); if (s.slot !== 'plate') for (const p of s.parts) out.add(p.name) }
  for (const k of KITS) out.add(k.name)
  for (const l of LADDERS) { out.add(l.goal); if (l.unit) out.add(l.unit) }
  for (const p of PHRASES) out.add(p)
  return out
}
