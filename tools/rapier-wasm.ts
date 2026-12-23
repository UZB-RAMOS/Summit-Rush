import { readFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Plugin } from 'vite'

const ID = 'rapier_wasm2d_bg.wasm'

/**
 * Rapier paketi `.wasm` ni ESM sifatida import qiladi. Bu plagin uni brauzerda alohida
 * fayl (yoki `inline: true` bo'lsa, HTML ichida), testlarda esa diskdan yuklaydi.
 */
export function rapierWasm(options: { inline?: boolean } = {}): Plugin {
  let command: 'build' | 'serve' = 'serve'
  return {
    name: 'rapier-wasm',
    enforce: 'pre',
    // Paketda faqat eski `module` maydoni bor, shuning uchun kirish fayli aniq ko'rsatiladi.
    config: () => ({
      resolve: { alias: [{ find: /^@dimforge\/rapier2d-deterministic$/, replacement: '@dimforge/rapier2d-deterministic/rapier.js' }] },
      optimizeDeps: { exclude: ['@dimforge/rapier2d-deterministic'] },
    }),
    configResolved(config) {
      command = config.command
    },
    async resolveId(source, importer) {
      if (!source.endsWith(ID) || !importer) return null
      const file = fileURLToPath(new URL(source, pathToFileURL(importer.split('?')[0])))
      return `\0rapier:${file}.js`
    },
    async load(id, opts) {
      if (!id.startsWith('\0rapier:')) return null
      const file = id.slice('\0rapier:'.length, -'.js'.length)
      const bytes = readFileSync(file)
      const names = WebAssembly.Module.exports(await WebAssembly.compile(bytes)).map((e) => e.name)
      const glue = file.replace(/\\/g, '/').replace(/\.wasm$/, '.js')
      let source: string
      if (options.inline && command === 'build') {
        source = `const bytes = Uint8Array.from(atob(${JSON.stringify(bytes.toString('base64'))}), (c) => c.charCodeAt(0));`
      } else if (opts?.ssr) {
        source = `const { readFileSync } = await import('node:fs'); const bytes = readFileSync(${JSON.stringify(file)});`
      } else {
        let url: string
        if (command === 'build') {
          const ref = this.emitFile({ type: 'asset', name: 'rapier.wasm', source: bytes })
          url = `import.meta.ROLLUP_FILE_URL_${ref}`
        } else url = JSON.stringify('/@fs/' + file.replace(/\\/g, '/'))
        source = `const res = await fetch(${url}); if (!res.ok) throw new Error('Fizika yuklanmadi: ' + res.status); const bytes = await res.arrayBuffer();`
      }
      return `import * as glue from ${JSON.stringify(glue)};
${source}
const { instance } = await WebAssembly.instantiate(bytes, { './rapier_wasm2d_bg.js': glue });
const e = instance.exports;
${names.map((n, i) => `const x${i} = e[${JSON.stringify(n)}]; export { x${i} as ${n} };`).join('\n')}`
    },
  }
}
