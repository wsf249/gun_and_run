/**
 * Colour rules: you are teal and white, enemies rust and red, gains green, warnings yellow,
 * powers and crates purple. Nothing else may use these.
 */
export const COLORS = {
  ground: 0x6b6358,
  road: 0x4b4f56,
  roadEdge: 0x8a8478,
  dash: 0x737880,
  player: 0x2dd4bf,
  playerLight: 0xe6fffb,
  enemy: 0xc2502c,
  enemyLight: 0xffb199,
  bad: 0xef4444,
  good: 0x22c55e,
  goodLight: 0xbbf7d0,
  neutral: 0x94a3b8,
  warning: 0xfacc15,
  power: 0x8b7bd8,
  powerLight: 0xddd6fe,
  white: 0xffffff,
  ink: 0x14161a,
} as const;

export const DEPTH = {
  roadside: 1,
  road: 2,
  marks: 3,
  warning: 4,
  barricade: 10,
  gate: 12,
  bullets: 14,
  crate: 16,
  vehicle: 17,
  raiders: 18,
  car: 20,
  squad: 21,
  fallen: 22,
  effects: 24,
  labels: 26,
  floaters: 28,
  hud: 40,
  overlay: 300,
} as const;
