/** Parol o'yindan chiqmaydi: serverga ham, xotiraga ham undan hisoblangan iz ketadi. */
const K = new Uint32Array(64)
const START = new Uint32Array(8)
{
  // SHA-256 doimiylari: tub sonlar ildizlarining kasr qismi.
  const part = (x: number) => Math.floor((x - Math.floor(x)) * 2 ** 32)
  for (let n = 2, i = 0; i < 64; n++) {
    let prime = true
    for (let d = 2; d * d <= n; d++) if (n % d === 0) prime = false
    if (!prime) continue
    if (i < 8) START[i] = part(Math.sqrt(n))
    K[i++] = part(Math.cbrt(n))
  }
}
const W = new Uint32Array(64)
const turn = (x: number, n: number) => (x >>> n) | (x << (32 - n))

function mix(h: Uint32Array, block: Uint8Array, at: number): void {
  for (let i = 0; i < 16; i++) W[i] = (block[at + i * 4] << 24) | (block[at + i * 4 + 1] << 16) | (block[at + i * 4 + 2] << 8) | block[at + i * 4 + 3]
  for (let i = 16; i < 64; i++) {
    const a = W[i - 15]
    const b = W[i - 2]
    W[i] = (W[i - 16] + (turn(a, 7) ^ turn(a, 18) ^ (a >>> 3)) + W[i - 7] + (turn(b, 17) ^ turn(b, 19) ^ (b >>> 10))) | 0
  }
  let [a, b, c, d, e, f, g, k] = h
  for (let i = 0; i < 64; i++) {
    const x = (k + (turn(e, 6) ^ turn(e, 11) ^ turn(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0
    const y = ((turn(a, 2) ^ turn(a, 13) ^ turn(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0
    k = g; g = f; f = e; e = (d + x) | 0; d = c; c = b; b = a; a = (x + y) | 0
  }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += k
}
/** `before` — oldin aralashtirilgan baytlar soni (HMAC uchun). */
function digest(h: Uint32Array, data: Uint8Array, before = 0): Uint8Array {
  const size = Math.ceil((data.length + 9) / 64) * 64
  const all = new Uint8Array(size)
  all.set(data)
  all[data.length] = 0x80
  new DataView(all.buffer).setUint32(size - 4, (before + data.length) * 8)
  for (let i = 0; i < size; i += 64) mix(h, all, i)
  const out = new Uint8Array(32)
  const view = new DataView(out.buffer)
  h.forEach((v, i) => view.setUint32(i * 4, v))
  return out
}

const bytes = (s: string) => new TextEncoder().encode(s)
const hex = (b: Uint8Array) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('')
export const sha256 = (s: string): string => hex(digest(START.slice(), bytes(s)))

/** PBKDF2-SHA-256, 32 bayt. http manzilda (uy Wi-Fi'si) crypto.subtle yo'q, shuning uchun o'zimizniki ham bor. */
export function slowJs(password: string, salt: string, rounds: number): string {
  let key = bytes(password)
  if (key.length > 64) key = digest(START.slice(), key) as typeof key
  const pad = (x: number) => { const p = new Uint8Array(64).fill(x); key.forEach((v, i) => { p[i] ^= v }); const h = START.slice(); mix(h, p, 0); return h }
  const inner = pad(0x36)
  const outer = pad(0x5c)
  const hmac = (m: Uint8Array) => digest(outer.slice(), digest(inner.slice(), m, 64), 64)
  const first = bytes(salt)
  const block = new Uint8Array(first.length + 4)
  block.set(first)
  block[block.length - 1] = 1
  let u = hmac(block)
  const out = u.slice()
  for (let i = 1; i < rounds; i++) {
    u = hmac(u)
    for (let j = 0; j < 32; j++) out[j] ^= u[j]
  }
  return hex(out)
}

export const ROUNDS = 60_000
/** Login va paroldan iz. Login tuz o'rnida: bir xil parolning izi har kimda boshqacha. */
export async function proofOf(login: string, password: string, rounds = ROUNDS): Promise<string> {
  const salt = `tepalik:${login.toLowerCase()}`
  const text = password.normalize('NFKC')
  const { subtle } = globalThis.crypto
  if (!subtle) return slowJs(text, salt, rounds)
  const key = await subtle.importKey('raw', bytes(text), 'PBKDF2', false, ['deriveBits'])
  return hex(new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: bytes(salt), iterations: rounds }, key, 256)))
}
