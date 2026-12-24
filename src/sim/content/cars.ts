export type CarId = 'rustbucket' | 'skitter' | 'mule' | 'longhorn' | 'nomad';

export interface GunDefinition {
  /** Shots side by side in one volley. */
  readonly barrels: number;
  readonly barrelSpacing: number;
  readonly volleysPerSecond: number;
  /** Per shot. */
  readonly damage: number;
  readonly bulletSpeed: number;
  readonly range: number;
  /** Half-angle of the cone in radians; 0 fires straight up the road. */
  readonly spread: number;
  /** Share of the damage left at full range. */
  readonly farDamage: number;
  /** Blast radius; 0 hits only what it touches. */
  readonly splash: number;
  /** Goes through everything in its lane, hitting each thing once. */
  readonly pierces: boolean;
  readonly critChance: number;
  /** Shots the Extra Barrel power adds at each level. Its damage doesn't depend on this. */
  readonly extraShots: readonly [number, number, number];
}

/** What makes a car play differently. Each kind is one small class in `run/CarRules.ts`. */
export type CarRuleDefinition =
  | { readonly kind: 'none' }
  /**
   * Close calls: something dangerous slips past within `gap` of you, or dies within `killRange`.
   * Each adds `step` damage up to `max` of them; a blow, or damage to the car, takes them all.
   */
  | { readonly kind: 'closeCalls'; readonly gap: number; readonly killRange: number; readonly step: number; readonly max: number }
  /**
   * The gun spins up while the car stays within `lane` of a spot that slowly follows it, so a
   * drifting thumb costs nothing. Fire rate goes from `idleRate` to 1.
   */
  | {
      readonly kind: 'spin';
      readonly lane: number;
      readonly followSpeed: number;
      readonly upMs: number;
      readonly downMs: number;
      readonly idleRate: number;
    }
  /**
   * Gates load the gun instead of adding soldiers: each cell adds `perCell` of its damage. What
   * would have cost others a soldier knocks out `knockedOut` of a cell, and still hurts the car.
   * Cells a full gun has no room for repair the car by `spareRepair` each.
   */
  | { readonly kind: 'cells'; readonly perCell: number; readonly knockedOut: number; readonly spareRepair: number };

export interface CarDefinition {
  readonly id: CarId;
  readonly displayName: string;
  readonly weaponName: string;
  /** The special rule in a few words. */
  readonly motto: string;
  readonly maxHealth: number;
  /** Units per second sideways; high enough to feel glued to the thumb, except for the Mule. */
  readonly steerSpeed: number;
  readonly halfWidth: number;
  readonly gun: GunDefinition;
  /** Multiplies the squad's fire. */
  readonly squadDamage: number;
  /** Extra soldiers from every add gate; already included in the number the gate shows. */
  readonly addGateBonus: number;
  /** On top of the mode's cap. */
  readonly squadCapBonus: number;
  /** Packs no bigger than this are run over for free. */
  readonly crushes: number;
  /** Share of the usual car damage from raiders nobody stops. */
  readonly raiderDamage: number;
  readonly rule: CarRuleDefinition;
}

const CARS: Record<CarId, CarDefinition> = {
  rustbucket: {
    id: 'rustbucket',
    displayName: 'Rustbucket',
    weaponName: 'Twin Guns',
    motto: 'Green gates bring extra soldiers',
    maxHealth: 100,
    steerSpeed: 1500,
    halfWidth: 30,
    gun: {
      barrels: 2,
      barrelSpacing: 26,
      volleysPerSecond: 8,
      damage: 5.4,
      bulletSpeed: 1300,
      range: 940,
      spread: 0,
      farDamage: 1,
      splash: 0,
      pierces: false,
      critChance: 0,
      extraShots: [1, 2, 3],
    },
    squadDamage: 1,
    addGateBonus: 3,
    squadCapBonus: 0,
    crushes: 0,
    raiderDamage: 1,
    rule: { kind: 'none' },
  },
  skitter: {
    id: 'skitter',
    displayName: 'Skitter',
    weaponName: 'Scattergun',
    motto: 'Close calls build up damage',
    maxHealth: 95,
    steerSpeed: 2100,
    halfWidth: 28,
    gun: {
      barrels: 7,
      barrelSpacing: 3,
      volleysPerSecond: 2.6,
      damage: 6.4,
      bulletSpeed: 1150,
      range: 740,
      spread: 0.24,
      farDamage: 0.45,
      splash: 0,
      pierces: false,
      critChance: 0.2,
      extraShots: [2, 4, 6],
    },
    squadDamage: 1,
    addGateBonus: 0,
    squadCapBonus: 0,
    crushes: 0,
    raiderDamage: 1,
    rule: { kind: 'closeCalls', gap: 95, killRange: 330, step: 0.12, max: 5 },
  },
  mule: {
    id: 'mule',
    displayName: 'Mule',
    weaponName: 'Rocket Pod',
    motto: 'Big squad, runs over small packs',
    maxHealth: 135,
    steerSpeed: 640,
    halfWidth: 44,
    gun: {
      barrels: 2,
      barrelSpacing: 34,
      volleysPerSecond: 1.35,
      damage: 26,
      bulletSpeed: 760,
      range: 940,
      spread: 0,
      farDamage: 1,
      splash: 95,
      pierces: false,
      critChance: 0,
      extraShots: [1, 1, 2],
    },
    squadDamage: 1,
    addGateBonus: 0,
    squadCapBonus: 20,
    crushes: 7,
    raiderDamage: 1,
    rule: { kind: 'none' },
  },
  longhorn: {
    id: 'longhorn',
    displayName: 'Longhorn',
    weaponName: 'Minigun',
    motto: 'Hold a lane to spin up the gun',
    maxHealth: 110,
    steerSpeed: 1200,
    halfWidth: 32,
    gun: {
      barrels: 1,
      barrelSpacing: 9,
      volleysPerSecond: 20,
      damage: 5.7,
      bulletSpeed: 1500,
      range: 940,
      spread: 0,
      farDamage: 1,
      splash: 0,
      pierces: false,
      critChance: 0,
      extraShots: [1, 1, 2],
    },
    squadDamage: 1,
    addGateBonus: 0,
    squadCapBonus: 0,
    crushes: 0,
    raiderDamage: 1,
    rule: { kind: 'spin', lane: 62, followSpeed: 70, upMs: 2200, downMs: 420, idleRate: 0.3 },
  },
  nomad: {
    id: 'nomad',
    displayName: 'Nomad',
    weaponName: 'Rail Rifle',
    motto: 'No squad: gates load the gun',
    maxHealth: 160,
    steerSpeed: 1800,
    halfWidth: 28,
    gun: {
      barrels: 1,
      barrelSpacing: 24,
      volleysPerSecond: 1.5,
      damage: 39,
      bulletSpeed: 2600,
      range: 940,
      spread: 0,
      farDamage: 1,
      splash: 0,
      pierces: true,
      critChance: 0,
      extraShots: [1, 2, 2],
    },
    squadDamage: 1,
    addGateBonus: 0,
    squadCapBonus: 0,
    crushes: 0,
    raiderDamage: 0.2,
    rule: { kind: 'cells', perCell: 0.027, knockedOut: 0.7, spareRepair: 0.7 },
  },
};

export const ALL_CAR_IDS = Object.keys(CARS) as readonly CarId[];

export function isCarId(id: string): id is CarId {
  return Object.prototype.hasOwnProperty.call(CARS, id);
}

export function getCar(id: CarId): CarDefinition {
  return CARS[id];
}

export function hasSoldiers(car: CarDefinition): boolean {
  return car.rule.kind !== 'cells';
}
