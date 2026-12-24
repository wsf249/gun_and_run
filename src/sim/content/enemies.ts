/** Everything on the road besides plain raiders. Distances are road units, speeds units a second. */

/** Leapers jump from lane to lane, weavers sway across the road. */
export type PackKind = 'raider' | 'leaper' | 'weaver';
export type VehicleKind = 'rammer' | 'shieldTruck' | 'chainCar' | 'bomber' | 'drumTruck';
export type HazardKind = 'wreck' | 'mine' | 'barrier';
export type BossId = 'plow' | 'fangs' | 'hive' | 'overlord';

export const ALL_BOSS_IDS: readonly BossId[] = ['plow', 'fangs', 'hive', 'overlord'];
export const BOSS_NAMES: Record<BossId, string> = {
  plow: 'The Plow',
  fangs: 'Twin Fangs',
  hive: 'The Hive',
  overlord: 'The Overlord',
};

/** For the wiki; on the road nothing but the bosses says its name. A chain car always comes as one of a pair. */
export const ENEMY_NAMES: Readonly<Record<PackKind | VehicleKind | HazardKind, string>> = {
  raider: 'Raiders',
  leaper: 'Leapers',
  weaver: 'Weavers',
  rammer: 'Rammer',
  shieldTruck: 'Shield truck',
  chainCar: 'Chain pair',
  bomber: 'Bomber',
  drumTruck: 'Drum truck',
  wreck: 'Wreck',
  mine: 'Mine',
  barrier: 'Wall',
};

/** Repair for destroying a vehicle that has nothing better to give. */
export const VEHICLE_REPAIR = 10;

/** `every` is from one leap to the next; bullets pass under a pack in the air. */
export const LEAPER = {
  /** After its last jump; they never sprint. */
  chaseSpeed: 130, everyMs: 1500, airMs: 420, reach: 175, stopZ: 210, startZ: 860 } as const;
export const WEAVER = { reach: 165, periodMs: 2600, chaseSpeed: 45 } as const;

/**
 * The plate stops shots from ahead, whoever fires them. Blasts, fire, lightning and shots from the
 * side get past it, and so does everyone while the truck turns to follow the car.
 */
export const SHIELD_TRUCK = {
  halfWidth: 50,
  halfLength: 58,
  bodyHealth: 1.15,
  plateHealth: 1.9,
  arriveSpeed: 330,
  holdZ: 520,
  holdMs: 5600,
  followSpeed: 150,
  /** Lets the car get this far aside before it follows. */
  slack: 45,
  /** Straightening up takes longer than turning: that is the opening. */
  turnMs: 260,
  straightenMs: 950,
  /** Beyond this much of a full turn the flank shows. */
  flankAt: 0.35,
  warnMs: 1250,
  chargeSpeed: 620,
  soldiers: 8,
  carDamage: 22,
} as const;

/** The chain spans two lanes. Losing either car drops it. */
export const CHAIN_PAIR = {
  halfWidth: 38,
  halfLength: 52,
  health: 0.95,
  /** Faster than the road by this much. */
  speed: 45,
  /** Where the outer and the inner car drive, mirrored at random. */
  outerX: 288,
  innerX: 78,
  soldiers: 12,
  carDamage: 24,
} as const;

export const BOMBER = {
  halfWidth: 46,
  halfLength: 56,
  health: 1.15,
  arriveSpeed: 380,
  holdZ: 530,
  throws: 5,
  windUpMs: 500,
  everyMs: 2500,
  /** Moves over a lane after every second throw, so standing in one spot never works for long. */
  shiftSpeed: 170,
  leaveSpeed: 420,
} as const;

/** `most` soldiers inside the circle fall, and the car is hurt if it stands in it. */
export const BOMB = { flightMs: 1350, radius: 98, health: 24, halfSize: 26, soldiers: 7, carDamage: 16 } as const;

export const DRUM_TRUCK = {
  halfWidth: 48,
  halfLength: 56,
  health: 1.35,
  arriveSpeed: 420,
  holdZ: 545,
  stayMs: 11_000,
  beatMs: 620,
  callEveryMs: 3400,
  /** Share of the mode's pack size that answers each call. */
  callSize: 0.32,
  leaveSpeed: 420,
  /** What every raider on the road gains while the drums beat. */
  runSpeed: 80,
  chase: 1.3,
} as const;

/** Vehicles that stay in front of you: never more than this many at once. */
export const MOST_VEHICLES = 3;

export const HAZARDS = {
  wreck: { halfWidth: 50, halfLength: 46, health: 0.8, soldiers: 8, carDamage: 18 },
  mine: { halfWidth: 20, halfLength: 20, health: 0.12, soldiers: 5, carDamage: 12 },
  /** Low walls: shots pass over them. Whoever doesn't fit through the gap is lost. */
  barrier: { halfWidth: 0, halfLength: 16, health: 1, soldiers: 30, carDamage: 20 },
} as const;
/** How far past its own edge a mine reaches. */
export const MINE_TRIGGER = 12;

export const ENEMY_SHOT = { halfWidth: 9, soldiers: 1, carDamage: 4 } as const;

/** After this long a fight speeds up and every hit does more, so none can go on for ever. */
export const BOSS_RUSH = { afterMs: 28_000, tempoPerSecond: 0.03, mostTempo: 2, damagePerSecond: 0.07 } as const;
export const BOSS_REPAIR = 0.5;
/** Nothing reaches you for about this long after an elite. */
export const CALM_MS = 5_000;

/** Middle lanes of a road split in three. */
export const LANES: readonly number[] = [-220, 0, 220];

export const PLOW = {
  halfWidth: 146,
  halfLength: 112,
  holdZ: 610,
  exposedZ: 500,
  enterMs: 1900,
  dyingMs: 2100,
  closedArmor: 0.3,
  stalkMs: 800,
  slideSpeed: 260,
  warnMs: 1300,
  pushMs: 380,
  exposedMs: 3500,
  /** Below this share of its health it pushes twice before its engine gives out. */
  enragedBelow: 0.5,
  wreckHalfWidth: 84,
  wreckSpeed: 420,
  soldiers: 10,
  carDamage: 22,
} as const;

export const FANGS = {
  halfWidth: 52,
  halfLength: 74,
  holdZ: 540,
  enterMs: 1700,
  dyingMs: 1700,
  swapMs: 800,
  aimMs: 1050,
  fireMs: 850,
  volleys: 5,
  muzzleX: 33,
  shotSpeed: 720,
  laneHalfWidth: 62,
  /** Both fire every third turn, leaving one lane free. */
  bothEvery: 3,
  survivorTempo: 1.3,
  chargeSpeed: 900,
  soldiers: 9,
  carDamage: 22,
} as const;

export const HIVE = {
  halfWidth: 158,
  halfLength: 96,
  doorX: [-88, 0, 88],
  doorHalfWidth: 45,
  /** Doors stand this far in front of the middle. */
  doorZ: 92,
  holdZ: 600,
  enterMs: 2000,
  dyingMs: 2300,
  /** Shares of the whole: three doors, then what is behind them. */
  doorHealth: 0.19,
  closedArmor: 0.55,
  /** Until the last door is gone. */
  hullArmor: 0.2,
  restMs: 650,
  warnMs: 950,
  openMs: 2300,
  /** Share of the mode's pack size that runs out of a door. */
  packSize: 0.34,
  aimMs: 1300,
  slamZ: 165,
  slamSpeed: 720,
  backMs: 1500,
  slamX: 168,
  soldiers: 12,
  carDamage: 24,
} as const;

export const OVERLORD = {
  halfWidth: 132,
  /** From one section's middle to the next, and half a section. */
  spacing: 270,
  halfLength: 116,
  enterMs: 4600,
  dyingMs: 3800,
  holdZ: 480,
  rushAfterMs: 62_000,
  /** Shares of the whole for turrets (together), bomb rack and cab. */
  health: [0.3, 0.32, 0.38],
  /** Between sections it pulls ahead by this much while a gate pair comes by. */
  aheadZ: 230,
  /** Not hurried by anything: gates take their time. */
  betweenMs: 5400,
  turretX: 62,
  turretHalfWidth: 62,
  trackMs: 650,
  aimMs: 1050,
  fireMs: 700,
  volleys: 5,
  shotSpeed: 680,
  aimHalfWidth: 46,
  rackArmor: 0.35,
  rackClosedMs: 700,
  /** Longer than a bomb flies, so there is always a lane without a mark. */
  salvoGapMs: 1700,
  salvos: 2,
  rackOpenMs: 2600,
  coreArmor: 0.35,
  stalkMs: 700,
  slamWarnMs: 1250,
  slamZ: 175,
  slamSpeed: 760,
  slamX: 185,
  overheatMs: 3300,
  soldiers: 12,
  carDamage: 26,
} as const;
