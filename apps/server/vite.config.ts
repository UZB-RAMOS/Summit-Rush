import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { rapierWasm } from '../../tools/rapier-wasm.ts'

/** Ikki fayl chiqadi: server va tekshiruvchi oqim. Ichida hamma narsa bor, `node dist/main.js` ga boshqa hech narsa kerak emas. */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [rapierWasm({ inline: true })],
  ssr: { noExternal: true, external: ['bufferutil', 'utf-8-validate'] },
  build: {
    ssr: true, target: 'node22', outDir: 'dist', emptyOutDir: true, minify: false,
    rollupOptions: { input: { main: 'apps/server/src/main.ts', 'judge-worker': 'apps/server/src/judge-worker.ts' }, output: { entryFileNames: '[name].js', format: 'es' } },
  },
})
