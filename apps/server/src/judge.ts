import { Worker } from 'node:worker_threads'
import type { Verdict } from './verify.ts'

export interface Judge {
  /** Navbatda turgan yozuvlar. */
  readonly waiting: number
  check(code: string): Promise<Verdict>
}

/** Bitta yurishni tekshirish 1–3 soniya hisob: poygalar qotib qolmasligi uchun alohida oqimda, navbat bilan. */
export class WorkerJudge implements Judge {
  private worker: Worker | null = null
  private readonly queue: { code: string; done(v: Verdict): void }[] = []
  constructor(private readonly file: string) {}

  get waiting(): number {
    return this.queue.length
  }

  check(code: string): Promise<Verdict> {
    return new Promise((done) => {
      this.queue.push({ code, done })
      if (this.queue.length === 1) this.next()
    })
  }

  private next(): void {
    if (!this.queue.length) return
    if (!this.worker) {
      const worker = (this.worker = new Worker(this.file))
      worker.unref()
      worker.on('message', (v: Verdict) => this.settle(v))
      worker.on('error', (e) => {
        console.error('tekshiruvchi oqim toʻxtadi:', e)
        this.worker = null
        this.settle({ ok: false, metres: 0, ms: 0 })
      })
    }
    this.worker.postMessage(this.queue[0].code)
  }

  private settle(v: Verdict): void {
    this.queue.shift()?.done(v)
    this.next()
  }

  async close(): Promise<void> {
    await this.worker?.terminate()
  }
}
