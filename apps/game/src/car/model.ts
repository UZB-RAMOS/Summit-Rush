import type { CarKey } from '@sr/content'
import { decode, type Part } from './decode.ts'
import { Fit, type Meta } from './fit.ts'

const name = (path: string) => path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.')) as CarKey
const pick = <T>(files: Record<string, T>) => Object.fromEntries(Object.entries(files).map(([path, v]) => [name(path), v])) as Record<CarKey, T>

/** O'lchamlar darrov tayyor, modelning o'zi esa mashina tanlangandagina yuklanadi. */
export const META = pick(import.meta.glob<Meta>('../assets/models/*.json', { eager: true, import: 'default' }))
const FILES = pick(import.meta.glob<string>('../assets/models/*.bin', { eager: true, query: '?url', import: 'default' }))

export interface Model { parts: Part[]; fit: Fit }
/** Oxirgi ochilganlar xotirada qoladi. */
const KEEP = 10
const ready = new Map<CarKey, Model>()
const coming = new Map<CarKey, Promise<Model>>()

export function remember(key: CarKey, parts: Part[]): Model {
  const m = { parts, fit: new Fit(META[key], parts.filter((p) => p.group === 'lod')) }
  ready.delete(key)
  ready.set(key, m)
  if (ready.size > KEEP) ready.delete(ready.keys().next().value!)
  return m
}

/** Modelni yuklaydi; aloqa uzilsa, uch marta qayta urinadi. */
export function loadModel(key: CarKey): Promise<Model> {
  const has = ready.get(key)
  if (has) return Promise.resolve(has)
  let job = coming.get(key)
  if (!job) {
    const get = async (tries: number): Promise<Model> => {
      try {
        const r = await fetch(FILES[key])
        if (!r.ok) throw new Error(`Model yuklanmadi: ${key} (${r.status})`)
        return remember(key, await decode(await r.arrayBuffer()))
      } catch (e) {
        if (tries <= 0) throw e
        await new Promise((done) => setTimeout(done, 600))
        return get(tries - 1)
      }
    }
    job = get(3).finally(() => coming.delete(key))
    coming.set(key, job)
  }
  return job
}

export const modelOf = (key: CarKey): Model | undefined => ready.get(key)
