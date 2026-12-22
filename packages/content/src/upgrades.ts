import type { CarSpec } from './cars.ts'

export const MAX_LEVEL = 10
export const UPGRADES = [
  { key: 'engine', name: 'Dvigatel', hint: 'tezroq tezlanadi' },
  { key: 'tyres', name: 'Shina', hint: 'yerni qattiqroq ushlaydi' },
  { key: 'suspension', name: 'Osma', hint: 'yumshoqroq qo‘nadi' },
  { key: 'tank', name: 'Bak', hint: 'benzin uzoqroq yetadi' },
  { key: 'aero', name: 'Aerodinamika', hint: 'barqaror, havoda chaqqon' },
] as const
/** UPGRADES tartibidagi darajalar, har biri 0…10. */
export type Levels = [number, number, number, number, number]
export const NO_UPGRADES: Levels = [0, 0, 0, 0, 0]

/** Keyingi darajaning narxi. Qimmat mashinaning ehtiyot qismi ham qimmat. */
export function upgradeCost(car: CarSpec, level: number): number {
  return Math.round(((400 + car.price * 0.015) * 1.35 ** level) / 50) * 50
}

/** Darajalarni mashina raqamlariga aylantiradi. Faqat ko'paytirish: hamma qurilmada natija bir xil. */
export function upgraded(car: CarSpec, [e, t, s, f, a]: Levels): CarSpec {
  return {
    ...car,
    engine: { ...car.engine, curve: car.engine.curve.map(([rpm, nm]) => [rpm, nm * (1 + 0.05 * e)]) },
    grip: car.grip * (1 + 0.025 * t),
    suspension: {
      ...car.suspension,
      bump: car.suspension.bump * (1 + 0.03 * s),
      frequencyHz: car.suspension.frequencyHz * (1 + 0.015 * s),
      damping: car.suspension.damping * (1 + 0.045 * s),
    },
    tank: car.tank * (1 + 0.07 * f),
    dragArea: car.dragArea * (1 - 0.02 * a),
    downforceArea: car.downforceArea + 0.04 * a,
    air: { accel: car.air.accel * (1 + 0.04 * a), maxSpin: car.air.maxSpin * (1 + 0.03 * a) },
  }
}
