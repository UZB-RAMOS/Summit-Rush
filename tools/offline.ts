import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import type { Plugin } from 'vite'

/** Internetsiz o'ynash uchun yuklab olinadigan narsalar ro'yxati (files.json) va xizmatchi (sw.js). Brauzerdagi qismi: apps/game/src/offline.ts */
const WORKER = `// Yuklab olingan o'yin internetsiz ham ochiladi. Bu fayl yig'ishda yoziladi: tools/offline.ts
const HOME = new URL('./', self.registration.scope).href
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
const saved = (key) => caches.open('game').then((c) => c.match(key))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || !url.href.startsWith(HOME) || url.pathname.endsWith('/files.json')) return
  if (e.request.mode === 'navigate') {
    // Avval yangi nusxa so'raladi; internet yo'q yoki juda sekin bo'lsa, yuklab olingani ochiladi.
    e.respondWith(saved(HOME).then((old) => {
      const fresh = fetch(e.request)
      if (!old) return fresh
      fresh.catch(() => {})
      return Promise.race([fresh.then((r) => (r.ok ? r : old)), new Promise((r) => setTimeout(r, 4000, old))]).catch(() => old)
    }))
    return
  }
  // Nomida muhri bor fayllar o'zgarmaydi: xotirada bo'lsa, internet umuman kerak emas.
  e.respondWith(saved(url.origin + url.pathname).then((old) => old || fetch(e.request)))
})
`

export function offline(): Plugin {
  let out = ''
  return {
    name: 'offline',
    apply: 'build',
    configResolved(config) { out = join(config.root, config.build.outDir) },
    writeBundle: {
      order: 'post',
      sequential: true,
      handler() {
        const files = readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name))
          .map((f) => ({ name: relative(out, f).replaceAll('\\', '/'), body: readFileSync(f) })).filter((f) => !['sw.js', 'files.json'].includes(f.name))
          // Sahifaning o'zi oxirida: u saqlangan bo'lsa, qolgan hamma narsa ham joyida.
          .sort((a, b) => +(a.name === 'index.html') - +(b.name === 'index.html') || (a.name < b.name ? -1 : 1))
        const hash = createHash('sha256')
        for (const f of files) hash.update(f.name).update(f.body)
        writeFileSync(join(out, 'files.json'), JSON.stringify({ version: hash.digest('hex').slice(0, 12), files: files.map((f) => [f.name, f.body.length]) }))
        writeFileSync(join(out, 'sw.js'), WORKER)
      },
    },
  }
}
