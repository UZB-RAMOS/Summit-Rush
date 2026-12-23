/** Tayyor o'yinni saytning /game/ papkasiga qo'yadi (npm run site:build ning oxirgi qadami). */
import { cpSync, existsSync, rmSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const path = (p: string) => fileURLToPath(new URL(`../${p}`, import.meta.url))
const [from, to] = [path('apps/game/dist'), path('apps/site/dist/game')]
for (const need of [from, path('apps/site/dist')]) if (!existsSync(need)) throw new Error(`avval yig'ish kerak: ${need}`)
rmSync(to, { recursive: true, force: true })
cpSync(from, to, { recursive: true })
console.log("o'yin saytga qo'shildi: apps/site/dist/game")
