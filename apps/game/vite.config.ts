import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { rapierWasm } from '../../tools/rapier-wasm.ts'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [rapierWasm()],
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  // Onlayn server alohida turadi (npm run site): ishlab chiqishda so'rov unga uzatiladi.
  server: { port: 5190, fs: { allow: ['../..'] }, proxy: { '/ws': { target: process.env.SR_SERVER ?? 'ws://localhost:4321', ws: true } } },
  preview: { port: 4190 },
})
