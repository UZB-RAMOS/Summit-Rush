import type { CarKey, MapId } from '@sr/content'
import type { ImageMetadata } from 'astro'

const all = import.meta.glob<ImageMetadata>('../assets/{cars,maps,ui}/*.webp', { eager: true, import: 'default' })
const pick = (path: string): ImageMetadata => {
  const image = all[`../assets/${path}.webp`]
  if (!image) throw new Error(`rasm yo'q: ${path} (npm run shots)`)
  return image
}
export const carImage = (key: CarKey) => pick(`cars/${key}`)
export const mapImage = (id: MapId) => pick(`maps/${id}`)
export const uiImage = (name: 'garage' | 'tuning' | 'daily' | 'drive' | 'photo' | 'phone' | 'race' | 'friends') => pick(`ui/${name}`)
