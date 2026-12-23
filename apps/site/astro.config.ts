import { defineConfig } from 'astro/config'

/** Domen hali yo'q: SITE_URL berilmasa, sahifalar `noindex` bilan yig'iladi (src/owner.ts). */
export default defineConfig({
  site: process.env.SITE_URL ?? 'http://localhost:4321',
  trailingSlash: 'always',
  server: { port: 4322 },
  devToolbar: { enabled: false },
  build: { inlineStylesheets: 'always' },
  // Kichik shriftlar ham alohida fayl bo'lsin: data: manzilini xavfsizlik qoidasi (_headers) to'sadi.
  vite: { build: { assetsInlineLimit: 0 } },
})
