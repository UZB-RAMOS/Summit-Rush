/**
 * Android ilovasi: o'yinni ilova uchun yig'adi, Android loyihasiga qo'yadi va APK chiqaradi.
 *   npm run android               telefonda sinash uchun APK (apps/mobile/out/)
 *   npm run android -- www        faqat o'yin qismi (Android vositalari kerak emas)
 * Sayt ochilgach manzili qo'shiladi: SITE_URL=https://domen.uz npm run android
 * Java 21 va Android SDK: JAVA_HOME va ANDROID_HOME, berilmasa <foydalanuvchi>/Android/{jdk,sdk}.
 */
import { execSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { BRAND } from '../packages/content/src/brand.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const mobile = join(root, 'apps/mobile')
const android = join(mobile, 'android')
const run = (command: string, cwd = root, env: NodeJS.ProcessEnv = {}) => execSync(command, { cwd, stdio: 'inherit', env: { ...process.env, ...env } })
const stop = (text: string): never => { console.error(text); process.exit(1) }

const site = process.env.SITE_URL ?? ''
if (site && !/^https:\/\/[\w.-]+$/.test(site)) stop(`SITE_URL notoʻgʻri: ${site}. Masalan: https://domen.uz`)

// Nom faqat brand.ts dan olinadi. Ilova belgisi (appId) esa do'konga qo'yilgach o'zgarmaydi: unda o'yin nomi yo'q.
const config = {
  appId: 'uz.tepalik.poyga',
  appName: BRAND.name,
  webDir: 'www',
  backgroundColor: '#060607',
  android: { minWebViewVersion: 111 },
  plugins: { SystemBars: { hidden: true, initialViewportFitValueHint: 'cover' } },
}
writeFileSync(join(mobile, 'capacitor.config.json'), JSON.stringify(config, null, 2) + '\n')

run('npx vite build --config apps/game/vite.config.ts --outDir ../mobile/www --emptyOutDir --logLevel warn', root, { VITE_APP: '1', VITE_SITE: site })
if (process.argv[2] === 'www') process.exit()

if (!existsSync(android)) run('npx cap add android', mobile)
else run('npx cap sync android', mobile)
const xml = BRAND.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll("'", "\\'")
writeFileSync(join(android, 'app/src/main/res/values/strings.xml'), `<?xml version="1.0" encoding="utf-8"?>
<!-- npm run android yozadi: nom packages/content/src/brand.ts da -->
<resources>
    <string name="app_name">${xml}</string>
    <string name="title_activity_main">${xml}</string>
    <string name="package_name">${config.appId}</string>
    <string name="custom_url_scheme">${config.appId}</string>
</resources>
`)

const JAVA_HOME = process.env.JAVA_HOME ?? join(homedir(), 'Android/jdk')
const ANDROID_HOME = process.env.ANDROID_HOME ?? join(homedir(), 'Android/sdk')
for (const [what, path] of [['Java 21', JAVA_HOME], ['Android SDK', ANDROID_HOME]]) if (!existsSync(path)) stop(`${what} topilmadi: ${path}. Oʻyin qismi tayyor, APK yigʻilmadi (docs/ANDROID.md).`)
run(process.platform === 'win32' ? 'gradlew.bat assembleDebug --console=plain' : './gradlew assembleDebug --console=plain', android, { JAVA_HOME, ANDROID_HOME })

mkdirSync(join(mobile, 'out'), { recursive: true })
const apk = join(mobile, 'out/poyga-sinov.apk')
copyFileSync(join(android, 'app/build/outputs/apk/debug/app-debug.apk'), apk)
console.log(`APK tayyor: apps/mobile/out/poyga-sinov.apk, ${(statSync(apk).size / 1e6).toFixed(1)} MB`)
