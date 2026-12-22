import { defineConfig } from 'vitest/config'
import { rapierWasm } from './tools/rapier-wasm.ts'

export default defineConfig({
  plugins: [rapierWasm()],
  test: {
    include: ['packages/*/test/**/*.test.ts', 'apps/*/test/**/*.test.ts'],
    testTimeout: 60_000,
    server: { deps: { inline: [/@dimforge/] } },
  },
})
