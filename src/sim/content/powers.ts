export const MAX_POWER_LEVEL = 3;

/** One entry per level. Level 3 adds a twist rather than only bigger numbers. */
export const POWER_TIERS = {
  /** `kills` raiders per free soldier; `eliteBonus` soldiers per vehicle destroyed. */
  recruiter: [
    { kills: 8, eliteBonus: 0 },
    { kills: 5, eliteBonus: 0 },
    { kills: 3, eliteBonus: 10 },
  ],
  /** `share` of soldiers lost in fights who get back up; `gateCut` is taken off subtract gates. */
  field_medic: [
    { share: 0.2, gateCut: 0 },
    { share: 0.35, gateCut: 0 },
    { share: 0.45, gateCut: 0.5 },
  ],
  last_stand: [
    { damage: 16, radius: 130, slowMs: 0 },
    { damage: 26, radius: 150, slowMs: 0 },
    { damage: 36, radius: 210, slowMs: 900 },
  ],
  war_drums: [
    { fireRatePerSoldier: 0.01, overdriveMult: 1 },
    { fireRatePerSoldier: 0.018, overdriveMult: 1 },
    { fireRatePerSoldier: 0.026, overdriveMult: 2 },
  ],
  tesla_coil: [
    { everyMs: 1500, damage: 34, targets: 2, stunMs: 0 },
    { everyMs: 1200, damage: 44, targets: 3, stunMs: 0 },
    { everyMs: 1100, damage: 54, targets: 4, stunMs: 500 },
  ],
  mortar_crew: [
    { everyMs: 2600, damage: 80, radius: 110, shells: 1 },
    { everyMs: 2200, damage: 115, radius: 125, shells: 1 },
    { everyMs: 2200, damage: 90, radius: 115, shells: 3 },
  ],
  /** `rate` speeds up charging, `extraCap` raises how far a gate can go. */
  gate_jammer: [
    { rate: 1.5, extraCap: 3, chargesMultiply: false },
    { rate: 2, extraCap: 5, chargesMultiply: false },
    { rate: 2.5, extraCap: 8, chargesMultiply: true },
  ],
  /** Extra barrels hit for `damageShare` of a normal one. */
  extra_barrel: [
    { barrels: 1, damageShare: 0.7 },
    { barrels: 2, damageShare: 0.7 },
    { barrels: 4, damageShare: 0.7 },
  ],
} as const;

export type PowerId = keyof typeof POWER_TIERS;
export type PowerTier<P extends PowerId> = (typeof POWER_TIERS)[P][number];

/** What a power helps, shown on its card. */
export type PowerKind = 'squad' | 'gun' | 'gates' | 'support';

export interface PowerInfo {
  readonly displayName: string;
  readonly kind: PowerKind;
  /** One short line per level. */
  readonly effect: readonly [string, string, string];
}

export const POWERS: Record<PowerId, PowerInfo> = {
  recruiter: {
    displayName: 'Recruiter',
    kind: 'squad',
    effect: ['Every 8 kills: +1 soldier', 'Every 5 kills: +1 soldier', 'Every 3 kills: +1. Vehicles give +10'],
  },
  field_medic: {
    displayName: 'Field Medic',
    kind: 'squad',
    effect: ['20% of the fallen get up', '35% of the fallen get up', '45% get up. Red gates take half'],
  },
  last_stand: {
    displayName: 'Last Stand',
    kind: 'squad',
    effect: ['Fallen soldiers explode', 'Fallen soldiers explode hard', 'Huge blasts that also slow raiders'],
  },
  war_drums: {
    displayName: 'War Drums',
    kind: 'squad',
    effect: ['Bigger squad fires faster', 'Bigger squad fires much faster', 'Faster still. Overdrive lasts 2x'],
  },
  tesla_coil: {
    displayName: 'Tesla Coil',
    kind: 'support',
    effect: ['Lightning hits 2 targets', 'Lightning hits 3 targets', 'Lightning hits 4 and stuns'],
  },
  mortar_crew: {
    displayName: 'Mortar Crew',
    kind: 'support',
    effect: ['Shells the biggest pack', 'Heavier shells on the biggest pack', 'Three shells at once'],
  },
  gate_jammer: {
    displayName: 'Gate Jammer',
    kind: 'gates',
    effect: ['Shots charge gates 1.5x', 'Shots charge gates 2x, and further', 'Charge 2.5x. x2 can become x3'],
  },
  extra_barrel: {
    displayName: 'Extra Barrel',
    kind: 'gun',
    effect: ['Car fires +1 barrel', 'Car fires +2 barrels', 'Car fires +4 barrels'],
  },
};

export const ALL_POWER_IDS = Object.keys(POWERS) as readonly PowerId[];

export function isPowerId(id: string): id is PowerId {
  return Object.prototype.hasOwnProperty.call(POWERS, id);
}

export const MORTAR_FLIGHT_MS = 520;
export const MEDIC_DELAY_MS = 900;

/** Offered when no power can be raised any further. */
export const BOOSTS = {
  recruits: { displayName: 'Reinforcements', effect: '+8 soldiers now', soldiers: 8, repair: 0 },
  repair: { displayName: 'Repair', effect: 'Car back to full health', soldiers: 0, repair: 1000 },
} as const;
export type BoostId = keyof typeof BOOSTS;
