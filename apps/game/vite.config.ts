import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { BRAND } from '../../packages/content/src/brand.ts'
import { offline } from '../../tools/offline.ts'
import { rapierWasm } from '../../tools/rapier-wasm.ts'

/** Bosh ekranga qo'yiladigan o'yin: nomi bitta joydan (brand.ts) olinadi. */
const MANIFEST = JSON.stringify({
  name: BRAND.name, short_name: BRAND.name, start_url: './', scope: './', display: 'fullscreen', orientation: 'landscape', background_color: '#060607', theme_color: '#060607', categories: ['games'],
  icons: [192, 512].flatMap((s) => ['any', 'maskable'].map((purpose) => ({ src: `${purpose === 'any' ? 'icon' : 'mask'}-${s}.png`, sizes: `${s}x${s}`, type: 'image/png', purpose }))),
})
const brand = (): Plugin => ({
  name: 'brand',
  transformIndexHtml: (html) => html.replaceAll('%BRAND%', BRAND.name),
  configureServer: (server) => { server.middlewares.use('/game.webmanifest', (_, res) => { res.setHeader('content-type', 'application/manifest+json'); res.end(MANIFEST) }) },
  generateBundle() { this.emitFile({ type: 'asset', fileName: 'game.webmanifest', source: MANIFEST }) },
})

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [brand(), rapierWasm(), offline()],
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  // Onlayn server alohida turadi (npm run site): ishlab chiqishda so'rov unga uzatiladi.
  server: { port: 5190, fs: { allow: ['../..'] }, proxy: { '/ws': { target: process.env.SR_SERVER ?? 'ws://localhost:4321', ws: true }, '/api': { target: (process.env.SR_SERVER ?? 'ws://localhost:4321').replace(/^ws/, 'http') } } },
  preview: { port: 4190 },
})
