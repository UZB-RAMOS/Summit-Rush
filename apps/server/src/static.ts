import { existsSync, readFileSync, statSync } from 'node:fs'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { extname, join, normalize, sep } from 'node:path'
import { gzipSync } from 'node:zlib'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.webmanifest': 'application/manifest+json; charset=utf-8', '.json': 'application/json; charset=utf-8', '.woff2': 'font/woff2', '.wasm': 'application/wasm', '.mp4': 'video/mp4', '.xml': 'application/xml', '.txt': 'text/plain; charset=utf-8',
}
const PACKED = new Set(['.html', '.js', '.css', '.svg', '.wasm', '.xml', '.txt'])

/** `_headers` fayli (Cloudflare Pages shakli): yo'l qatori va uning ostida ikki bo'shliq bilan sarlavhalar. */
function readRules(root: string): { test: RegExp; headers: [string, string][] }[] {
  const rules: { test: RegExp; headers: [string, string][] }[] = []
  for (const line of readFileSync(join(root, '_headers'), 'utf8').split(/\r?\n/)) {
    if (/^\S/.test(line)) rules.push({ test: new RegExp(`^${line.trim().split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`), headers: [] })
    else if (line.trim()) {
      const at = line.indexOf(':')
      rules.at(-1)!.headers.push([line.slice(0, at).trim(), line.slice(at + 1).trim()])
    }
  }
  return rules
}

/** Yig'ilgan saytni beradi: sarlavhalar, gzip, video bo'laklari, 404 sahifa. */
export function serveSite(root: string): (req: IncomingMessage, res: ServerResponse) => void {
  const rules = readRules(root)
  const zipped = new Map<string, { at: number; body: Buffer }>()
  return (req, res) => {
    let path: string
    try { path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname) } catch { res.writeHead(400).end(); return }
    if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, { Allow: 'GET, HEAD' }).end(); return }
    let file = normalize(join(root, path))
    if (path.includes('\0') || (file !== root && !file.startsWith(root + sep))) { res.writeHead(403).end(); return }
    if (existsSync(file) && statSync(file).isDirectory()) {
      if (!path.endsWith('/')) { res.writeHead(308, { Location: `${path}/` }).end(); return }
      file = join(file, 'index.html')
    }
    const found = existsSync(file) && !file.endsWith('_headers')
    if (!found) file = join(root, '404.html')
    const type = extname(file)
    for (const rule of rules) if (rule.test.test(path)) for (const [name, value] of rule.headers) res.setHeader(name, value)
    res.setHeader('Content-Type', TYPES[type] ?? 'application/octet-stream')
    if (!res.hasHeader('Cache-Control')) res.setHeader('Cache-Control', 'no-cache')

    if (PACKED.has(type) && /\bgzip\b/.test(String(req.headers['accept-encoding']))) {
      const at = statSync(file).mtimeMs
      let zip = zipped.get(file)
      if (zip?.at !== at) zipped.set(file, (zip = { at, body: gzipSync(readFileSync(file)) }))
      res.writeHead(found ? 200 : 404, { 'Content-Encoding': 'gzip', 'Content-Length': zip!.body.length }).end(req.method === 'HEAD' ? undefined : zip!.body)
      return
    }
    const body = readFileSync(file)
    // Video uchun brauzer faylni bo'lak-bo'lak so'raydi.
    const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
    if (found && range && Number(range[1]) < body.length) {
      const [from, to] = [Number(range[1]), Math.min(range[2] ? Number(range[2]) : Infinity, body.length - 1)]
      res.writeHead(206, { 'Content-Range': `bytes ${from}-${to}/${body.length}`, 'Content-Length': to - from + 1 }).end(body.subarray(from, to + 1))
      return
    }
    res.writeHead(found ? 200 : 404, { 'Accept-Ranges': 'bytes', 'Content-Length': body.length }).end(req.method === 'HEAD' ? undefined : body)
  }
}
