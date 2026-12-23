/**
 * Saytdagi qo'llanma raqamlari: har mashina har xaritada dasturiy haydovchi bilan yuriladi.
 * Ishga tushirish: npm run guide  (apps/site/src/data/guide.json ni qayta yozadi)
 */
import { spawn } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { CAR_KEYS } from '../packages/content/src/cars.ts'
import { ROUTES } from '../packages/content/src/routes.ts'
import { rapierWasm } from './rapier-wasm.ts'

const WORKERS = 6
const self = fileURLToPath(import.meta.url)

async function part(keys: string[]): Promise<Record<string, unknown>> {
  const { module } = await runnerImport<typeof import('./guide-run.ts')>(fileURLToPath(new URL('./guide-run.ts', import.meta.url)), {
    configFile: false, logLevel: 'error', plugins: [rapierWasm()], ssr: { noExternal: [/@dimforge/, /@sr\//] },
  })
  return Object.fromEntries(keys.map((k) => [k, k === 'physics' ? module.PHYSICS_VERSION : k.startsWith('map:') ? module.survey(k.slice(4) as never) : module.measure(k as never)]))
}

if (process.argv[2] === '--part') process.stdout.write('\n@@' + JSON.stringify(await part(process.argv.slice(3))))
else {
  const all: string[] = ['physics', ...ROUTES.map((r) => `map:${r.id}`), ...CAR_KEYS]
  const results = await Promise.all(Array.from({ length: WORKERS }, (_, w) => new Promise<Record<string, unknown>>((done, fail) => {
    const child = spawn(process.execPath, [self, '--part', ...all.filter((_, i) => i % WORKERS === w)], { stdio: ['ignore', 'pipe', 'inherit'] })
    let out = ''
    child.stdout.on('data', (d) => (out += d))
    child.on('close', (code) => (code === 0 ? done(JSON.parse(out.slice(out.lastIndexOf('\n@@') + 3))) : fail(new Error(`o'lchov to'xtadi: ${code}`))))
  })))
  const flat = Object.assign({}, ...results)
  const guide = {
    physics: flat.physics,
    cars: Object.fromEntries(CAR_KEYS.map((k) => [k, flat[k]])),
    maps: Object.fromEntries(ROUTES.map((r) => [r.id, flat[`map:${r.id}`]])),
  }
  writeFileSync(new URL('../apps/site/src/data/guide.json', import.meta.url), JSON.stringify(guide) + '\n')
  console.log(`${CAR_KEYS.length} mashina, ${ROUTES.length} xarita o'lchandi`)
}
