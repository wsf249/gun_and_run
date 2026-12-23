/** Squad, fighting and hazard numbers shared by every mode. */

export const SQUAD = {
  /** 40 soldiers add up to the car's starting gun (87 a second). */
  damagePerSecondEach: 87 / 40,
  /** Streams, as fractions of the squad's radius: more of them once the squad is big. */
  smallStreams: [-0.45, 0, 0.45],
  bigStreams: [-0.5, -0.25, 0, 0.25, 0.5],
  bigFrom: 25,
  volleysPerSecond: 6,
  bulletSpeed: 1150,
} as const;

/** Soldiers gained past the cap become a fire-rate burst for the squad and the car. */
export const OVERDRIVE = { msPerSoldier: 130, maxMs: 6000, fireRate: 1.6 } as const;

export const PACK = {
  /** How much faster than the road they close in. */
  runSpeed: 45,
  /** Sideways chase once they are close; steer hard and a pack can still be dodged. */
  chaseSpeed: 130,
  chaseWithin: 600,
  /** A full trade takes about this long, whatever the sizes. */
  tradeMs: 500,
  minTradesPerSecond: 14,
  /** Car health per raider once no soldiers are left to stop them. */
  carDamageEach: 3,
  /** How fast a pack can be pushed back when the squad swings into it. */
  shoveSpeed: 900,
} as const;

export const RAMMER = {
  halfWidth: 46,
  halfLength: 62,
  warnMs: 1500,
  holdZ: 850,
  chargeSpeed: 760,
  soldiersCrushed: 8,
  carDamage: 25,
  /** Repair for destroying one before it hits. */
  repair: 20,
} as const;

export const CRATE = {
  halfWidth: 54,
  halfLength: 46,
  soldierCost: 5,
  carDamage: 15,
  /** Health fractions at which another crack shows. */
  crackAt: [0.75, 0.5, 0.25],
} as const;

export const GATE = {
  chargeHalfLength: 12,
  /** Sliding gates: how far the line between the two moves to either side, and how long a round takes. */
  slideReach: 165,
  slidePeriodMs: 4200,
} as const;

/** A blast hits more of a big crowd: up to twice its damage on a pack of `fullCrowd`. */
export const BLAST = { fullCrowd: 40 } as const;

export const CRIT_DAMAGE = 2;

/** Seconds of burning are counted in ticks, so fires don't report damage sixty times a second. */
export const BURN_TICK_MS = 200;
