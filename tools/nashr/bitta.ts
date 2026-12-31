/** Yig'ilgan o'yindan internetsiz, ikki marta bosib ochiladigan bitta HTML fayl yasaydi. */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const TYPES: Record<string, string> = { wasm: 'application/wasm', bin: 'application/octet-stream', mp3: 'audio/mpeg', webp: 'image/webp', js: 'text/javascript', woff2: 'font/woff2', png: 'image/png' }

export function single(dir: string): string {
  const files = readdirSync(join(dir, 'assets'))
  const asset = (f: string) => readFileSync(join(dir, 'assets', f))
  const type = (f: string) => {
    const t = TYPES[f.split('.').pop()!]
    if (!t) throw new Error(`nomaʼlum fayl turi: ${f}`)
    return t
  }
  const known = (f: string) => { if (!files.includes(f)) throw new Error(`topilmadi: ${f}`); return f }
  const page = readFileSync(join(dir, 'index.html'), 'utf8')
  const entry = /src="\.\/assets\/([^"]+\.js)"/.exec(page)![1]
  const modules: Record<string, string> = {}
  const packed: Record<string, [string, string]> = {}
  let style = ''
  for (const name of files) {
    if (name.endsWith('.woff2')) continue // uslub ichiga qo'shiladi
    if (name.endsWith('.css')) style += asset(name).toString().replace(/url\(["']?\.\/([\w.-]+)["']?\)/g, (_, f: string) => `url(data:${type(f)};base64,${asset(f).toString('base64')})`)
    else if (name.endsWith('.js') && !name.startsWith('synth-worker-')) {
      // Xotiradagi modulda nisbiy yo'l yo'q: har modul importmap orqali topiladi.
      modules[`sr/${name}`] = asset(name).toString()
        .replace(/__vite__mapDeps\(\[[\d,]*\]\)/g, '[]')
        .replace(/new URL\(`([\w.-]+)`,import\.meta\.url\)\.href/g, (_, f: string) => `globalThis.srFiles[${JSON.stringify(known(f))}]`)
        .replace(/(["'`])\.\/([\w.-]+\.js)\1/g, (all, q: string, f: string) => (files.includes(f) ? `${q}sr/${f}${q}` : all))
    } else packed[name] = [type(name), asset(name).toString('base64')]
  }
  const data = JSON.stringify({ modules, packed, entry: `sr/${entry}` }).replaceAll('<', '\\u003c')
  const body = page.split('<body>')[1].split('</body>')[0]
  const title = /<title>(.*?)<\/title>/.exec(page)![1]
  return `<!doctype html>
<html lang="uz"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover,user-scalable=no"><title>${title}</title>
<link rel="icon" href="data:image/png;base64,${readFileSync(join(dir, 'favicon.png')).toString('base64')}"><style>${style}</style></head><body>${body}
<script type="application/json" id="bundle">${data}</script>
<script>{
  const box = document.getElementById('bundle'), { modules, packed, entry } = JSON.parse(box.textContent)
  box.remove()
  const files = globalThis.srFiles = {}
  for (const [name, [type, text]] of Object.entries(packed)) files[name] = URL.createObjectURL(new Blob([Uint8Array.from(atob(text), (c) => c.charCodeAt(0))], { type }))
  const imports = {}
  for (const [name, code] of Object.entries(modules)) imports[name] = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }))
  const add = (type, text) => document.head.append(Object.assign(document.createElement('script'), { type, textContent: text }))
  add('importmap', JSON.stringify({ imports }))
  add('module', 'import(' + JSON.stringify(entry) + ').catch((e) => { console.error(e); document.getElementById("boot").textContent = "Chrome yoki Edge brauzerining yangi versiyasida oching." })')
}</script></body></html>`
}
