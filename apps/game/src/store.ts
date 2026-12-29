/** Qurilmadagi yozuvlar. Umumiylari (til, ovoz, grafika) hammaga bitta, qolgani har akkauntda alohida. */
const SHARED = new Set(['lang', 'sound', 'engine', 'music', 'quality', 'weather', 'camera', 'ghost', 'accounts', 'guest', 'device', 'gid'])
/** Akkauntga tegishli yozuvlar: progress, onlayn kalitlar va arvohlar. */
export const OWN = /^(save(:old)?|me|name|who|board|best:4|ghost:[\w:-]+)$/

let owner = ''
const full = (key: string) => (owner && !SHARED.has(key) ? `sr:u:${owner}:${key}` : `sr:${key}`)

/** Yozuvlar shu akkauntniki bo'ladi; bo'sh — akkauntsiz o'yinchi. */
export const useOwner = (id: string): void => { owner = id }
export const currentOwner = (): string => owner

export const store = {
  get(key: string): string | null {
    try { return localStorage.getItem(full(key)) } catch { return null }
  },
  /** Yozib bo'lmasa (maxfiy rejim yoki xotira to'lgan) — false. */
  set(key: string, value: string): boolean {
    try { localStorage.setItem(full(key), value); return true } catch { return false }
  },
  remove(key: string): void {
    try { localStorage.removeItem(full(key)) } catch { /* xotira yopiq */ }
  },
}

/** Akkauntning hamma yozuvi: kalit va qiymat. */
export function dump(id: string): Record<string, string> {
  const head = id ? `sr:u:${id}:` : 'sr:'
  const out: Record<string, string> = {}
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i)!
      if (key.startsWith(head) && OWN.test(key.slice(head.length))) out[key.slice(head.length)] = localStorage.getItem(key)!
    }
  } catch { /* xotira yopiq */ }
  return out
}

/** Yozuvlarni akkauntga qo'yadi. Hammasi joyiga tushganini tekshiradi. */
export function fill(id: string, data: Record<string, string>): boolean {
  const head = id ? `sr:u:${id}:` : 'sr:'
  try {
    for (const [k, v] of Object.entries(data)) if (OWN.test(k)) localStorage.setItem(head + k, v)
    return Object.entries(data).every(([k, v]) => !OWN.test(k) || localStorage.getItem(head + k) === v)
  } catch { return false }
}

export function wipe(id: string): void {
  const head = id ? `sr:u:${id}:` : 'sr:'
  try {
    for (const k of Object.keys(dump(id))) localStorage.removeItem(head + k)
    if (id) for (const k of ['base', 'sent', 'save:bad']) localStorage.removeItem(head + k)
  } catch { /* xotira yopiq */ }
}

/** Boshqa akkauntning bitta yozuvi. */
export function peek(id: string, key: string): string | null {
  try { return localStorage.getItem((id ? `sr:u:${id}:` : 'sr:') + key) } catch { return null }
}
