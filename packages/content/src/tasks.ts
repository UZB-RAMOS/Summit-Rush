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
  { stat: 'metres', goal: 'Jami {n} km yuring', unit: 'km', steps: [[5, 500], [25, 1500], [100, 5000], [300, 12_000], [1000, 40_000]] },
  { stat: 'finishes', goal: 'Marraga {n} marta yeting', unit: '', steps: [[1, 800], [10, 5000], [40, 15_000], [100, 40_000]] },
  { stat: 'flips', goal: 'Havoda {n} marta aylaning', unit: '', steps: [[1, 300], [10, 1200], [50, 4000], [200, 12_000]] },
  { stat: 'clean', goal: '{n} marta toza qoʻning', unit: '', steps: [[3, 400], [25, 2000], [100, 6000]] },
  { stat: 'air', goal: 'Bir sakrashda {n} soniya uching', unit: 's', steps: [[2, 400], [3, 1500], [4, 4000]] },
  { stat: 'speed', goal: 'Tezlikni {n} km/soatga yetkazing', unit: 'km/soat', steps: [[100, 400], [150, 1500], [200, 5000]] },
  { stat: 'cans', goal: '{n} ta kanistr oling', unit: '', steps: [[10, 300], [60, 2000], [250, 7000]] },
  { stat: 'bridges', goal: 'Eski koʻprikdan {n} marta oʻting', unit: '', steps: [[10, 300], [100, 2000], [500, 7000]] },
  { stat: 'coins', goal: 'Yoʻldan {n} tanga yigʻing', unit: '', steps: [[5000, 500], [50_000, 4000], [250_000, 15_000]] },
  { stat: 'daily', goal: 'Kunlik trassaga {n} marta chiqing', unit: '', steps: [[1, 500], [5, 2500], [20, 9000]] },
  { stat: 'cars', goal: 'Garajda {n} ta mashina boʻlsin', unit: '', steps: [[2, 1000], [5, 5000], [10, 15_000], [28, 100_000]] },
  { stat: 'maps', goal: '{n} ta xaritani oxirigacha yuring', unit: '', steps: [[1, 1000], [3, 5000], [6, 20_000]] },
  { stat: 'upgrades', goal: '{n} ta yaxshilash oʻrnating', unit: '', steps: [[3, 300], [15, 2000], [50, 8000]] },
  { stat: 'styled', goal: 'Tuningdan {n} ta qism oling', unit: '', steps: [[1, 300], [6, 1500], [20, 6000]] },
  { stat: 'races', goal: 'Onlayn {n} marta poyga qiling', unit: '', steps: [[1, 800], [10, 4000], [50, 15_000]] },
  { stat: 'wins', goal: 'Onlayn {n} marta birinchi boʻling', unit: '', steps: [[1, 1000], [5, 4000], [25, 15_000]] },
]

/**
 * Kunlik sovg'a: har kirilgan kuni keyingi pog'ona. Kun qoldirilsa hech narsa yo'qolmaydi,
 * o'yinchi to'xtagan joyidan davom etadi; yettinchidan keyin boshidan.
 */
export const GIFTS = [300, 400, 500, 700, 900, 1200, 3000]
