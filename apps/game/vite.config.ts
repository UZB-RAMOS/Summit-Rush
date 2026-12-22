import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { rapierWasm } from '../../tools/rapier-wasm.ts'

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  base: './',
  plugins: [rapierWasm()],
  build: { target: 'es2022', outDir: 'dist', emptyOutDir: true },
  server: { port: 5190, fs: { allow: ['../..'] } },
  preview: { port: 4190 },
})
