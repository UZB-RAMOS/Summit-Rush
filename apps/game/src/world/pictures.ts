import type { MapId } from '@sr/content'

/** Ufqdagi rasm: `period` metrdan keyin takrorlanadi, `base` dan `height` metr balandgacha. */
export interface Picture { distance: number; period: number; base: number; height: number; /** O'yinda shuncha metr pastroq turadi: osmon ochiladi. */ sink?: number; /** Havo pardasi: 0 — tiniq. */ haze: number }

export const PICTURE_SIZE = [4096, 512] as const
/** Uzoq va yaqin rasm. Rasmning o'zi `npm run scenes` bilan panorama.ts dagi sahnadan olinadi. */
export const PICTURES: Record<MapId, { far: Picture; near: Picture }> = {
  vodiy: { far: { distance: 330, period: 720, base: -14, height: 90, haze: 0.14, sink: 17 }, near: { distance: 104, period: 240, base: -8, height: 30, haze: 0.02, sink: 2 } },
  qum: { far: { distance: 310, period: 720, base: -12, height: 90, haze: 0.2 }, near: { distance: 112, period: 240, base: -8, height: 30, haze: 0.06 } },
  qor: { far: { distance: 330, period: 720, base: -12, height: 90, haze: 0.08, sink: 12 }, near: { distance: 100, period: 240, base: -8, height: 30, haze: 0.02 } },
  botqoq: { far: { distance: 180, period: 480, base: -10, height: 60, haze: 0.3 }, near: { distance: 88, period: 240, base: -8, height: 30, haze: 0.1 } },
  neft: { far: { distance: 270, period: 720, base: -10, height: 90, haze: 0.2 }, near: { distance: 125, period: 240, base: -8, height: 30, haze: 0.05 } },
  tuz: { far: { distance: 340, period: 720, base: -10, height: 90, haze: 0.18 }, near: { distance: 130, period: 240, base: -6, height: 30, haze: 0.12 } },
  samarqand: { far: { distance: 260, period: 720, base: -12, height: 90, haze: 0.12, sink: 4 }, near: { distance: 108, period: 240, base: -8, height: 30, haze: 0.04 } },
  shahar: { far: { distance: 280, period: 720, base: -10, height: 90, haze: 0.14 }, near: { distance: 120, period: 240, base: -8, height: 30, haze: 0.04 } },
}

const urls = import.meta.glob<string>('../assets/scenes/*.webp', { eager: true, query: '?url', import: 'default' })
export const pictureUrl = (map: MapId, layer: 'far' | 'near'): string | undefined => urls[`../assets/scenes/${map}-${layer}.webp`]
