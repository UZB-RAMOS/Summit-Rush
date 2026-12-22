export type SurfaceId = 0 | 1

export interface Surface {
  key: string
  /** Quruq yerdagi tishlashish koeffitsiyenti (dizayn hujjati, 5-bo'lim). */
  grip: number
  /** Yurishga qarshilik: g'ildirakka tushgan yukning ulushi. */
  rolling: number
  /** Asosiy yo'lda ruxsat etilgan eng katta tiklik (balandlik / uzunlik). */
  maxSlope: number
  /** Mayda notekislik, metr. */
  roughness: number
}

export const SURFACES: Record<SurfaceId, Surface> = {
  0: { key: 'asphalt', grip: 1.0, rolling: 0.014, maxSlope: 0.4, roughness: 0 },
  1: { key: 'soil', grip: 0.8, rolling: 0.035, maxSlope: 0.33, roughness: 0.035 },
}
