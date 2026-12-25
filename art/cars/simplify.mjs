// To'rni soddalashtiradi: normal ham hisobga olinadi, shuning uchun lakdagi aks silliq qoladi.
import { readFileSync, writeFileSync } from 'node:fs'
import { MeshoptSimplifier as S } from 'meshoptimizer'

const [, , from, to, error, bend] = process.argv
const raw = readFileSync(from)
const all = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)
const [nv, nt] = new Uint32Array(all, 0, 2)
const pos = new Float32Array(all, 8, nv * 3)
const nor = new Float32Array(all, 8 + nv * 12, nv * 3)
const index = new Uint32Array(all, 8 + nv * 24, nt * 3)
await S.ready
const w = Number(bend)
const [out] = S.simplifyWithAttributes(index, pos, 3, nor, 3, [w, w, w], null, 0, Number(error), ['ErrorAbsolute'])
writeFileSync(to, Buffer.from(out.buffer, out.byteOffset, out.byteLength))
