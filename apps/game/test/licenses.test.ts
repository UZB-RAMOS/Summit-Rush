import { globSync, readFileSync } from 'node:fs'
import { matchesGlob } from 'node:path/posix'
import { expect, test } from 'vitest'

const log = readFileSync('docs/LICENSES.csv', 'utf8').trim().split('\n').slice(1).map((row) => row.split(',')[0])

test('har bir rasm, ovoz, shrift va model fayli litsenziya jurnalida bor', () => {
  const files = globSync('apps/{game,site}/{src,public}/**/*.{webp,png,jpg,svg,avif,mp3,mp4,ogg,wav,m4a,woff,woff2,ttf,glb,gltf,obj,ktx2,hdr}').map((f) => f.replaceAll('\\', '/'))
  expect(files.length).toBeGreaterThan(10)
  expect(files.filter((f) => !log.some((entry) => matchesGlob(f, entry)))).toEqual([])
})

test('oʻyin va saytga kiradigan har bir kutubxona jurnalda, versiyasi bilan', () => {
  for (const pkg of ['apps/game', 'apps/site', 'packages/sim', 'packages/content']) {
    const deps: Record<string, string> = JSON.parse(readFileSync(`${pkg}/package.json`, 'utf8')).dependencies ?? {}
    for (const [name, version] of Object.entries(deps)) if (!name.startsWith('@sr/')) expect(log).toContain(`npm:${name}@${version.replace(/^\^/, '')}`)
  }
})
