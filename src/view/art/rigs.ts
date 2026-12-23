import type { BossFrame, RunFrame } from './sheets';

/**
 * How the drawings in `art/` go together. Offsets are logical px from the middle of the vehicle,
 * y down the screen. Every sprite's own middle is its anchor unless noted.
 */
export interface PartAt<F> {
  readonly frame: F;
  readonly x: number;
  readonly y: number;
}

export interface CarRig {
  readonly body: RunFrame;
  readonly shadow: RunFrame;
  readonly wheels: readonly (PartAt<RunFrame> & { readonly steers: boolean })[];
  readonly gun: {
    /** More than one: the gun spins through them. */
    readonly frames: readonly RunFrame[];
    readonly y: number;
    readonly recoil: number;
    /** One copy per barrel side by side, or a single weapon whose barrels only add flashes. */
    readonly perBarrel: boolean;
    /** One flash for every shot, or a single one for the whole volley. */
    readonly flashPerShot: boolean;
    readonly muzzleY: number;
    readonly flash: RunFrame;
    readonly shot: RunFrame;
  };
  /** Where dust comes off the back wheels, to either side. */
  readonly dust: { readonly x: number; readonly y: number };
  /** Smoke below half health, fire below a quarter. */
  readonly engine: { readonly x: number; readonly y: number };
  /** Distance from the middle to the nose; headlight beams start here. */
  readonly nose: number;
  /** Free spot for something mounted on top, such as a tesla coil or side guns. */
  readonly roof: { readonly x: number; readonly y: number };
}

const pair = (frame: RunFrame, x: number, y: number, steers: boolean): CarRig['wheels'] => [
  { frame, x: -x, y, steers },
  { frame, x, y, steers },
];

export const CAR_RIGS = {
  rustbucket: {
    body: 'rustbucketBody',
    shadow: 'rustbucketShadow',
    wheels: [...pair('rustbucketWheel', 33, -36, true), ...pair('rustbucketWheel', 34, 38, false)],
    gun: { frames: ['rustbucketGun'], y: -44, recoil: 7, perBarrel: true, flashPerShot: true, muzzleY: -78, flash: 'muzzle', shot: 'shotTwin' },
    dust: { x: 34, y: 58 },
    engine: { x: 0, y: -34 },
    nose: 70,
    roof: { x: 0, y: 10 },
  },
  skitter: {
    body: 'skitterBody',
    shadow: 'skitterShadow',
    wheels: [...pair('skitterWheelFront', 36, -35, true), ...pair('skitterWheelRear', 40, 30, false)],
    gun: { frames: ['skitterGun'], y: -39, recoil: 10, perBarrel: false, flashPerShot: false, muzzleY: -73, flash: 'muzzleBlast', shot: 'shotPellet' },
    dust: { x: 40, y: 50 },
    engine: { x: 0, y: 42 },
    nose: 56,
    roof: { x: 0, y: 4 },
  },
  mule: {
    body: 'muleBody',
    shadow: 'muleShadow',
    wheels: [
      ...pair('muleWheel', 45, -36, true),
      ...pair('muleWheel', 45, 12, false),
      ...pair('muleWheel', 45, 50, false),
    ],
    gun: { frames: ['mulePod'], y: 24, recoil: 6, perBarrel: false, flashPerShot: true, muzzleY: -16, flash: 'muzzle', shot: 'rocket' },
    dust: { x: 45, y: 72 },
    engine: { x: 0, y: -56 },
    nose: 80,
    roof: { x: 0, y: 52 },
  },
  longhorn: {
    body: 'longhornBody',
    shadow: 'longhornShadow',
    wheels: [...pair('longhornWheel', 35, -34, true), ...pair('longhornWheel', 35, 42, false)],
    gun: { frames: ['longhornGun0', 'longhornGun1', 'longhornGun2'], y: 16, recoil: 3, perBarrel: false, flashPerShot: true, muzzleY: -40, flash: 'muzzle', shot: 'shotMinigun' },
    dust: { x: 35, y: 64 },
    engine: { x: 0, y: -42 },
    nose: 70,
    roof: { x: 0, y: 50 },
  },
  nomad: {
    body: 'nomadBody',
    shadow: 'nomadShadow',
    wheels: [...pair('nomadWheelFront', 28, -47, true), ...pair('nomadWheelRear', 34, 52, false)],
    gun: { frames: ['nomadRail'], y: -44, recoil: 14, perBarrel: false, flashPerShot: true, muzzleY: -98, flash: 'muzzleRail', shot: 'shotRail' },
    dust: { x: 34, y: 72 },
    engine: { x: 0, y: 66 },
    nose: 90,
    roof: { x: 0, y: 48 },
  },
} as const satisfies Record<string, CarRig>;

/** Wheels are part of each body. `shadow` is the scale of the shared `vehicleShadow` sprite. */
interface EnemyRig {
  readonly body: RunFrame;
  readonly shadow: { readonly x: number; readonly y: number };
  readonly parts: readonly PartAt<RunFrame>[];
  /** Where headlight beams start, pointing down the screen. */
  readonly nose: number;
}

export const ENEMY_RIGS = {
  /** Fits its 92 × 124 hit box. */
  rammer: { body: 'rammerBody', shadow: { x: 1, y: 1 }, parts: [], nose: 60 },
  /** Swap in `shieldPlateHurt`, then drop the part once the plate is shot away. */
  shieldTruck: { body: 'shieldTruckBody', shadow: { x: 0.98, y: 1 }, parts: [{ frame: 'shieldPlate', x: 0, y: 60 }], nose: 42 },
  /** Left-hand car; flip it for the right one. The chain leaves its winch at `CHAIN.fromX`. */
  chainCar: { body: 'chainCar', shadow: { x: 0.7, y: 0.85 }, parts: [], nose: 52 },
  /** Turn `bomberArm` around `BOMBER_ARM.pivotY` to throw. */
  bomber: { body: 'bomberBody', shadow: { x: 0.95, y: 0.95 }, parts: [{ frame: 'bomberArm', x: 0, y: -26 }], nose: 52 },
  /** Scale the drums up and swap the drummer's frame on each beat. */
  drumTruck: {
    body: 'drumTruckBody',
    shadow: { x: 1.05, y: 1.05 },
    parts: [
      { frame: 'drumSkin', x: -15, y: -40 },
      { frame: 'drumSkin', x: 15, y: -40 },
      { frame: 'drummerUp', x: 0, y: -12 },
    ],
    nose: 54,
  },
} as const satisfies Record<string, EnemyRig>;

export const CHAIN = { fromX: 44, linkEvery: 26 } as const;
/** Offset of the throwing arm's axle from the middle of its own sprite. */
export const BOMBER_ARM = { pivotY: 28 } as const;

/** Any nesting of numbers and boss sprites, so a wrong frame name doesn't compile. */
type BossPart = number | BossFrame | BossParts | readonly BossPart[];
interface BossParts {
  readonly [part: string]: BossPart;
}

/** Elites come at you like other raiders. */
export const ELITE_RIGS = {
  plow: {
    body: 'plowBody',
    wreck: { frame: 'plowWreck', x: 0, y: 10 },
    /** Slide the blade down the screen as it pushes. */
    blade: { frame: 'plowBlade', x: 0, y: 98 },
    engine: { closed: 'plowEngineClosed', open: 'plowEngineOpen', x: 0, y: -58 },
    shadow: { x: 2.3, y: 1.6 },
  },
  /** Two cars, one of each `body`. Guns fire from either side of the nose. */
  fangs: {
    bodies: ['fangRed', 'fangBone'],
    wreck: { frame: 'fangWreck', x: 0, y: 0 },
    muzzles: [{ x: -33, y: 46 }, { x: 33, y: 46 }],
    shadow: { x: 1, y: 1.12 },
  },
  /** Raiders run out of each open door and down its ramp. */
  hive: {
    body: 'hiveBody',
    wreck: { frame: 'hiveWreck', x: 0, y: 0 },
    doors: [{ x: -88, y: 70 }, { x: 0, y: 70 }, { x: 88, y: 70 }],
    /** Lies open once all doors are gone. */
    furnace: { frame: 'hiveFurnace', x: 0, y: -46 },
    door: { closed: 'hiveDoorClosed', open: 'hiveDoorOpen', wrecked: 'hiveDoorWrecked' },
    shadow: { x: 2.9, y: 1.7 },
  },
} as const satisfies BossParts;

/**
 * The Overlord drives up the screen, so its sections lie one behind the other with the turret car
 * nearest you. Offsets are from the middle of the bomb car.
 */
export const OVERLORD_RIG = {
  cab: { frame: 'overlordCab', wreck: 'overlordCabWreck', x: 0, y: -282 },
  bombCar: { frame: 'overlordBombCar', wreck: 'overlordBombCarWreck', x: 0, y: 0 },
  turretCar: { frame: 'overlordTurretCar', wreck: 'overlordTurretCarWreck', x: 0, y: 264 },
  hitches: [
    { frame: 'overlordHitch', x: 0, y: -124 },
    { frame: 'overlordHitch', x: 0, y: 134 },
  ],
  /** From the middle of the turret car. At rest a turret points down the screen; turn it to aim. */
  turrets: [{ x: -50, y: 6 }, { x: 50, y: 6 }],
  turret: { frame: 'overlordTurret', wreck: 'overlordTurretWreck', muzzleY: 58 },
  /** From the middle of the bomb car. */
  rack: { closed: 'overlordRackClosed', open: 'overlordRackOpen', wrecked: 'overlordRackWrecked', x: 0, y: -6 },
  /** From the middle of the cab: the engine that is its weak point. */
  core: { closed: 'overlordCoreClosed', open: 'overlordCoreOpen', wrecked: 'overlordCoreWrecked', x: 0, y: 96 },
  shadow: { x: 2.5, y: 1.85 },
} as const satisfies BossParts;
