/**
 * Sayt, o'yin va serverni bitta to'plamga yig'ib, serverga o'rnatadi.
 *   npm run deploy -- root@1.2.3.4 domen.uz   yig'adi, yuboradi va o'rnatadi (parolni ssh o'zi so'raydi)
 *   npm run deploy -- root@1.2.3.4            domensiz, sinash uchun
 *   npm run deploy -- pack domen.uz           faqat to'plam: deploy/out/poyga.tgz
 */
import { execSync, spawnSync } from 'node:child_process'
import { closeSync, cpSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [target = '', domain = ''] = process.argv.slice(2)
const stop = (text: string): never => { console.error(text); process.exit(1) }
if (target !== 'pack' && !/^[a-z_][\w-]*@[\w.-]+$/i.test(target)) stop('Server manzili kerak, masalan: npm run deploy -- root@1.2.3.4 domen.uz')
if (domain && !/^([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/.test(domain)) stop(`Domen notoʻgʻri: ${domain}. Faqat nomi yoziladi, masalan domen.uz`)

const root = fileURLToPath(new URL('..', import.meta.url))
const out = join(root, 'deploy/out')
const run = (script: string) => execSync(`npm run ${script}`, { cwd: root, stdio: 'inherit', env: { ...process.env, SITE_URL: domain ? `https://${domain}` : '' } })
run('site:build')
run('server:build')

const stage = join(out, 'poyga')
rmSync(stage, { recursive: true, force: true })
mkdirSync(stage, { recursive: true })
cpSync(join(root, 'apps/server/dist'), join(stage, 'server'), { recursive: true })
cpSync(join(root, 'apps/site/dist'), join(stage, 'site'), { recursive: true })
for (const f of ['setup.sh', 'poyga.service']) writeFileSync(join(stage, f), readFileSync(join(root, 'deploy', f), 'utf8').replaceAll('\r\n', '\n'))
// Nisbiy yo'l: ba'zi tar dasturlari "C:" ni boshqa kompyuter nomi deb o'qiydi.
execSync('tar -czf poyga.tgz poyga', { cwd: out, stdio: 'inherit' })
const file = join(out, 'poyga.tgz')
console.log(`\ntoʻplam: deploy/out/poyga.tgz, ${(statSync(file).size / 2 ** 20).toFixed(1)} MB`)

if (target !== 'pack') {
  console.log(`${target} ga yuborilmoqda. Birinchi marta ssh server barmoq izini tasdiqlashni soʻraydi, keyin parolni.`)
  const sudo = target.startsWith('root@') ? '' : 'sudo -n '
  const input = openSync(file, 'r')
  const { status } = spawnSync('ssh', [target, `set -e; d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; tar -xzf - -C "$d"; ${sudo}bash "$d/poyga/setup.sh" ${domain}`], { stdio: [input, 'inherit', 'inherit'] })
  closeSync(input)
  process.exit(status ?? 1)
}
