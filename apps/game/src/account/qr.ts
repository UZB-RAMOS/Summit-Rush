/** QR kod (ISO 18004): baytli matn, M darajali tuzatish, 1–6-versiya. Havola uchun shuncha yetadi: 106 baytgacha. */
/** Har versiya: jami kod so'zlar, blokdagi tuzatish so'zlari, bloklar soni. */
const SIZES = [[26, 10, 1], [44, 16, 1], [70, 26, 1], [100, 18, 2], [134, 24, 2], [172, 16, 4]]

const EXP = new Uint8Array(512)
const LOG = new Uint8Array(256)
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x = (x << 1) ^ (x > 127 ? 0x11d : 0) }
const times = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0)

/** Rid–Solomon tuzatish so'zlari. */
export function repair(data: number[], count: number): number[] {
  let by = [1]
  for (let i = 0; i < count; i++) by = [...by, 0].map((v, k) => v ^ times(by[k - 1] ?? 0, EXP[i]))
  const rest = [...data, ...Array<number>(count).fill(0)]
  for (let i = 0; i < data.length; i++) {
    const lead = rest[i]
    if (lead) by.forEach((v, k) => { rest[i + k] ^= times(v, lead) })
  }
  return rest.slice(data.length)
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => ((y >> 1) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
]

/** Qora kataklar: [y][x]. */
export function qr(text: string): boolean[][] {
  const bytes = [...new TextEncoder().encode(text)]
  const v = SIZES.findIndex(([all, ec, n]) => bytes.length <= all - ec * n - 2)
  if (v < 0) throw new Error('QR uchun matn uzun')
  const [all, ec, blocks] = SIZES[v]
  const room = all - ec * blocks
  const bits = [4, bytes.length, ...bytes].flatMap((b, i) => Array.from({ length: i ? 8 : 4 }, (_, k) => (b >> ((i ? 7 : 3) - k)) & 1))
  while (bits.length < room * 8 && bits.length % 8) bits.push(0)
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0))
  for (let pad = 0xec; data.length < room; pad ^= 0xec ^ 0x11) data.push(pad)
  const each = room / blocks
  const parts = Array.from({ length: blocks }, (_, i) => data.slice(i * each, (i + 1) * each))
  const fixes = parts.map((p) => repair(p, ec))
  const words = [...Array.from({ length: each }, (_, i) => parts.map((p) => p[i])), ...Array.from({ length: ec }, (_, i) => fixes.map((p) => p[i]))].flat()

  const n = 21 + v * 4
  const grid = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const fixed = Array.from({ length: n }, () => Array<boolean>(n).fill(false))
  const put = (x: number, y: number, dark: boolean) => { if (x >= 0 && y >= 0 && x < n && y < n) { grid[y][x] = dark; fixed[y][x] = true } }
  for (let i = 0; i < n; i++) { put(i, 6, i % 2 === 0); put(6, i, i % 2 === 0) }
  const ring = (cx: number, cy: number, r: number, dark: (d: number) => boolean) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) put(cx + x, cy + y, dark(Math.max(Math.abs(x), Math.abs(y)))) }
  if (v > 0) ring(n - 7, n - 7, 2, (d) => d !== 1)
  for (const [x, y] of [[3, 3], [n - 4, 3], [3, n - 4]]) ring(x, y, 4, (d) => d !== 2 && d !== 4)
  /** Tuzatish darajasi va niqob raqami, ikki nusxada. */
  const sign = (mask: number) => {
    let rest = mask << 10 // M darajasi — 00
    for (let i = 14; i >= 10; i--) if ((rest >> i) & 1) rest ^= 0x537 << (i - 10)
    const code = ((mask << 10) | rest) ^ 0x5412
    for (let i = 0; i < 15; i++) {
      const dark = ((code >> i) & 1) === 1
      put(8, i < 6 ? i : i < 8 ? i + 1 : n - 15 + i, dark)
      put(i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i, 8, dark)
    }
    put(8, n - 8, true)
  }
  sign(0)
  let at = 0
  for (let right = n - 1; right > 0; right -= 2) {
    if (right === 6) right--
    for (let k = 0; k < n; k++) {
      const y = ((right + 1) & 2) === 0 ? n - 1 - k : k
      for (const x of [right, right - 1]) {
        if (fixed[y][x]) continue
        grid[y][x] = ((words[at >> 3] ?? 0) >> (7 - (at & 7)) & 1) === 1
        at++
      }
    }
  }
  const flip = (mask: number) => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y][x] && MASKS[mask](x, y)) grid[y][x] = !grid[y][x] }
  let best = 0
  let least = Infinity
  for (let m = 0; m < 8; m++) {
    sign(m)
    flip(m)
    const cost = penalty(grid)
    flip(m)
    if (cost < least) { least = cost; best = m }
  }
  sign(best)
  flip(best)
  return grid
}

/** Niqobning yomonligi: uzun bir xil qatorlar, kvadratlar, burchak belgisiga o'xshash naqsh va qora-oq nisbati. */
function penalty(g: boolean[][]): number {
  const n = g.length
  let cost = 0
  let dark = 0
  for (const line of [...g, ...g.map((_, x) => g.map((row) => row[x]))]) {
    const s = line.map((d) => (d ? '1' : '0')).join('')
    for (const run of s.match(/0{5,}|1{5,}/g) ?? []) cost += run.length - 2
    for (let i = 0; i + 11 <= n; i++) if (['10111010000', '00001011101'].includes(s.slice(i, i + 11))) cost += 40
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (g[y][x]) dark++
    if (x && y && g[y][x] === g[y - 1][x] && g[y][x] === g[y][x - 1] && g[y][x] === g[y - 1][x - 1]) cost += 3
  }
  return cost + Math.floor(Math.abs((dark * 20) / (n * n) - 10)) * 10
}

/** Kod rasmi: qora kataklar bitta chiziqda, chetida 4 katak oq hoshiya. */
export function qrSvg(text: string, label: string): string {
  const g = qr(text)
  const n = g.length + 8
  const path = g.flatMap((row, y) => row.flatMap((d, x) => (d ? `M${x + 4} ${y + 4}h1v1h-1z` : []))).join('')
  return `<svg class="qr" viewBox="0 0 ${n} ${n}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" rx="2" fill="#fff"/><path d="${path}" fill="#0b0c0f"/></svg>`
}
