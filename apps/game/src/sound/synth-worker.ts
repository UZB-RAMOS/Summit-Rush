import { synthesize, type Order } from './synth.ts'

// Alohida oqim: ovoz yasalayotganda o'yin kadr tashlamaydi.
const port = self as unknown as { onmessage: (e: MessageEvent<{ id: number; order: Order }>) => void; postMessage(message: unknown, transfer: Transferable[]): void }
port.onmessage = ({ data: { id, order } }) => {
  const x = synthesize(order)
  port.postMessage({ id, x }, [x.buffer])
}
