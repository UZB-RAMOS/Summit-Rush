import type { CarKey, MapId } from '@sr/content'
import type { ImageMetadata } from 'astro'

const all = import.meta.glob<ImageMetadata>('../assets/{maps,ui,photo,photo/cars,photo/maps}/*.webp', { eager: true, import: 'default' })
const pick = (path: string): ImageMetadata => {
  const image = all[`../assets/${path}.webp`]
  if (!image) throw new Error(`rasm yo'q: ${path} (npm run shots)`)
  return image
}
/** O'yin egasi bergan suratlar va garajdan olingan kadrlar. */
export const carPhoto = (key: CarKey) => pick(`photo/cars/${key}`)
export const mapPhoto = (id: MapId) => pick(`photo/maps/${id}`)
export const photo = (name: 'yol' | 'tog' | 'qish' | 'naqsh') => pick(`photo/${name}`)
export const mapImage = (id: MapId) => pick(`maps/${id}`)
export const uiImage = (name: 'garage' | 'tuning' | 'daily' | 'drive' | 'photo' | 'phone' | 'race' | 'friends') => pick(`ui/${name}`)
