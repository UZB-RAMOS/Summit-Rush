/**
 * Do'kon nashri: bir kishilik, internetsiz o'yinni yig'ib, tayyor qobiqlarga joylaydi.
 *   npm run nashr
 * Chiqadi: nashr/OYNASH.html (brauzerda), nashr/Windows/SummitRush.exe, nashr/Android/SummitRush-unsigned.aab.
 * Windows va Android qobiqlari nashr/ papkasida turadi, gitga kirmaydi (docs/NASHR.md).
 */
import { execFileSync, execSync } from 'node:child_process'
import { copyFileSync, cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BRAND } from '../../packages/content/src/brand.ts'
import { single } from './bitta.ts'

const root = fileURLToPath(new URL('../..', import.meta.url))
const at = (...p: string[]) => join(root, 'nashr', ...p)
const web = join(root, 'node_modules/.cache/nashr')
const size = (f: string) => `${(statSync(f).size / 1e6).toFixed(1)} MB`

execSync('npx vite build --config apps/game/vite.config.ts --outDir ../../node_modules/.cache/nashr --emptyOutDir --logLevel warn', { cwd: root, stdio: 'inherit', env: { ...process.env, VITE_SOLO: '1' } })
// Bu nusxada yuklab olish yo'q: hamma fayl allaqachon joyida.
for (const f of ['sw.js', 'files.json']) rmSync(join(web, f), { force: true })
mkdirSync(at(), { recursive: true })
writeFileSync(at('OYNASH.html'), single(web))
console.log(`OYNASH.html, ${size(at('OYNASH.html'))}`)

if (existsSync(at('Windows/SummitRush.exe'))) {
  const app = at('Windows/resources/app')
  rmSync(app, { recursive: true, force: true })
  rmSync(at('Windows/resources/app.asar'), { force: true })
  cpSync(web, join(app, 'web'), { recursive: true })
  copyFileSync(new URL('main.cjs', import.meta.url), join(app, 'main.cjs'))
  writeFileSync(join(app, 'package.json'), JSON.stringify({ name: 'summit-rush', productName: BRAND.name, version: '1.0.0', main: 'main.cjs' }))
  cpSync(join(root, 'docs/licenses'), at('Windows/Notices'), { recursive: true })
  console.log('Windows/SummitRush.exe yangilandi')
} else console.log('Windows qobigʻi yoʻq: nashr/Windows (docs/NASHR.md)')

const aab = at('Android/SummitRush-unsigned.aab')
if (existsSync(aab)) {
  execFileSync('python', ['-I', fileURLToPath(new URL('aab.py', import.meta.url)), aab, web], { stdio: 'inherit' })
  console.log(`Android/SummitRush-unsigned.aab, ${size(aab)}`)
} else console.log('Android paketi yoʻq: nashr/Android (docs/NASHR.md)')
