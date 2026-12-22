export interface CarSpec {
  id: string
  name: string
  /** kg, g'ildiraklarsiz emas — to'liq massa */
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
  dragArea: number
  downforceArea: number
  /** Havodagi burilish tezlanishi (rad/s²) va eng katta burchak tezligi (rad/s). */
  air: { accel: number; maxSpin: number }
  /** To'qnashuv shakllari, kuzov koordinatasida. */
  hull: [number, number][]
  cabin: [number, number][]
}

export const CARS = {
  cityCoupe: {
    id: 'velkor-city-coupe',
    name: 'Velkor City Coupe',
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
    dragArea: 0.66,
    downforceArea: 0.05,
    air: { accel: 3.4, maxSpin: 3.6 },
    hull: [[-1.84, 0], [-1.95, 0.36], [-1.72, 0.51], [-1.2, 0.54], [1.2, 0.47], [1.66, 0.35], [2.02, 0.07], [1.92, -0.11], [-1.72, -0.1]],
    cabin: [[-1.4, 0.52], [-0.7, 0.84], [0.05, 0.87], [0.85, 0.48]],
  },
} satisfies Record<string, CarSpec>
