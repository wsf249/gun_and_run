/**
 * World units. One x unit is one logical pixel at the car; `z` is the distance ahead of the car.
 * Every device plays on this same road and the view stretches it to the screen, so scores compare.
 */
export const ROAD_HALF_WIDTH = 330;
/** Things appear this far ahead, just past the top of the screen. */
export const SIGHT = 1040;
/** Bullets reach this far, so everything worth shooting is already on screen. */
export const GUN_RANGE = 940;
/** Things are removed once they are this far behind the car. */
export const BEHIND = -420;
export const CAR_HALF_WIDTH = 30;
export const CAR_HALF_LENGTH = 48;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SLOT_SPACING = 13.5;
/** Slots skipped in the middle of the squad so nobody stands on the car. */
export const SQUAD_CORE_SLOTS = 10;
export const PACK_CORE_SLOTS = 0.5;

export interface Point {
  x: number;
  z: number;
}

/** Something on the road. `prev*` is where it was one step ago, for smoothing drawn positions. */
export interface Body extends Point {
  readonly id: number;
  prevX: number;
  prevZ: number;
}

/** Place `index` in a crowd, relative to its middle. */
export function slotOffset(index: number, coreSlots: number): Point {
  const radius = SLOT_SPACING * Math.sqrt(index + coreSlots);
  const angle = index * GOLDEN_ANGLE;
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius };
}

export function crowdRadius(count: number, coreSlots: number): number {
  return count <= 0 ? 0 : SLOT_SPACING * Math.sqrt(count + coreSlots) + 6;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
