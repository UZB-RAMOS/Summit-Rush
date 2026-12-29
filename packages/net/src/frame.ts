/** Mashinaning bir lahzadagi holati. Soniyasiga 20 marta yuriladi, shuning uchun matn emas, 43 bayt. */
export interface Frame {
  /** Poyga boshidan o'tgan fizika qadamlari (1/120 s). */
  tick: number
  /** Startdan eng uzoq borilgan masofa, metr. */
  metres: number
  state: FrameState
  /** Kuzov x, y, burchak; old g'ildirak x, y; orqa g'ildirak x, y; yo'l o'rtasidan yonga, yonga burilish burchagi. */
  v: [number, number, number, number, number, number, number, number, number]
}
export const FRAME_STATES = ['running', 'crashed', 'empty', 'finished'] as const
export type FrameState = (typeof FRAME_STATES)[number]

/** Frame.v dagi sonlar. */
export const PLACE = 9
export const FRAME_BYTES = 7 + PLACE * 4

export function writeFrame(view: DataView, at: number, f: Frame): void {
  view.setUint32(at, f.tick)
  view.setUint16(at + 4, Math.min(65_535, Math.max(0, Math.floor(f.metres))))
  view.setUint8(at + 6, FRAME_STATES.indexOf(f.state))
  f.v.forEach((n, i) => view.setFloat32(at + 7 + i * 4, n))
}

/** Buzilgan yoki chegaradan chiqqan holat — null. */
export function readFrame(view: DataView, at = 0): Frame | null {
  if (at + FRAME_BYTES > view.byteLength) return null
  const v = Array.from({ length: PLACE }, (_, i) => view.getFloat32(at + 7 + i * 4)) as Frame['v']
  const state = FRAME_STATES[view.getUint8(at + 6)]
  if (!state || v.some((n) => !Number.isFinite(n) || Math.abs(n) > 20_000)) return null
  return { tick: view.getUint32(at), metres: view.getUint16(at + 4), state, v }
}

export function packFrame(f: Frame): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(FRAME_BYTES)
  writeFrame(new DataView(bytes.buffer), 0, f)
  return bytes
}

/** Serverdan keladigan to'plam: har o'yinchi uchun xona ichidagi raqami va holati. */
export function packFrames(list: { slot: number; frame: Frame }[]): Uint8Array<ArrayBuffer> {
  const bytes = new Uint8Array(list.length * (FRAME_BYTES + 1))
  const view = new DataView(bytes.buffer)
  list.forEach(({ slot, frame }, i) => {
    view.setUint8(i * (FRAME_BYTES + 1), slot)
    writeFrame(view, i * (FRAME_BYTES + 1) + 1, frame)
  })
  return bytes
}

export function readFrames(buffer: ArrayBuffer): { slot: number; frame: Frame }[] {
  const view = new DataView(buffer)
  const out: { slot: number; frame: Frame }[] = []
  for (let at = 0; at + FRAME_BYTES < view.byteLength; at += FRAME_BYTES + 1) {
    const frame = readFrame(view, at + 1)
    if (frame) out.push({ slot: view.getUint8(at), frame })
  }
  return out
}
