import { decodeReplay, DT, ReplayRun } from '@sr/sim'

export interface Verdict { ok: boolean; metres: number; ms: number }

/** Yozuvni o'yindagi fizikada qayta haydaydi: masofa ham, vaqt ham o'yinchi aytganidek chiqishi shart. */
export function verify(code: string): Verdict {
  const bad = { ok: false, metres: 0, ms: 0 }
  const read = decodeReplay(code)
  if (!read) return bad
  const run = new ReplayRun(read.replay)
  while (run.step());
  const { status, distance, tick } = run.sim.state
  run.sim.free()
  const metres = Math.floor(Math.min(distance, read.replay.length))
  return status !== 'running' && metres === read.metres && tick === read.replay.ticks ? { ok: true, metres, ms: tick * DT * 1000 } : bad
}
