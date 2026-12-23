import { synthesize, type Order } from './synth.ts'

interface Job { order: Order; done(x: Float32Array<ArrayBuffer>): void }

/** Ovozlarni alohida oqimda yasaydi. Brauzer oqimga ruxsat bermasa, o'sha ish asosiy oqimda bo'laklab bajariladi. */
export class Maker {
  private worker: Worker | null = null
  private readonly jobs = new Map<number, Job>()
  private next = 0
  private local = false
  private busy = false

  constructor() {
    try {
      this.worker = new Worker(new URL('./synth-worker.ts', import.meta.url), { type: 'module' })
      this.worker.onmessage = ({ data }: MessageEvent<{ id: number; x: Float32Array<ArrayBuffer> }>) => {
        this.jobs.get(data.id)?.done(data.x)
        this.jobs.delete(data.id)
      }
      this.worker.onerror = (e) => { e.preventDefault(); this.fall() }
    } catch {
      this.fall()
    }
  }

  make(order: Order): Promise<Float32Array<ArrayBuffer>> {
    return new Promise((done) => {
      const id = this.next++
      this.jobs.set(id, { order, done })
      if (this.local) void this.work()
      else this.worker!.postMessage({ id, order })
    })
  }

  /** Oqim ishlamadi: kutib turgan ishlar yo'qolmaydi. */
  private fall(): void {
    this.worker?.terminate()
    this.worker = null
    this.local = true
    void this.work()
  }

  private async work(): Promise<void> {
    if (this.busy) return
    this.busy = true
    for (const [id, job] of this.jobs) {
      this.jobs.delete(id)
      job.done(synthesize(job.order))
      await new Promise((r) => setTimeout(r, 30)) // orada bir necha kadr chiziladi
    }
    this.busy = false
  }

  get threaded(): boolean {
    return !this.local
  }
}
