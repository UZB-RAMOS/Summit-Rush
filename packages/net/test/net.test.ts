import { FACTORY } from '@sr/content'
import { expect, test } from 'vitest'
import { cleanCode, CODE_LETTERS, FRAME_BYTES, isName, makeName, MAX_PLAYERS, nameText, packFrame, packFrames, PRIZES, readClient, readFrame, readFrames, shortName, SLOT_COLORS, type Frame } from '../src/index.ts'

const frame: Frame = { tick: 4321, metres: 812, state: 'running', v: [812.25, 14.5, -0.25, 813.5, 14, 811, 14.25, -5.25, 0.125] }

test('holat baytlarga aylanib, aynan qaytadi', () => {
  expect(packFrame(frame).byteLength).toBe(FRAME_BYTES)
  expect(readFrame(new DataView(packFrame(frame).buffer))).toEqual(frame)
  const two = packFrames([{ slot: 0, frame }, { slot: 5, frame: { ...frame, tick: 1, state: 'finished' } }])
  expect(readFrames(two.buffer)).toEqual([{ slot: 0, frame }, { slot: 5, frame: { ...frame, tick: 1, state: 'finished' } }])
  expect(readFrames(new ArrayBuffer(0))).toEqual([])
})

test('buzilgan holat qabul qilinmaydi', () => {
  const broken = (change: (v: DataView) => void) => {
    const view = new DataView(packFrame(frame).buffer)
    change(view)
    return readFrame(view)
  }
  expect(broken((v) => v.setFloat32(7, NaN))).toBeNull()
  expect(broken((v) => v.setFloat32(11, Infinity))).toBeNull()
  expect(broken((v) => v.setFloat32(7, 1e9))).toBeNull()
  expect(broken((v) => v.setUint8(6, 9))).toBeNull()
  expect(readFrame(new DataView(new ArrayBuffer(10)))).toBeNull()
})

test('ismlar tayyor soʻzlardan', () => {
  const low = makeName(() => 0)
  const high = makeName((n) => n - 1)
  expect([low, high].every(isName)).toBe(true)
  expect(nameText(low)).toBe('Chaqqon Burgut 10')
  expect(shortName(high)).toMatch(/^\S+ 999$/)
  for (const bad of [[0, 0], [0, 0, 5], [99, 0, 50], [0, -1, 50], [0, 0, 1000], [0.5, 0, 50], 'Ali', null]) expect(isName(bad)).toBe(false)
})

test('begona xabarlar: faqat toʻgʻri shakldagisi oʻqiladi', () => {
  const read = (m: unknown) => readClient(typeof m === 'string' ? m : JSON.stringify(m))
  for (const bad of ['', '{', 'null', '[]', '7', '{"t":"nima"}', '{"t":"__proto__"}']) expect(read(bad), bad).toBeNull()
  const key = 'a'.repeat(32)
  expect(read({ t: 'hello', v: 1, physics: 5, name: [1, 2, 300], key, ortiqcha: 1 })).toEqual({ t: 'hello', v: 1, physics: 5, name: [1, 2, 300], key })
  expect(read({ t: 'hello', v: 1, physics: 5, name: ['<b>', 2, 300] })).toBeNull()
  expect(read({ t: 'hello', v: 1, physics: 5, name: [1, 2, 300], key: '../..' })).toBeNull()
  expect(read({ t: 'join', code: ' kt-7m ' })).toEqual({ t: 'join', code: 'KT7M' })
  expect(read({ t: 'setup', map: 'oy', bots: true })).toBeNull()
  expect(read({ t: 'say', n: 99 })).toBeNull()
  expect(read({ t: 'done', code: '<script>alert(1)</script>' })).toBeNull()
  expect(read({ t: 'ghost', day: 20_000, place: 0 })).toBeNull()
  const ride = { car: 'sedan', levels: [1, 2, 3, 4, 10], style: { ...FACTORY } }
  expect(read({ t: 'ride', ride })).toEqual({ t: 'ride', ride })
  for (const wrong of [{ car: 'tank' }, { levels: [1, 2, 3, 4, 11] }, { levels: [1] }, { style: { ...FACTORY, paint: 'yoq' } }, { style: null }]) expect(read({ t: 'ride', ride: { ...ride, ...wrong } })).toBeNull()
})

test('xona kodi va oʻrinlar', () => {
  expect(cleanCode('b c-d/2 9')).toBe('BCD2')
  expect(CODE_LETTERS).not.toMatch(/[AEIOU01]/)
  expect(PRIZES).toHaveLength(MAX_PLAYERS)
  expect(new Set(SLOT_COLORS).size).toBe(MAX_PLAYERS)
})
