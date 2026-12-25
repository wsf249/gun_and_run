export const MAX_POWER_LEVEL = 3;

/**
 * One entry per level. Level 3 adds a twist rather than only bigger numbers. Distances are road
 * units; `dps` is damage per second.
 */
export const POWER_TIERS = {
  // Reworked from the first game.

  /** A plate takes one whole smash, or `wall` off a barricade. */
  plating: [
    { plates: 1, rechargeMs: 18_000, wall: 6, shrapnel: 0, radius: 0 },
    { plates: 2, rechargeMs: 15_500, wall: 8, shrapnel: 0, radius: 0 },
    { plates: 3, rechargeMs: 13_000, wall: 10, shrapnel: 130, radius: 230 },
  ],
  /** `reach` is how far past the squad the ring cuts; level 3 adds a wider one. */
  saw_blades: [
    { blades: 2, dps: 150, reach: 26, outerDps: 0, outerReach: 0 },
    { blades: 3, dps: 260, reach: 30, outerDps: 0, outerReach: 0 },
    { blades: 3, dps: 270, reach: 30, outerDps: 190, outerReach: 84 },
  ],
  oil_fire: [
    { everyMs: 900, dps: 38, radius: 52, lastMs: 2200, spreads: false },
    { everyMs: 750, dps: 62, radius: 60, lastMs: 2600, spreads: false },
    { everyMs: 650, dps: 76, radius: 64, lastMs: 2800, spreads: true },
  ],
  volatile_cargo: [
    { chance: 0.14, damage: 60, radius: 95, chains: false },
    { chance: 0.18, damage: 90, radius: 105, chains: false },
    { chance: 0.22, damage: 105, radius: 110, chains: true },
  ],
  nitro_lance: [
    { everyMs: 6000, burnMs: 1500, dps: 180, halfWidth: 34, length: 430 },
    { everyMs: 5600, burnMs: 1800, dps: 225, halfWidth: 38, length: 500 },
    { everyMs: 5200, burnMs: 2000, dps: 290, halfWidth: 46, length: 940 },
  ],
  tesla_coil: [
    { everyMs: 1500, damage: 21, targets: 2, stunMs: 0 },
    { everyMs: 1250, damage: 22, targets: 3, stunMs: 0 },
    { everyMs: 1150, damage: 26, targets: 4, stunMs: 500 },
  ],
  emp_pulse: [
    { everyMs: 8000, slowMs: 2600, slowBy: 0.45, damage: 35, disarms: false },
    { everyMs: 7000, slowMs: 3000, slowBy: 0.5, damage: 50, disarms: false },
    { everyMs: 6200, slowMs: 3100, slowBy: 0.55, damage: 65, disarms: true },
  ],
  /** Health per kill, at most `perSecond`; level 3 stores the rest as a shield. */
  salvage_crew: [
    { perKill: 0.6, perSecond: 3, shield: 0 },
    { perKill: 0.9, perSecond: 5, shield: 0 },
    { perKill: 1.1, perSecond: 6, shield: 50 },
  ],
  /** `wall` is taken off every barricade you hit. */
  ram_plate: [
    { damage: 170, wall: 0, free: false },
    { damage: 250, wall: 0, free: false },
    { damage: 360, wall: 1, free: true },
  ],

  // Squad.

  /** `kills` raiders per free soldier; bonus soldiers per vehicle and per elite destroyed. */
  recruiter: [
    { kills: 15, vehicleBonus: 0, eliteBonus: 0 },
    { kills: 9, vehicleBonus: 0, eliteBonus: 0 },
    { kills: 6, vehicleBonus: 4, eliteBonus: 10 },
  ],
  /** The squad's fire rate rises by `fireRate`, and by `perSoldier` for each of them; the car's by `carRate`. */
  war_drums: [
    { fireRate: 0.25, perSoldier: 0.006, carRate: 0.12, overdriveMult: 1 },
    { fireRate: 0.35, perSoldier: 0.008, carRate: 0.2, overdriveMult: 1 },
    { fireRate: 0.5, perSoldier: 0.01, carRate: 0.28, overdriveMult: 2 },
  ],
  last_stand: [
    { damage: 11, radius: 130, slowMs: 0, slowBy: 0 },
    { damage: 15, radius: 150, slowMs: 0, slowBy: 0 },
    { damage: 19, radius: 210, slowMs: 1200, slowBy: 0.5 },
  ],
  /** `share` of soldiers lost in fights who get back up; `gateCut` is taken off subtract gates. */
  field_medic: [
    { share: 0.2, gateCut: 0 },
    { share: 0.32, gateCut: 0 },
    { share: 0.45, gateCut: 0.5 },
  ],
  /** Losses absorbed from each pack. */
  riot_shields: [
    { absorbs: 3, stopsShots: false },
    { absorbs: 5, stopsShots: false },
    { absorbs: 7, stopsShots: true },
  ],
  molotovs: [
    { everyMs: 3000, throws: 1, impact: 30, dps: 50, radius: 74, lastMs: 2400 },
    { everyMs: 2600, throws: 1, impact: 45, dps: 72, radius: 84, lastMs: 2800 },
    { everyMs: 2600, throws: 2, impact: 45, dps: 76, radius: 84, lastMs: 2800 },
  ],
  sharpshooters: [
    { everyMs: 1900, damage: 28, soldiersPerShot: 10, pierces: false },
    { everyMs: 1700, damage: 34, soldiersPerShot: 10, pierces: false },
    { everyMs: 1500, damage: 40, soldiersPerShot: 10, pierces: true },
  ],

  // Gates, gun and car.

  /** `rate` is how much more every shot at a gate counts; as points get dearer, four times the rate is about twice as many. */
  gate_jammer: [
    { rate: 2.5, chargesMultiply: false },
    { rate: 4, chargesMultiply: false },
    { rate: 6, chargesMultiply: true },
  ],
  /** Extra shots add this share of the gun's normal damage between them. */
  extra_barrel: [{ damageShare: 0.3 }, { damageShare: 0.45 }, { damageShare: 0.6 }],
  ricochet: [
    { share: 0.35, bounces: 1, reach: 330 },
    { share: 0.55, bounces: 1, reach: 380 },
    { share: 0.55, bounces: 2, reach: 420 },
  ],
  /** On vehicles, crates, elites and bosses. `finishBelow` is a share of an elite's health. */
  executioner: [
    { bonus: 0.5, finishBelow: 0 },
    { bonus: 0.8, finishBelow: 0 },
    { bonus: 1.1, finishBelow: 0.1 },
  ],
  side_guns: [
    { shotsPerSecond: 3, damage: 9, range: 620, hitsMissiles: false },
    { shotsPerSecond: 3.6, damage: 10, range: 680, hitsMissiles: false },
    { shotsPerSecond: 4.5, damage: 13, range: 760, hitsMissiles: true },
  ],
  /** Level 3 shells break into `split` smaller ones where they land. */
  mortar_crew: [
    { everyMs: 2600, damage: 62, radius: 110, split: 0, splitDamage: 0 },
    { everyMs: 2200, damage: 84, radius: 125, split: 0, splitDamage: 0 },
    { everyMs: 2200, damage: 84, radius: 125, split: 3, splitDamage: 30 },
  ],
  drone_wingman: [
    { shotsPerSecond: 4, damage: 7, range: 640, blockEveryMs: 0 },
    { shotsPerSecond: 5, damage: 8, range: 700, blockEveryMs: 0 },
    { shotsPerSecond: 6, damage: 9, range: 760, blockEveryMs: 9000 },
  ],
} as const;

export type PowerId = keyof typeof POWER_TIERS;
export type PowerTier<P extends PowerId> = (typeof POWER_TIERS)[P][number];

/** What a power helps, shown on its card. */
export type PowerKind = 'squad' | 'gun' | 'gates' | 'car';
export const POWER_KIND_NAMES: Readonly<Record<PowerKind, string>> = { squad: 'Squad', gun: 'Car gun', gates: 'Gates', car: 'Car' };

export interface PowerInfo {
  readonly displayName: string;
  readonly kind: PowerKind;
  /** One short line per level; the last one names the twist. */
  readonly effect: readonly [string, string, string];
  /** Works through soldiers, so a car without a squad is never offered it. */
  readonly needsSquad: boolean;
}

const info = (displayName: string, kind: PowerKind, ...effect: [string, string, string]): PowerInfo => ({
  displayName,
  kind,
  effect,
  needsSquad: kind === 'squad',
});

export const POWERS: Record<PowerId, PowerInfo> = {
  plating: info('Plating', 'car', 'A plate blocks one smash', 'Two plates block smashes', 'Three plates that burst into shrapnel'),
  saw_blades: info('Saw Blades', 'car', 'Blades cut whatever gets close', 'Three blades that cut deeper', 'A second, wider ring of blades'),
  oil_fire: info('Oil Fire', 'gun', 'Car shots leave burning patches', 'Bigger, hotter patches', 'Fire spreads to nearby enemies'),
  volatile_cargo: info('Volatile Cargo', 'car', 'Kills often drop mines', 'More and stronger mines', 'Mines set each other off'),
  nitro_lance: info('Nitro Lance', 'car', 'Burns the road ahead now and then', 'A longer, hotter burn', 'Ignites the whole lane'),
  tesla_coil: info('Tesla Coil', 'car', 'Lightning hits 2 enemies', 'Lightning hits 3 enemies', 'Lightning hits 4 and stuns them'),
  emp_pulse: info('EMP Pulse', 'car', 'Pulses slow every enemy', 'Slows more, more often', 'Slowed vehicles are disarmed too'),
  salvage_crew: info('Salvage Crew', 'car', 'Kills repair the car', 'Kills repair more', 'Extra repair becomes a shield'),
  ram_plate: info('Ram Plate', 'car', 'Hitting enemies hurts them badly', 'Hits much harder', 'What you ram to death costs nothing'),
  recruiter: info('Recruiter', 'squad', 'Every 15 kills: +1 soldier', 'Every 9 kills: +1 soldier', 'Every 6 kills. Vehicles +4, elites +10'),
  war_drums: info('War Drums', 'squad', 'All fire faster, big squads most', 'All fire much faster', 'Faster still. Overdrive lasts 2x'),
  last_stand: info('Last Stand', 'squad', 'Fallen soldiers explode', 'Fallen soldiers explode hard', 'Huge blasts that also slow'),
  field_medic: info('Field Medic', 'squad', '20% of the fallen get up', '32% of the fallen get up', '45% get up. Minus gates take half'),
  riot_shields: info('Riot Shields', 'squad', 'Block 3 losses from each pack', 'Block 5 losses from each pack', 'Block 7 losses, and stop bullets'),
  molotovs: info('Molotovs', 'squad', 'Squad throws fire at packs', 'Bigger, hotter fires', 'Two throws at once'),
  sharpshooters: info('Sharpshooters', 'squad', 'A sniper shot per 10 soldiers', 'Snipers hit harder', 'Sniper shots pierce'),
  gate_jammer: info('Gate Jammer', 'gates', 'Shots charge gates 2.5x', 'Shots charge gates 4x', 'Charge 6x. x2 can become x3'),
  extra_barrel: info('Extra Barrel', 'gun', '+30% damage from the car gun', '+45% damage from the car gun', '+60% damage from the car gun'),
  ricochet: info('Ricochet', 'gun', 'Car shots bounce to a second enemy', 'Bounces hit harder', 'Shots bounce twice'),
  executioner: info('Executioner', 'gun', '+50% on vehicles, crates, elites', '+80% on vehicles, crates, elites', '+110%. Finishes elites below 10%'),
  side_guns: info('Side Guns', 'car', 'Two turrets cover the sides', 'Turrets fire faster and harder', 'Turrets also shoot down bombs'),
  mortar_crew: info('Mortar Crew', 'car', 'Shells the toughest target', 'Heavier shells', 'Shells split into three more'),
  drone_wingman: info('Drone Wingman', 'car', 'A drone circles and shoots', 'The drone shoots faster', 'It also blocks a hit now and then'),
};

export const ALL_POWER_IDS = Object.keys(POWERS) as readonly PowerId[];

/** The campaign starts with these: one clear effect each, for squad, gates, gun and car. */
export const STARTER_POWERS: readonly PowerId[] = [
  'recruiter',
  'field_medic',
  'war_drums',
  'gate_jammer',
  'extra_barrel',
  'ricochet',
  'plating',
  'saw_blades',
  'tesla_coil',
  'mortar_crew',
  'side_guns',
  'salvage_crew',
];

/** Handed out by the campaign, simplest first. */
export const UNLOCKED_POWERS: readonly PowerId[] = [
  'last_stand',
  'riot_shields',
  'drone_wingman',
  'molotovs',
  'ram_plate',
  'oil_fire',
  'executioner',
  'nitro_lance',
  'sharpshooters',
  'volatile_cargo',
  'emp_pulse',
];

export function isPowerId(id: string): id is PowerId {
  return Object.prototype.hasOwnProperty.call(POWERS, id);
}

export const MORTAR = { flightMs: 520, splitFlightMs: 260, splitReach: 95, splitRadius: 75 } as const;
export const MOLOTOV_FLIGHT_MS = 480;
export const MEDIC_DELAY_MS = 900;
/** After a plate or the drone blocks something, the rest of the same crash is blocked too. */
export const BLOCK_GRACE_MS = 350;
export const MINE = { most: 10, armMs: 450, triggerGap: 14, chainReach: 230, chainDelayMs: 90, chainBonus: 1.3 } as const;
export const FIRE_PATCHES = { most: 12, afterburnMs: 700, spreadGap: 150 } as const;
/** At level 3 the Nitro Lance leaves what it hits burning, at this share of its own damage. */
export const NITRO_BURN = { share: 0.2, ms: 1400 } as const;
/** Vehicles are worth this many kills to the salvage crew. */
export const SALVAGE = { killsPerVehicle: 12, shieldFadePerSecond: 1.5 } as const;

/** Offered when no power can be raised any further. */
export const BOOSTS = {
  recruits: { displayName: 'Reinforcements', effect: '+8 soldiers now', soldiers: 8, repair: 0, damage: 0 },
  repair: { displayName: 'Repair', effect: 'Car back to full health', soldiers: 0, repair: 1000, damage: 0 },
  damage: { displayName: 'Hot Loads', effect: '+5% damage from everything', soldiers: 0, repair: 0, damage: 0.05 },
} as const;
export type BoostId = keyof typeof BOOSTS;
/** What the first boost says for a car that gates give cells instead. */
export const CELLS_BOOST = { displayName: 'Spare Cells', effect: '+8 cells now' } as const;
