import { paintOf, type CarKey, type Style } from '@sr/content'
import { SHAPES } from './car/shapes.ts'

type Rgb = [number, number, number]

const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)

export const luminance = ([r, g, b]: Rgb) => 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b)
/** Menyu fonidagi (deyarli qora) va tugma yozuvidagi to'q rangga nisbatan kontrast. */
const DARK = 0.0035
export const contrast = (c: Rgb) => (luminance(c) + 0.05) / (DARK + 0.05)

/**
 * Garajning urg'u rangi mashina bo'yog'idan olinadi: ko'k mashina — ko'k tugma.
 * To'q bo'yoq yozuv bilan o'qilgunicha oqartiriladi, rangsizlari (qora, kumush, oq) och kumush bo'ladi.
 */
export function accentOf(paint: Rgb): Rgb {
  const top = Math.max(...paint)
  const grey = top < 0.02 || (top - Math.min(...paint)) / top < 0.22
  let c: Rgb = grey ? [0.86, 0.89, 0.92] : (paint.map((v) => v / top) as Rgb)
  // Juda yorqin sof rang ko'zni charchatadi: ozgina bosiladi, so'ng o'qilguncha oqartiriladi.
  if (!grey) c = c.map((v) => v * 0.95) as Rgb
  for (let i = 0; i < 40 && contrast(c) < 6.5; i++) c = c.map((v) => v + (1 - v) * 0.05) as Rgb
  return c
}

/** Mashinaning hozirgi bo'yog'i, sRGB 0…1. */
export function paintColor(key: CarKey, style: Style): Rgb {
  const p = paintOf(style)
  if (p) return [(p.color >> 16) / 255, ((p.color >> 8) & 255) / 255, (p.color & 255) / 255]
  return SHAPES[key].paint.color.map((v) => Math.min(1, toSrgb(v))) as Rgb
}

export const css = (c: Rgb) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`
