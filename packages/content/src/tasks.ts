/** Vazifalar: har narvonning pog'onalari ketma-ket ochiladi. Muddati yo'q, hech narsa yonib ketmaydi. */
export const STATS = ['metres', 'finishes', 'flips', 'clean', 'air', 'speed', 'cans', 'bridges', 'coins', 'daily', 'cars', 'maps', 'upgrades', 'styled', 'races', 'wins'] as const
export type Stat = (typeof STATS)[number]
/** Yig'iladigan emas, eng kattasi saqlanadigan ko'rsatkichlar. */
export const PEAKS: Stat[] = ['air', 'speed']

export interface Ladder {
  stat: Stat
  /** Maqsad yozuvi: son o'rniga {n} turadi. */
  goal: string
  unit: string
  steps: [goal: number, reward: number][]
}

export const LADDERS: Ladder[] = [
  { stat: 'metres', goal: 'Jami {n} km yuring', unit: 'km', steps: [[5, 200], [25, 500], [100, 1500], [300, 4000], [1000, 12_000]] },
  { stat: 'finishes', goal: 'Marraga {n} marta yeting', unit: '', steps: [[1, 300], [10, 1500], [40, 5000], [100, 12_000]] },
  { stat: 'flips', goal: 'Havoda {n} marta aylaning', unit: '', steps: [[1, 100], [10, 400], [50, 1200], [200, 4000]] },
  { stat: 'clean', goal: '{n} marta toza qoʻning', unit: '', steps: [[3, 150], [25, 600], [100, 2000]] },
  { stat: 'air', goal: 'Bir sakrashda {n} soniya uching', unit: 's', steps: [[0.6, 100], [0.9, 400], [1.2, 1200]] },
  { stat: 'speed', goal: 'Tezlikni {n} km/soatga yetkazing', unit: 'km/soat', steps: [[100, 150], [180, 800], [280, 3000]] },
  { stat: 'cans', goal: '{n} ta kanistr oling', unit: '', steps: [[10, 100], [60, 600], [250, 2000]] },
  { stat: 'bridges', goal: 'Eski koʻprikdan {n} marta oʻting', unit: '', steps: [[10, 100], [100, 600], [500, 2000]] },
  { stat: 'coins', goal: 'Yoʻldan {n} tanga yigʻing', unit: '', steps: [[2000, 200], [20_000, 1500], [100_000, 5000]] },
  { stat: 'daily', goal: 'Kunlik trassaga {n} marta chiqing', unit: '', steps: [[1, 200], [5, 800], [20, 3000]] },
  { stat: 'cars', goal: 'Garajda {n} ta mashina boʻlsin', unit: '', steps: [[2, 500], [5, 2000], [10, 6000], [20, 20_000], [30, 80_000]] },
  { stat: 'maps', goal: '{n} ta xaritani oxirigacha yuring', unit: '', steps: [[1, 400], [3, 1500], [6, 6000], [8, 10_000]] },
  { stat: 'upgrades', goal: '{n} ta yaxshilash oʻrnating', unit: '', steps: [[3, 100], [15, 600], [50, 2500]] },
  { stat: 'styled', goal: 'Tuningdan {n} ta qism oling', unit: '', steps: [[1, 100], [6, 500], [20, 2000]] },
  { stat: 'races', goal: 'Onlayn {n} marta poyga qiling', unit: '', steps: [[1, 300], [10, 1200], [50, 5000]] },
  { stat: 'wins', goal: 'Onlayn {n} marta birinchi boʻling', unit: '', steps: [[1, 400], [5, 1200], [25, 5000]] },
]

/**
 * Kunlik mukofot: har kirilgan kuni keyingi pog'ona. Kun qoldirilsa hech narsa yo'qolmaydi,
 * o'yinchi to'xtagan joyidan davom etadi; yettinchidan keyin boshidan.
 */
export const GIFTS = [150, 200, 250, 300, 400, 500, 1000]
