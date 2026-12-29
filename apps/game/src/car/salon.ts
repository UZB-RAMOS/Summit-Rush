import type { CarKey } from '@sr/content'

/**
 * 30 ta mashinaning salon dizayni. Hammasi o'zimizniki: haqiqiy zavod salonlaridan nusxa olinmagan, belgilar ham o'ylab topilgan.
 * Shakllarni cockpit.ts quradi, bu yerda faqat tanlov.
 */
export type Bezel = 'round2' | 'round3' | 'single' | 'tft' | 'wide' | 'race'
export type Wheel = 'classic' | 'three' | 'flat' | 'four' | 'two' | 'yoke'
export type Vent = 'slat' | 'round' | 'slim' | 'tall'
export type Screen = 'radio' | 'inset' | 'float' | 'tall' | 'wide' | 'none'
export type Shifter = 'stick' | 'auto' | 'knob' | 'buttons' | 'lever'
export type Trim = 'gloss' | 'metal' | 'wood' | 'carbon' | 'paint' | 'cloth'
export interface Salon {
  bezel: Bezel; wheel: Wheel; vent: Vent; screen: Screen; shift: Shifter
  /** Tepa, pastki qism, bezak tasmasi, tikuv va tungi chiziq rangi. */
  top: number; low: number; trim: Trim; band: number; stitch: number; glow: number
  /** Panel shakli: chetlari haydovchiga qayrilishi, o'rtasining qabarishi, tasma balandligi va to'lqini, haydovchiga burilishi. */
  wrap: number; peak: number; tall: number; wave: number; tilt: number
  /** Asbob shkalasi rangi */
  dial: number
}
type Row = [Bezel, Wheel, Vent, Screen, Shifter, top: number, low: number, Trim, band: number, stitch: number, glow: number, wrap: number, peak: number, tall: number, wave: number, tilt: number, dial: number]
const of = ([bezel, wheel, vent, screen, shift, top, low, trim, band, stitch, glow, wrap, peak, tall, wave, tilt, dial]: Row): Salon => ({ bezel, wheel, vent, screen, shift, top, low, trim, band, stitch, glow, wrap, peak, tall, wave, tilt, dial })

export const SALONS: Record<CarKey, Salon> = {
  // Shahar mashinalari: sodda plastik, ikki xil rang.
  cityCoupe: of(['single', 'three', 'round', 'inset', 'stick', 0x1d2024, 0x2b2f35, 'paint', 0x3f8fc4, 0x6fb7e0, 0x4db4ff, 0.05, 0.02, 0.1, 0.02, 0, 0x5cc8ff]),
  nexia: of(['round2', 'classic', 'slat', 'radio', 'stick', 0x3b3c3e, 0x55534f, 'gloss', 0x26282a, 0x55534f, 0x59d18a, 0, 0, 0.07, 0, 0, 0x8fe3a8]),
  gentra: of(['round3', 'four', 'slat', 'inset', 'auto', 0x232323, 0x6f6352, 'wood', 0x5b3620, 0x8f8068, 0xffb25c, 0.03, 0.01, 0.075, 0.01, 0, 0xffc98a]),
  cobalt: of(['single', 'three', 'round', 'radio', 'stick', 0x26282b, 0x3a3d41, 'metal', 0x9aa0a5, 0x3a3d41, 0x6fd6ff, 0.02, 0.03, 0.08, 0.015, 0, 0x8fdcff]),
  malibu: of(['round2', 'three', 'slim', 'float', 'auto', 0x1a1b1d, 0x4a2f22, 'metal', 0xa9aeb3, 0x9b6b4a, 0x4fd0ff, 0.09, 0, 0.09, 0.03, 0, 0xbfe9ff]),
  sedan: of(['tft', 'three', 'slim', 'float', 'knob', 0x17181a, 0x8a7a66, 'gloss', 0x111214, 0xc9b594, 0xffffff, 0.06, 0, 0.085, 0.01, 0.03, 0xe9f3ff]),
  camaro: of(['round2', 'flat', 'round', 'inset', 'stick', 0x141516, 0x1b1c1e, 'carbon', 0x2a2c2f, 0xffc21a, 0xffb000, 0.02, 0.035, 0.1, 0, 0.05, 0xffd257]),
  offroad: of(['round2', 'four', 'tall', 'inset', 'lever', 0x24272a, 0x3a4038, 'metal', 0x6d757a, 0xb8622a, 0xff8a3c, 0, 0.03, 0.13, 0, 0, 0xffb27a]),
  supra: of(['tft', 'three', 'slim', 'float', 'auto', 0x131416, 0x241516, 'carbon', 0x25282b, 0xe0452a, 0xff5533, 0.04, 0, 0.075, 0.01, 0.07, 0xff9a7d]),
  cruiser: of(['round2', 'four', 'tall', 'tall', 'auto', 0x2a221c, 0x7d6248, 'wood', 0x4a2a16, 0xd2b48c, 0xffd9a0, 0.03, 0.02, 0.12, 0, 0, 0xffe2b8]),
  escalade: of(['wide', 'four', 'slim', 'wide', 'auto', 0x17181b, 0xb8a78f, 'wood', 0x2f2119, 0xe6d6ba, 0xbfd8ff, 0.08, 0, 0.1, 0.01, 0, 0xdbe9ff]),
  regent: of(['wide', 'two', 'slim', 'wide', 'buttons', 0x1b1e2a, 0xd8cdbb, 'wood', 0x3a281c, 0xf0e6d2, 0x8a7bff, 0.13, 0, 0.11, 0.035, 0, 0xc9d2ff]),
  karvon: of(['tft', 'three', 'tall', 'float', 'lever', 0x202326, 0x54462f, 'metal', 0x7f8488, 0xd9a441, 0xffc45c, 0.01, 0.02, 0.115, 0, 0, 0xffdf9c]),
  m8: of(['tft', 'three', 'slat', 'inset', 'auto', 0x111215, 0x1c2f5e, 'carbon', 0x202326, 0x5b8cff, 0x3f7bff, 0.05, 0.01, 0.08, 0.015, 0.09, 0x9fbfff]),
  monolit: of(['wide', 'three', 'round', 'wide', 'buttons', 0x141414, 0x6b1a1c, 'metal', 0xb4b8bb, 0xd8b36a, 0xff4a4a, 0, 0, 0.13, 0, 0, 0xffffff]),
  solenne: of(['round2', 'three', 'round', 'inset', 'buttons', 0x1c1a19, 0x7a3b22, 'wood', 0x2a1a12, 0xe2c08c, 0xffc890, 0.07, 0.03, 0.09, 0.025, 0, 0xfff0d6]),
  vetta: of(['round3', 'flat', 'slat', 'inset', 'stick', 0x101112, 0x18191b, 'carbon', 0x232629, 0xd9202a, 0xff2d3a, 0, 0.01, 0.075, 0, 0.02, 0xffffff]),
  palladio: of(['round2', 'four', 'round', 'inset', 'knob', 0x16241d, 0xcdb48c, 'wood', 0x5e3a1e, 0x2f5b45, 0xffe0a8, 0.1, 0.04, 0.095, 0.04, 0, 0xfff2d2]),
  hyper: of(['tft', 'flat', 'slat', 'tall', 'buttons', 0x0f1011, 0x141516, 'carbon', 0x1f2224, 0x7fe03a, 0x86ff3c, 0.03, 0.02, 0.085, -0.03, 0.03, 0xb6ff7a]),
  sado: of(['single', 'three', 'round', 'none', 'auto', 0x1a1715, 0x8c2f22, 'metal', 0xc2c6c9, 0xf0d9b8, 0xffe9c9, 0.04, 0.02, 0.07, 0.01, 0.05, 0xfff7e6]),
  serenat: of(['round3', 'two', 'round', 'inset', 'lever', 0x1a2036, 0xe2dccf, 'wood', 0x6a4022, 0x2d3a66, 0xdfe6ff, 0, 0.01, 0.12, 0, 0, 0xf4f1e6]),
  aventador: of(['race', 'flat', 'tall', 'tall', 'buttons', 0x111015, 0x2b1540, 'carbon', 0x222027, 0xa25bff, 0xb04cff, 0.02, 0.05, 0.1, -0.05, 0, 0xe0c2ff]),
  vespero: of(['single', 'flat', 'round', 'none', 'buttons', 0x141313, 0x74161a, 'carbon', 0x242223, 0xffd34a, 0xff3b3b, 0.08, 0.01, 0.08, -0.02, 0.06, 0xffe04a]),
  zarba: of(['race', 'flat', 'slim', 'wide', 'buttons', 0x100f0f, 0x1d1a19, 'carbon', 0x2a2623, 0xff7a1f, 0xff7a1f, 0.06, 0.03, 0.09, -0.04, 0.02, 0xffa866]),
  trassa: of(['race', 'yoke', 'round', 'none', 'buttons', 0x0f1012, 0x15171a, 'carbon', 0x26292d, 0xff6a13, 0xff6a13, 0, 0, 0.06, 0, 0.03, 0xffc39a]),
  impuls: of(['tft', 'flat', 'slim', 'tall', 'knob', 0x10151b, 0x1a3a5e, 'cloth', 0x2a4d75, 0x59b7ff, 0x2fa8ff, 0.1, 0, 0.095, 0.045, 0, 0xa8dcff]),
  piuma: of(['round3', 'flat', 'round', 'none', 'stick', 0x2a2521, 0xb56f3a, 'metal', 0xc9c4ba, 0xf3e3c8, 0xffe7bf, 0, 0.05, 0.075, 0.02, 0, 0xfff4dd]),
  parsek: of(['race', 'two', 'slim', 'tall', 'buttons', 0x15181c, 0x3b4148, 'carbon', 0x2d3238, 0xff8c2e, 0xffa24a, 0.12, 0, 0.08, -0.03, 0, 0xffd0a0]),
  libellula: of(['race', 'yoke', 'slim', 'none', 'buttons', 0x0d1514, 0x12302c, 'carbon', 0x1c2b29, 0x3ff0cf, 0x2dffd6, 0.14, 0, 0.055, 0.02, 0, 0x9dffea]),
  tovron: of(['round3', 'three', 'slim', 'none', 'knob', 0x191512, 0x9a5a2c, 'metal', 0xd4c7b2, 0xf5dcb4, 0xffcf8f, 0.05, 0.05, 0.065, -0.05, 0, 0xfff0d2]),
}
