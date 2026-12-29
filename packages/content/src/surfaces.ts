export interface Surface {
  key: string
  /** Tishlashish koeffitsiyenti (dizayn hujjati, 5-bo'lim). */
  grip: number
  /** Yurishga qarshilik: g'ildirakka tushgan yukning ulushi. */
  rolling: number
  /**
   * Asosiy yo'lda ruxsat etilgan eng katta tiklik (balandlik / uzunlik). Old yuritmali boshlang'ich mashina
   * og'irligining yarmi old o'qda: chiqa oladigan tikligi ≈ grip / 2 − rolling. Shundan 15–20% kam olinadi.
   */
  maxSlope: number
  /** Sirpanayotgan g'ildirakka shu tishlashishning necha ulushi qoladi: yumshoq yerda gazni bosib turish foyda bermaydi. */
  slide: number
  /** Mayda notekislik, metr. */
  roughness: number
  /** Bo'lak uzunligi, odatdagiga nisbatan: muz va ko'lmak qisqa bo'ladi. */
  span: number
  /** Tabiiy yer: yurganda ham changiydi. */
  natural: boolean
}

/** Nomi aniq tur bo'lib qoladi: yangi yer qo'shilsa, uning ovozi, rangi yoki nomi yo'q joylarni tsc ko'rsatadi. */
const surface = <K extends string>(key: K, grip: number, slide: number, rolling: number, maxSlope: number, roughness: number, natural = false, span = 1): Surface & { key: K } =>
  ({ key, grip, slide, rolling, maxSlope, roughness, natural, span })

export const SURFACES = [
  surface('asphalt', 1.0, 1.0, 0.014, 0.4, 0),
  surface('soil', 0.8, 0.9, 0.035, 0.33, 0.018, true),
  surface('sand', 0.58, 0.86, 0.05, 0.2, 0.015, true),
  surface('hardpan', 0.88, 0.94, 0.022, 0.35, 0.015, true),
  surface('snow', 0.52, 0.82, 0.026, 0.19, 0.01, true),
  surface('ice', 0.16, 0.7, 0.008, 0.05, 0, false, 0.22),
  surface('mud', 0.5, 0.8, 0.06, 0.15, 0.02, true),
  surface('boards', 0.78, 0.95, 0.02, 0.31, 0.004, false, 0.5),
  surface('wet', 0.8, 0.9, 0.014, 0.33, 0),
  surface('steel', 0.72, 0.95, 0.014, 0.29, 0, false, 0.4),
  surface('salt', 0.9, 0.96, 0.016, 0.37, 0.004),
  surface('brine', 0.6, 0.86, 0.05, 0.2, 0, false, 0.4),
  surface('bank', 1.2, 0.96, 0.03, 0.42, 0, true),
] as const satisfies readonly Surface[]
export type SurfaceKey = (typeof SURFACES)[number]['key']
/** SURFACES dagi tartib raqami. */
export type SurfaceId = number
export const surfaceId = (key: SurfaceKey): SurfaceId => SURFACES.findIndex((s) => s.key === key)
