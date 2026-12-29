import * as THREE from 'three'
import type { P2 } from './loft.ts'

/**
 * Kuzov tirqishlari xaritasi: har nuqtada eng yaqin chiziqqacha masofa, metrda.
 * R va G — yon ko'rinish (x, y), B va A — tepa ko'rinish (x, |z|): avval ishorasiz, keyin ishorali masofa.
 * Ishoralisi nuqtalar orasida ham aniq nolga tushadi, ishorasizi esa ikki chiziq o'rtasidagi soxta nolni rad etadi.
 * Shader bitta o'qish bilan istalgancha egri chiziqni chizadi, shuning uchun eshiklar yumaloq burchakli.
 */
const [W, H] = [1024, 512]
/** Kattaroq masofa kerak emas: rangga shu metrgacha yoziladi. */
const FAR = 0.04
const X: P2 = [-2.9, 2.9]
const Y: P2 = [-0.5, 1.7]
const Z = 1.2

/** Siniq chiziq burchaklarini yumaloqlaydi, uchlari joyida qoladi. */
export function soften(line: P2[], passes = 3, cut = 0.25): P2[] {
  let out = line
  for (let k = 0; k < passes; k++) {
    const c = k ? 0.25 : cut
    const next: P2[] = [out[0]]
    for (let i = 1; i < out.length; i++) {
      const [a, b] = [out[i - 1], out[i]]
      const at = (t: number): P2 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      if (i > 1) next.push(at(c))
      if (i < out.length - 1) next.push(at(1 - c))
    }
    out = [...next, out[out.length - 1]]
  }
  return out
}

export function panelMap({ gaps, seams }: { gaps: P2[][]; seams: P2[][] }): THREE.DataTexture {
  const far = new Float32Array(W * H * 4).fill(1)
  const nearest = new Float32Array(W * H * 2).fill(1e9)
  const stroke = (channel: number, line: P2[], u: P2, v: P2) => {
    const [du, dv] = [(u[1] - u[0]) / W, (v[1] - v[0]) / H]
    for (let i = 1; i < line.length; i++) {
      const [[ax, ay], [bx, by]] = [line[i - 1], line[i]]
      const [ex, ey] = [bx - ax, by - ay]
      const long = ex * ex + ey * ey || 1e-9
      const from = (a: number, b: number, low: number, step: number) => Math.floor((Math.min(a, b) - FAR - low) / step)
      const to = (a: number, b: number, low: number, step: number) => Math.ceil((Math.max(a, b) + FAR - low) / step)
      for (let j = Math.max(0, from(ay, by, v[0], dv)); j <= Math.min(H - 1, to(ay, by, v[0], dv)); j++)
        for (let k = Math.max(0, from(ax, bx, u[0], du)); k <= Math.min(W - 1, to(ax, bx, u[0], du)); k++) {
          const [x, y] = [u[0] + (k + 0.5) * du - ax, v[0] + (j + 0.5) * dv - ay]
          const t = Math.min(1, Math.max(0, (x * ex + y * ey) / long))
          const d = Math.hypot(x - ex * t, y - ey * t) / FAR
          const cell = (j * W + k) * 2 + channel / 2
          if (d >= nearest[cell]) continue
          nearest[cell] = d
          const at = (j * W + k) * 4 + channel
          far[at] = Math.min(1, d)
          far[at + 1] = 0.5 + 0.5 * Math.min(1, d) * (ex * y - ey * x < 0 ? -1 : 1)
        }
    }
  }
  // Yopiq chiziq (yoqilg'i qopqog'i) allaqachon yumaloq.
  const closed = (l: P2[]) => l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1]
  for (const line of gaps) stroke(0, closed(line) ? line : soften(line), X, Y)
  for (const line of seams) stroke(2, closed(line) ? line : soften(line, 3, 0.13), X, [0, Z])
  const t = new THREE.DataTexture(Uint8Array.from(far, (d) => Math.round(Math.min(1, d) * 255)), W, H, THREE.RGBAFormat)
  t.minFilter = t.magFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

/** x: 1 — tirqish o'rtasi, 0 — toza bo'yoq. y — tirqish cheti yumaloq bo'lgani uchun atrofidagi yengil soya. */
export const PANEL_GLSL = `
vec2 panelGap(sampler2D map, vec3 p, vec3 n) {
  float along = (p.x - ${X[0].toFixed(1)}) / ${(X[1] - X[0]).toFixed(1)}, up = (p.y - ${Y[0].toFixed(1)}) / ${(Y[1] - Y[0]).toFixed(1)}, side = abs(p.z) / ${Z.toFixed(1)};
  bool top = n.y > .62;
  if (!top && abs(n.z) < .4) return vec2(0.);
  vec4 t = texture2D(map, top ? vec2(along, side) : vec2(along, up));
  vec2 m = top ? t.ba : t.rg;
  float d = max(abs(m.y * 2. - 1.) * ${FAR.toFixed(2)}, m.x * ${FAR.toFixed(2)} - .009);
  float px = max(length(fwidth(p)) * .6, .0006);
  return vec2((1. - smoothstep(.0013, .0013 + px * 1.3, d)) * min(1., .0042 / px), 1. - smoothstep(.0, .013, d));
}`
