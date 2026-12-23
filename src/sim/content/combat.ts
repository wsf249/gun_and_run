/** Squad, fighting and hazard numbers shared by every mode. */

export const SQUAD = {
  /** Damage a second is `firepower` × soldiers to the power of `growth`: more is always better, but a few still count. */
  firepower: 9,
  growth: 0.65,
  /** Shots a second: some for any squad and more for each soldier. Past `mostShots` each hits harder instead. */
  shots: 5,
  shotsEach: 0.9,
  mostShots: 78,
  /** How far the outer soldiers aim inwards: this share of the way to the middle at full range. */
  converge: 0.2,
  bulletSpeed: 1150,
} as const;

/** Soldiers gained past the cap become a fire-rate burst for the squad and the car. */
export const OVERDRIVE = { msPerSoldier: 130, maxMs: 6000, fireRate: 1.6 } as const;

export const PACK = {
  /** How much faster than the road they close in. */
  runSpeed: 45,
  /** Sideways chase from far off; wait too long in one place and they are in front of you. */
  chaseSpeed: 225,
  chaseWithin: 800,
  /** The last stretch is a sprint, for plain raiders only: this much faster still, and quicker to the side. Swerve before it or late in it. */
  rushWithin: 390,
  rushSpeed: 85,
  rushChase: 325,
  /** They come in a loose line, this much wider than deep, and bunch up once they fight or are past. */
  spread: 1.5,
  bunched: 1,
  /** Raiders this far past the edge of the squad still turn in and fight; the rest run by. */
  grab: 36,
  /** Fewer than this don't split off, they join in. */
  leastParted: 3,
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
  /** Each point above where a gate began, or above zero for a red one, costs this share more than the last. */
  steeper: 0.35,
  /** What a multiplier takes to become the next one, in first points. Only a level 3 jammer can do it. */
  multiplierPoints: 9,
  /** Sliding gates: how far the line between the two moves to either side, and how long a round takes. */
  slideReach: 165,
  slidePeriodMs: 4200,
} as const;

/** A blast hurts a crowd more: up to twice its damage once it catches `fullCrowd` raiders of a pack. */
export const BLAST = { fullCrowd: 26 } as const;

export const CRIT_DAMAGE = 2;

/** Seconds of burning are counted in ticks, so fires don't report damage sixty times a second. */
export const BURN_TICK_MS = 200;
