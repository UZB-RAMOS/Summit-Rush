// Yuklab olingan o'yin internetsiz ham ochiladi. Bu fayl yig'ishda yoziladi: tools/offline.ts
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
