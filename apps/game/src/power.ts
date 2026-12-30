import type { Quality } from './view.ts'

/** Videokarta haqida brauzer aytgan nom ("ANGLE (Qualcomm, Adreno (TM) 740, ...)"). Yashirilgan bo'lsa umumiy nom qaytadi. */
export function chipName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
}

export interface Handset { gpu: string; /** GB, brauzer 8 dan ortig'ini aytmaydi; iPhone umuman aytmaydi. */ memory?: number; cores?: number }

const step = (n: number, low: number, medium: number): Quality => (n < low ? 'low' : n < medium ? 'medium' : 'high')
/** Mali raqami tartib bilan o'smaydi: kuchlilari alohida sanalgan. */
const MALI_STRONG = new Set([77, 78, 620, 710, 715, 720, 725, 925])
const MALI_FAIR = new Set([57, 68, 71, 72, 76, 510, 610, 615])

/** Telefonning kuchi videokartasidan bilinadi: oddiy telefonga 'low', zo'riga 'high'. Taxmin xato bo'lsa, Pacer yo'lda to'g'rilaydi. */
export function gauge({ gpu, memory, cores }: Handset): Quality {
  const name = gpu.toLowerCase()
  if ((memory ?? 8) <= 2 || /swiftshader|llvmpipe|software/.test(name)) return 'low'
  let m = /adreno\D*?(x?)(\d+)/.exec(name)
  // 7xx va 8xx qatorining kichiklari (710, 720, 810) avvalgi yillarning kuchlisidan zaif.
  if (m) return m[1] ? 'high' : +m[2] >= 800 ? step(+m[2], 800, 820) : +m[2] >= 700 ? step(+m[2], 700, 725) : step(+m[2], 615, 650)
  if (/immortalis|mali-?\s?g1\b|xclipse 9|nvidia|geforce|radeon|intel/.test(name)) return 'high'
  if ((m = /mali-?\s?([gt]?)(\d+)(?:\s*mc(\d+))?/.exec(name))) {
    if (m[1] !== 'g') return 'low'
    // G57 bitta yadroli bo'lsa eng arzon telefonlarda turadi.
    if (+m[2] === 57 && +(m[3] ?? 1) < 2) return 'low'
    return MALI_STRONG.has(+m[2]) ? 'high' : MALI_FAIR.has(+m[2]) ? 'medium' : 'low'
  }
  if ((m = /apple a(\d+)/.exec(name))) return step(+m[1], 11, 13)
  if (/apple/.test(name)) return 'high'
  if (/powervr/.test(name)) return /dxt|bxt/.test(name) ? 'high' : 'low'
  if (/xclipse|maleoon/.test(name)) return 'medium'
  return (cores ?? 8) <= 4 ? 'low' : 'medium'
}

/** Kompyuter: alohida videokarta va Apple M — kuchli, protsessor ichidagisi (Intel, Radeon 740M, Vega) — o'rtacha, videokartasiz — yengil. */
export function gaugeDesk(gpu: string, memory = 8): Quality {
  const name = gpu.toLowerCase().replaceAll(/\((tm|r)\)/g, '')
  if (memory <= 2 || /swiftshader|llvmpipe|software|basic render/.test(name)) return 'low'
  return /nvidia|geforce|radeon (rx|pro)\b|\barc [ab]\d{3}|apple m/.test(name) ? 'high' : 'medium'
}

/** Rasm tiniqligi shu ulushlarga tushadi: kadrlar soniga eng ko'p shu ta'sir qiladi, yo'lda almashsa ham sezilmaydi. */
export const SCALES = [1, 0.86, 0.74, 0.62] as const
const ORDER: Quality[] = ['low', 'medium', 'high']
/** Bir kadrga shundan kam vaqt ketsa, 60 kadrga bemalol ulgurilyapti, ms. */
const SPARE = 14
/** Shuncha soniya yaxshi yurilgan bo'lsa, garajda bir pog'ona yuqorisi sinab ko'riladi. */
const PROVEN = 60

/**
 * Yo'lda kadrlar sonini kuzatadi. Avval tiniqlik, u yetmasa grafika darajasi tushadi; telefon ulgursa, asta qaytaradi.
 * Bir marta og'irlik qilgan daraja (roof) eslab qolinadi va qayta taklif qilinmaydi.
 */
export class Pacer {
  private at = 0
  private slow = 0
  private fine = 0
  private proof = 0
  /** Bundan tiniqroq rasm hozir og'irlik qilgan. */
  private floor = 0
  /** Ko'tarilgan tiniqlikning sinov muddati, soniya. */
  private trial = 0
  private first = 0
  /** Quvvat tejash rejimida ekran o'zi 30 kadr beradi: grafikani tushirish foyda bermaydi. */
  private goal = 54

  /** steps — tiniqlik pog'onalari soni. Kompyuterda bitta: ekrani yirik, xira rasm darrov ko'rinadi. */
  constructor(public level: Quality, private roof: Quality = 'high', private readonly steps: number = SCALES.length, /** Darajani o'yinchining o'zi tanlagan: faqat tiniqlik moslashadi. */ private readonly fixed = false) {
    if (ORDER.indexOf(level) > ORDER.indexOf(roof)) this.level = roof
  }

  /** Saqlangan xulosa: "daraja shift". */
  static parse(saved: string | null, guess: Quality): Pacer {
    const [level, roof] = (saved ?? '').split(' ') as Quality[]
    return ORDER.includes(level) && ORDER.includes(roof) ? new Pacer(level, roof) : new Pacer(guess)
  }
  toString(): string { return `${this.level} ${this.roof}` }
  get scale(): number { return SCALES[this.at] }

  /** Parda, yuklash yoki oyna almashgandan keyingi bir-ikki soniya hisobga kirmaydi. */
  rest(): void { this.slow = this.fine = 0 }

  /**
   * fps — oxirgi `span` soniyadagi kadrlar; `cost` — o'yinning bir kadrga sof sarfi, ms (noma'lum bo'lsa cheksiz). Biror narsa o'zgargan bo'lsa true.
   * Sarf kam-u kadr ham kam bo'lsa, uni ekran yoki brauzer cheklayapti (quvvat tejash): grafikani tushirish foyda bermaydi.
   */
  sample(fps: number, span: number, driving: boolean, cost = Infinity): boolean {
    this.trial = Math.max(0, this.trial - span)
    if (fps < this.goal && cost < SPARE) { this.rest(); return false }
    if (fps >= this.goal) {
      this.slow = 0
      this.fine += span
      if (driving && this.at === 0) this.proof += span
      if (this.at <= this.floor || this.fine < 15) return false
      this.at--
      this.fine = 0
      this.trial = 10
      return true
    }
    this.slow += span
    this.fine = this.proof = 0
    if (this.slow < (this.steps > 1 ? 1.5 : 3)) return false
    this.slow = 0
    const capped = Math.abs(fps - 30) < 1.6
    if (this.at === 0) this.first = fps
    else if (capped && Math.abs(this.first - 30) < 1.6) {
      this.goal = 27
      this.at = this.floor = 0
      return true
    }
    if (this.at < this.steps - 1) {
      this.at++
      // Hozirgina ko'tarilgan tiniqlik og'irlik qildi: qayta urinilmaydi.
      if (this.trial > 0) this.floor = this.at
      return true
    }
    if (this.level === 'low' || this.fixed) return false
    this.level = this.roof = ORDER[ORDER.indexOf(this.level) - 1]
    this.at = this.floor = 0
    return true
  }

  /** Garajda: telefon uzoq vaqt bemalol yurgan bo'lsa, bir pog'ona chiroyliroq grafika. */
  climb(): boolean {
    const i = ORDER.indexOf(this.level)
    if (this.proof < PROVEN || i >= ORDER.indexOf(this.roof) || this.goal < 54) return false
    this.proof = 0
    this.level = ORDER[i + 1]
    return true
  }
}

interface TimerExt { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }
/** Videokartaning bir kadrga sof sarfi. Brauzer buni aytmasa (Firefox, Safari) `ms` cheksiz qoladi. */
export class Meter {
  private readonly ext: TimerExt | null
  private query: WebGLQuery | null = null
  private open = false
  private turn = 0
  private readonly last: number[] = []

  constructor(private readonly gl: WebGL2RenderingContext) { this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerExt | null }

  /** Oxirgi o'lchovlarning o'rtasi: bitta og'ir kadr xulosani o'zgartirmaydi. O'lchov yetarli bo'lguncha 0: xulosa chiqarishga hali erta. */
  get ms(): number { return !this.ext ? Infinity : this.last.length < 5 ? 0 : [...this.last].sort((a, b) => a - b)[this.last.length >> 1] }
  reset(): void { this.last.length = 0 }

  /** Har beshinchi kadr o'lchanadi; javob bir necha kadr keyin keladi. */
  begin(): void {
    const { gl, ext } = this
    if (!ext) return
    if (this.query && !this.open && gl.getQueryParameter(this.query, gl.QUERY_RESULT_AVAILABLE)) {
      if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) this.last.push(gl.getQueryParameter(this.query, gl.QUERY_RESULT) / 1e6)
      if (this.last.length > 9) this.last.shift()
      gl.deleteQuery(this.query)
      this.query = null
    }
    if (this.query || ++this.turn % 5) return
    this.query = gl.createQuery()
    if (!this.query) return
    gl.beginQuery(ext.TIME_ELAPSED_EXT, this.query)
    this.open = true
  }

  end(): void {
    if (!this.open) return
    this.gl.endQuery(this.ext!.TIME_ELAPSED_EXT)
    this.open = false
  }
}
