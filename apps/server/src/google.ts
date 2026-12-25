import { createHash, createPublicKey, verify, type KeyObject } from 'node:crypto'

const CERTS = 'https://www.googleapis.com/oauth2/v3/certs'
const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com'])
/** Soatlar farqi, soniya. */
const SLACK = 60
/** Kalitlar qayta olinmaydigan eng qisqa vaqt: noma'lum kalitli so'rovlar Google'ni ko'mib tashlamasin. */
const REST = 60_000
/** Shundan eski belgi bilan kirilmaydi: odam bu orada nom tanlab bo'ladi. */
const FRESH = 20 * 60
const sha = (text: string) => createHash('sha256').update(text).digest('hex')

/**
 * Google bergan ID token (OpenID Connect) tekshiruvi. Faqat `openid` so'raladi: na ism, na pochta keladi.
 * Hisobning Google'dagi raqami ham saqlanmaydi, undan hisoblangan iz saqlanadi.
 */
export class Google {
  private keys = new Map<string, KeyObject>()
  private until = 0
  private asked = -Infinity
  private readonly used = new Map<string, number>()

  constructor(readonly id: string, private readonly now: () => number, private readonly certs = CERTS) {}

  /** Belgi haqiqiy bo'lsa, odamning izi, aks holda null. `nonce` ning o'zi faqat uni boshlagan qurilmada bor, tokenda izi turadi. */
  async check(token: string, nonce: string): Promise<string | null> {
    try {
      const [head, body, mark, more] = token.split('.')
      if (!mark || more !== undefined || this.used.has(nonce)) return null
      const read = (part: string) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8')) as Record<string, unknown>
      const { alg, kid } = read(head)
      if (alg !== 'RS256' || typeof kid !== 'string') return null
      const key = await this.key(kid)
      if (!key || !verify('RSA-SHA256', Buffer.from(`${head}.${body}`), key, Buffer.from(mark, 'base64url'))) return null
      const { iss, aud, sub, iat, exp, nonce: sent } = read(body)
      const at = this.now() / 1000
      if (!ISSUERS.has(iss as string) || aud !== this.id || typeof sub !== 'string' || !sub || sent !== sha(nonce)) return null
      if (typeof iat !== 'number' || typeof exp !== 'number' || exp <= at || iat > at + SLACK || iat < at - FRESH) return null
      return sha(`google:${this.id}:${sub}`)
    } catch (e) {
      console.error('Google belgisi tekshirilmadi:', (e as Error).message)
      return null
    }
  }

  /** Bu belgi bilan kirildi: ikkinchi marta ishlamaydi. */
  spend(nonce: string): void {
    const now = this.now()
    for (const [n, until] of this.used) if (until < now) this.used.delete(n)
    this.used.set(nonce, now + (FRESH + SLACK) * 1000)
  }

  private async key(kid: string): Promise<KeyObject | undefined> {
    const now = this.now()
    if (now > this.until || (!this.keys.has(kid) && now - this.asked > REST)) {
      const res = await fetch(this.certs, { signal: AbortSignal.timeout(6000) })
      if (!res.ok) throw new Error(`kalitlar: ${res.status}`)
      const { keys } = (await res.json()) as { keys: Record<string, string>[] }
      this.keys = new Map(keys.filter((k) => k.kty === 'RSA').map((k) => [k.kid, createPublicKey({ key: k, format: 'jwk' })]))
      this.asked = now
      this.until = now + Math.max(REST, Number(/max-age=(\d+)/.exec(res.headers.get('cache-control') ?? '')?.[1] ?? 3600) * 1000)
    }
    return this.keys.get(kid)
  }
}
