import { parentPort } from 'node:worker_threads'
import { verify } from './verify.ts'

parentPort!.on('message', (code: string) => {
  try {
    parentPort!.postMessage(verify(code))
  } catch {
    parentPort!.postMessage({ ok: false, metres: 0, ms: 0 }) // buzilgan yozuv serverni to'xtatmaydi
  }
})
