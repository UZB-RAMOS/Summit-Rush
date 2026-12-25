import { renameSync, rmSync, writeFileSync } from 'node:fs'

const watchers = new Set<(file: string) => void>()

/** Avval yoniga yoziladi, keyin almashtiriladi: yozish paytida tok o'chsa ham eskisi butun qoladi. */
export function put(file: string, text: string): void {
  writeFileSync(`${file}.tmp`, text)
  renameSync(`${file}.tmp`, file)
  for (const seen of watchers) seen(file)
}

export function remove(file: string): void {
  rmSync(file, { force: true })
  for (const seen of watchers) seen(file)
}

/** O'zgargan har fayl haqida xabar beradi (vault.ts bazaga ko'chiradi). */
export function watch(seen: (file: string) => void): () => void {
  watchers.add(seen)
  return () => watchers.delete(seen)
}
