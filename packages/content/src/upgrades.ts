import type { CarSpec } from './cars.ts'

export const MAX_LEVEL = 10
export const UPGRADES = [
  { key: 'engine', name: 'Dvigatel' },
  { key: 'tyres', name: 'Shina' },
  { key: 'suspension', name: 'Osma' },
  { key: 'tank', name: 'Bak' },
  { key: 'aero', name: 'Aerodinamika' },
] as const
/** UPGRADES tartibidagi darajalar, har biri 0…10. */
export type Levels = [number, number, number, number, number]
export const NO_UPGRADES: Levels = [0, 0, 0, 0, 0]

/** Keyingi darajaning narxi. Qimmat mashinaning ehtiyot qismi ham qimmat. */
export function upgradeCost(car: Pick<CarSpec, 'price'>, level: number): number {
  return Math.round(((400 + car.price * 0.007) * 1.35 ** level) / 50) * 50
}

const POWER = 0.06
/** Dvigatelning har darajasi eng yuqori tezlikni ham 2 foiz oshiradi. */
const TOP_PER_LEVEL = 0.02

/** Birga poygada hamma mashina shunchaga pasayadi: dvigatel, eng yuqori tezlik va turbo. */
export const RACE_TRIM = { power: 0.92, top: 0.94, thrust: 0.85 }

/** Do'stlar bilan poygadagi mashina: hammaniki birdek ozgina pasaytirilgan. Yengillik, osma, ushlash va bak o'zgarmaydi. */
export function raceTrim(car: CarSpec): CarSpec {
  const { power, top, thrust } = RACE_TRIM
  return {
    ...car, thrust: car.thrust * thrust,
    horsepower: Math.round(car.horsepower * power),
    top: car.top * top,
    final: car.final / top,
    engine: { ...car.engine, curve: car.engine.curve.map(([rpm, nm]) => [rpm, nm * power * top]) },
  }
}

/** Darajalarni mashina raqamlariga aylantiradi. Faqat ko'paytirish: hamma qurilmada natija bir xil. */
export function upgraded(car: CarSpec, [e, t, s, f, a]: Levels): CarSpec {
  return {
    ...car,
    horsepower: Math.round(car.horsepower * (1 + POWER * e)),
    top: car.top * (1 + TOP_PER_LEVEL * e),
    final: car.final / (1 + TOP_PER_LEVEL * e),
    engine: { ...car.engine, curve: car.engine.curve.map(([rpm, nm]) => [rpm, nm * (1 + POWER * e) * (1 + TOP_PER_LEVEL * e)]) },
    grip: car.grip * (1 + 0.035 * t),
    suspension: {
      ...car.suspension,
      bump: car.suspension.bump * (1 + 0.04 * s),
      frequencyHz: car.suspension.frequencyHz * (1 + 0.015 * s),
      damping: car.suspension.damping * (1 + 0.055 * s),
    },
    tank: car.tank * (1 + 0.1 * f),
    dragArea: car.dragArea * (1 - 0.03 * a),
    downforceArea: car.downforceArea + 0.07 * a,
    air: { accel: car.air.accel * (1 + 0.04 * a), maxSpin: car.air.maxSpin * (1 + 0.03 * a) },
  }
}
