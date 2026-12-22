import { HULLS } from './hulls.ts'

export interface CarSpec {
  id: string
  name: string
  /** Garajdagi qisqa tavsif. */
  about: string
  /** Tanga. 0 — boshidan ochiq. */
  price: number
  /** Ko'rsatish uchun: ot kuchi. Fizika engine.curve dan hisoblaydi. */
  horsepower: number
  /** kg, g'ildiraklar bilan to'liq massa */
  mass: number
  /** kg·m², kuzovning og'irlik markazi atrofida */
  inertia: number
  /** Kuzov koordinatasi: (0,0) — o'qlar o'rtasi, o'q balandligida. */
  com: { x: number; y: number }
  axle: { front: number; rear: number }
  wheel: { radius: number; mass: number }
  suspension: { droop: number; bump: number; frequencyHz: number; damping: number }
  engine: { curve: [rpm: number, nm: number][]; idle: number; redline: number }
  gears: number[]
  reverse: number
  final: number
  drive: { front: number; rear: number }
  brakeTorque: { front: number; rear: number }
  grip: number
  /** Kuchli mashinalarda: g'ildirak shundan tez sirpansa (m/s), dvigatel kuchi kamayadi. 0 — yo'q. */
  slipLimit: number
  dragArea: number
  downforceArea: number
  /** Bak: to'liq gazda necha soniyaga yetadi. */
  tank: number
  /** Havodagi burilish tezlanishi (rad/s²) va eng katta burchak tezligi (rad/s). */
  air: { accel: number; maxSpin: number }
  /** To'qnashuv shakllari, kuzov koordinatasida (tools/hulls.ts hisoblaydi). */
  hull: [number, number][]
  cabin: [number, number][]
}

/** Dvigatel egri chizig'i: past aylanishda kuchsiz, o'rtada tekis, oxirida ot kuchiga mos tushadi. */
function engine(horsepower: number, nm: number, redline: number, idle = 850): CarSpec['engine'] {
  const top = Math.round((horsepower * 735.5) / ((redline * 0.88 * 6.2832) / 60))
  return {
    idle, redline,
    curve: [[800, Math.round(nm * 0.52)], [Math.round(redline * 0.26), Math.round(nm * 0.85)], [Math.round(redline * 0.42), nm],
      [Math.round(redline * 0.66), nm], [Math.round(redline * 0.88), Math.min(nm, top)], [redline, Math.round(Math.min(nm, top) * 0.86)]],
  }
}

export const CARS = {
  cityCoupe: {
    id: 'velkor-city-coupe',
    name: 'Velkor City Coupe',
    about: 'Yengil va kechirimli. Birinchi mashina.',
    price: 0,
    horsepower: 130,
    mass: 1100,
    inertia: 1350,
    com: { x: 0.12, y: 0.2 },
    axle: { front: 1.24, rear: -1.22 },
    wheel: { radius: 0.33, mass: 36 },
    suspension: { droop: 0.08, bump: 0.08, frequencyHz: 1.7, damping: 0.42 },
    engine: {
      // 130 o.k. ≈ 96 kVt, 5800 ayl/daq da
      curve: [[800, 95], [1800, 140], [3200, 166], [4500, 172], [5800, 158], [6500, 135]],
      idle: 850,
      redline: 6500,
    },
    gears: [3.6, 2.12, 1.46, 1.1, 0.87],
    reverse: 3.4,
    final: 4.1,
    drive: { front: 1, rear: 0 },
    brakeTorque: { front: 2300, rear: 1250 },
    grip: 1.0,
    slipLimit: 0,
    dragArea: 0.66,
    downforceArea: 0.05,
    tank: 26,
    air: { accel: 3.4, maxSpin: 3.6 },
    hull: [[-1.84, 0], [-1.95, 0.36], [-1.72, 0.51], [-1.2, 0.54], [1.2, 0.47], [1.66, 0.35], [2.02, 0.07], [1.92, -0.11], [-1.72, -0.1]],
    cabin: [[-1.4, 0.52], [-0.7, 0.84], [0.05, 0.87], [0.85, 0.48]],
  },
  sedan: {
    id: 'velkor-sedan',
    name: 'Velkor Sedan',
    about: 'Tejamkor va barqaror. Bitta bakda uzoqqa boradi.',
    price: 8_000,
    horsepower: 190,
    mass: 1450,
    inertia: 2250,
    com: { x: 0.14, y: 0.24 },
    axle: { front: 1.36, rear: -1.34 },
    wheel: { radius: 0.33, mass: 38 },
    suspension: { droop: 0.09, bump: 0.09, frequencyHz: 1.55, damping: 0.45 },
    engine: engine(190, 290, 6200),
    gears: [3.7, 2.15, 1.45, 1.08, 0.85, 0.7],
    reverse: 3.4,
    final: 3.9,
    drive: { front: 1, rear: 0 },
    brakeTorque: { front: 3000, rear: 1700 },
    grip: 1.03,
    slipLimit: 6,
    dragArea: 0.64,
    downforceArea: 0.05,
    tank: 36,
    air: { accel: 3.0, maxSpin: 3.2 },
    ...HULLS.sedan,
  },
  offroad: {
    id: 'velkor-off-road',
    name: 'Velkor Off-road',
    about: 'Baland pikap. Tosh va tuproqni sezmaydi, asfaltda sekin.',
    price: 20_000,
    horsepower: 240,
    mass: 1900,
    inertia: 3300,
    com: { x: 0.12, y: 0.26 },
    axle: { front: 1.5, rear: -1.5 },
    wheel: { radius: 0.4, mass: 52 },
    suspension: { droop: 0.15, bump: 0.14, frequencyHz: 1.35, damping: 0.42 },
    engine: engine(240, 480, 4800),
    gears: [4.1, 2.4, 1.55, 1.15, 0.9],
    reverse: 3.8,
    final: 3.9,
    drive: { front: 0.5, rear: 0.5 },
    brakeTorque: { front: 3600, rear: 2600 },
    grip: 1.14,
    slipLimit: 5,
    dragArea: 1.05,
    downforceArea: 0.02,
    tank: 31,
    air: { accel: 2.9, maxSpin: 3.0 },
    ...HULLS.offroad,
  },
  drift: {
    id: 'velkor-drift',
    name: 'Velkor Drift',
    about: 'Keng kupe, orqa yuritma. Gazni tez bossangiz, orqasi sirpanadi.',
    price: 35_000,
    horsepower: 420,
    mass: 1500,
    inertia: 2500,
    com: { x: 0.02, y: 0.21 },
    axle: { front: 1.42, rear: -1.41 },
    wheel: { radius: 0.36, mass: 42 },
    suspension: { droop: 0.08, bump: 0.08, frequencyHz: 1.85, damping: 0.45 },
    engine: engine(420, 560, 6800),
    gears: [3.4, 2.1, 1.48, 1.13, 0.9, 0.74],
    reverse: 3.2,
    final: 3.4,
    drive: { front: 0, rear: 1 },
    brakeTorque: { front: 3600, rear: 2100 },
    grip: 1.08,
    slipLimit: 5,
    dragArea: 0.66,
    downforceArea: 0.18,
    tank: 26,
    air: { accel: 4.3, maxSpin: 4.6 },
    ...HULLS.drift,
  },
  solenne: {
    id: 'aurex-solenne-gt',
    name: 'Aurex Solenne GT',
    about: 'To‘rt eshikli uzun yoy. Uzoq masofaga tez va silliq.',
    price: 60_000,
    horsepower: 560,
    mass: 1850,
    inertia: 3500,
    com: { x: 0.06, y: 0.22 },
    axle: { front: 1.48, rear: -1.47 },
    wheel: { radius: 0.36, mass: 44 },
    suspension: { droop: 0.09, bump: 0.09, frequencyHz: 1.6, damping: 0.48 },
    engine: engine(560, 780, 6600),
    gears: [3.5, 2.15, 1.52, 1.16, 0.92, 0.75],
    reverse: 3.2,
    final: 3.2,
    drive: { front: 0.35, rear: 0.65 },
    brakeTorque: { front: 4300, rear: 2700 },
    grip: 1.13,
    slipLimit: 4,
    dragArea: 0.64,
    downforceArea: 0.25,
    tank: 33,
    air: { accel: 3.3, maxSpin: 3.6 },
    ...HULLS.solenne,
  },
  monolit: {
    id: 'aurex-monolit',
    name: 'Aurex Monolit',
    about: 'Qutidek og‘ir yo‘ltanlamas. Hamma joydan o‘tadi, benzinni ko‘p yeydi.',
    price: 110_000,
    horsepower: 585,
    mass: 2550,
    inertia: 5000,
    com: { x: 0.06, y: 0.3 },
    axle: { front: 1.45, rear: -1.44 },
    wheel: { radius: 0.41, mass: 58 },
    suspension: { droop: 0.14, bump: 0.13, frequencyHz: 1.4, damping: 0.46 },
    engine: engine(585, 850, 6300),
    gears: [3.9, 2.35, 1.6, 1.2, 0.94, 0.77],
    reverse: 3.6,
    final: 3.6,
    drive: { front: 0.45, rear: 0.55 },
    brakeTorque: { front: 5600, rear: 3900 },
    grip: 1.2,
    slipLimit: 4,
    dragArea: 1.25,
    downforceArea: 0.02,
    tank: 25,
    air: { accel: 2.7, maxSpin: 2.8 },
    ...HULLS.monolit,
  },
  piuma: {
    id: 'aerenza-piuma',
    name: 'Aerenza Piuma',
    about: 'Yengil giperkar. Tezlikda yerga yopishib yuradi.',
    price: 300_000,
    horsepower: 864,
    mass: 1280,
    inertia: 2050,
    com: { x: -0.06, y: 0.16 },
    axle: { front: 1.4, rear: -1.39 },
    wheel: { radius: 0.36, mass: 38 },
    suspension: { droop: 0.08, bump: 0.075, frequencyHz: 2.0, damping: 0.5 },
    engine: engine(864, 1050, 7000),
    gears: [3.1, 2.0, 1.47, 1.15, 0.93, 0.77],
    reverse: 3.0,
    final: 2.9,
    drive: { front: 0, rear: 1 },
    brakeTorque: { front: 3500, rear: 2600 },
    grip: 1.24,
    slipLimit: 3.5,
    dragArea: 0.62,
    downforceArea: 0.8,
    tank: 27,
    air: { accel: 4.6, maxSpin: 4.6 },
    ...HULLS.piuma,
  },
  tovron: {
    id: 'tovron-x16',
    name: 'Tovron X16',
    about: 'Eng tez va eng qimmat. O‘n olti silindr, tormoz yo‘li uzun.',
    price: 400_000,
    horsepower: 1600,
    mass: 1980,
    inertia: 3500,
    com: { x: -0.04, y: 0.17 },
    axle: { front: 1.36, rear: -1.35 },
    wheel: { radius: 0.37, mass: 48 },
    suspension: { droop: 0.08, bump: 0.08, frequencyHz: 1.9, damping: 0.5 },
    engine: engine(1600, 1700, 6900),
    gears: [2.9, 1.95, 1.45, 1.14, 0.93, 0.78, 0.66],
    reverse: 2.9,
    final: 2.8,
    drive: { front: 0.4, rear: 0.6 },
    brakeTorque: { front: 4300, rear: 3000 },
    grip: 1.27,
    slipLimit: 3.5,
    dragArea: 0.72,
    downforceArea: 0.7,
    tank: 23,
    air: { accel: 3.7, maxSpin: 3.9 },
    ...HULLS.tovron,
  },
} satisfies Record<string, CarSpec>

export type CarKey = keyof typeof CARS
export const CAR_KEYS = Object.keys(CARS) as CarKey[]
export const carById = (id: string): CarSpec | undefined => Object.values<CarSpec>(CARS).find((c) => c.id === id)
