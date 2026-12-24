/**
 * Colour rules: you are teal and white, enemies rust and red, gains green, warnings yellow,
 * powers and crates purple. Nothing else may use these.
 */
export const COLORS = {
  player: 0x2dd4bf,
  playerLight: 0xe6fffb,
  enemyLight: 0xffb199,
  bad: 0xef4444,
  good: 0x22c55e,
  goodLight: 0xbbf7d0,
  neutral: 0x94a3b8,
  /** Bars of plating that has to go before the health behind it. */
  armor: 0xcbd5e1,
  warning: 0xfacc15,
  power: 0x8b7bd8,
  powerLight: 0xddd6fe,
  white: 0xffffff,
  ink: 0x14161a,
  /** The interface: bare steel, and what is sunk into it. */
  plate: 0x3d4752,
  plateDark: 0x232a32,
  /** Laid over a car that is still to be won: little more than its outline shows. */
  shadow: 0x262d35,
  /** The garage wall. */
  garage: 0x4d5964,
  /** Lightning, pulses and whatever they slow: your side's teal at its brightest. */
  spark: 0xa5f3fc,
  /** Added to whatever is stunned or slowed. */
  chill: 0x0c3a4e,
} as const;

/** The same ink as `COLORS.ink`, for canvas painting. */
export const INK = '#14161a';

export const DEPTH = {
  road: 2,
  marks: 3,
  warning: 4,
  props: 5,
  lightning: 6,
  beams: 7,
  dust: 8,
  shadows: 9,
  barricade: 10,
  fires: 11,
  gate: 12,
  lance: 13,
  bullets: 14,
  crate: 16,
  vehicle: 17,
  raiders: 18,
  /** Turning just outside the squad, over the raiders they cut. */
  blades: 19,
  car: 20,
  squad: 21,
  squadAhead: 18.5,
  /** Plates, shields and other gear that must show over the squad. */
  gear: 22,
  drone: 23,
  effects: 24,
  weather: 25,
  labels: 26,
  floaters: 28,
  hud: 40,
  overlay: 300,
  modal: 400,
  toast: 600,
} as const;
