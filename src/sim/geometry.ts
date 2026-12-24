/**
 * World units. One x unit is one logical pixel at the car; `z` is the distance ahead of the car.
 * Every device plays on this same road and the view stretches it to the screen, so scores compare.
 */
export const ROAD_HALF_WIDTH = 330;
/** Nobody runs off the road, so a squad at its edge is squeezed. */
export const SOLDIER_EDGE = ROAD_HALF_WIDTH - 8;
/** Things appear this far ahead, just past the top of the screen. */
export const SIGHT = 1040;
/** Bullets reach this far, so everything worth shooting is already on screen. */
export const GUN_RANGE = 940;
/** Things are removed once they are this far behind the car. */
export const BEHIND = -420;
export const CAR_HALF_LENGTH = 48;

const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
const SLOT_SPACING = 13.5;
/** Slots skipped in the middle of the squad so nobody stands on the car. */
export const SQUAD_CORE_SLOTS = 10;
const PACK_CORE_SLOTS = 0.5;
/** The squad runs in a crowd a little longer than it is wide. */
export const SQUAD_STRETCH = 1.22;
/** The end of a soldier's rifle, from the middle of the soldier. */
export const RIFLE: Point = { x: 10, z: 26 };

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

/** Raiders: `spread` is how much wider than deep they come. */
export interface Horde {
  readonly count: number;
  readonly spread: number;
}

/** Place `index` in a pack of raiders, relative to its middle. */
export function packSlot(index: number, spread: number): Point {
  const { x, z } = slotOffset(index, PACK_CORE_SLOTS);
  return { x: x * spread, z };
}

export function packHalfDepth(count: number): number {
  return crowdRadius(count, PACK_CORE_SLOTS);
}

export function packHalfWidth({ count, spread }: Horde): number {
  return packHalfDepth(count) * spread;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
