import { hasSoldiers, type CarDefinition, type CarId } from './cars';

export const UPGRADE_LEVELS = 5;

/** Bought for one car at a time. */
export type CarTrack = 'weapon' | 'armor' | 'speed' | 'special';
/** Bought once for every car. */
export type SharedTrack = 'start_squad' | 'squad_cap' | 'rerolls' | 'scrap_income';
export type TrackId = CarTrack | SharedTrack;

export const CAR_TRACKS: readonly CarTrack[] = ['weapon', 'armor', 'speed', 'special'];
export const SHARED_TRACKS: readonly SharedTrack[] = ['start_squad', 'squad_cap', 'rerolls', 'scrap_income'];

export const TRACK_NAMES: Readonly<Record<TrackId, string>> = {
  weapon: 'Weapon',
  armor: 'Armor',
  speed: 'Steering',
  special: 'Special rule',
  start_squad: 'Starting squad',
  squad_cap: 'Squad limit',
  rerolls: 'Rerolls',
  scrap_income: 'Scrap finder',
};

export type Levels<T extends TrackId> = Readonly<Record<T, number>>;

/** What one level adds. Weapon, armor, speed and scrap are shares, the rest plain counts. */
export const PER_LEVEL: Levels<Exclude<TrackId, 'special'>> = {
  weapon: 0.1,
  armor: 0.1,
  speed: 0.06,
  start_squad: 1,
  squad_cap: 2,
  rerolls: 1,
  scrap_income: 0.08,
};

/** Scrap for each level of a full-price track. */
const PRICES = [50, 100, 160, 240, 350] as const;
const PRICE_SHARE: Levels<TrackId> = {
  weapon: 1,
  armor: 1,
  speed: 0.6,
  special: 0.8,
  start_squad: 1,
  squad_cap: 0.8,
  rerolls: 1.2,
  scrap_income: 1,
};

/** What the next level costs, or null when there is none. A refund pays back exactly this. */
export function priceOf(track: TrackId, level: number): number | null {
  const price = PRICES[level];
  return price === undefined ? null : Math.round((price * PRICE_SHARE[track]) / 5) * 5;
}

/** Everything a track has swallowed to get to `level`. */
export function spentOn(track: TrackId, level: number): number {
  return PRICES.slice(0, level).reduce((sum, _, i) => sum + priceOf(track, i)!, 0);
}

/** A car's own rule, as the one number its upgrade raises. */
interface Special {
  readonly perLevel: number;
  read(car: CarDefinition): number;
  write(car: CarDefinition, value: number): CarDefinition;
  /** What the rule does at this value. */
  words(value: number): string;
}

const percent = (share: number): string => `${Number((share * 100).toFixed(2))}%`;

function withRule<K extends CarDefinition['rule']['kind']>(
  car: CarDefinition,
  kind: K,
  change: Partial<Extract<CarDefinition['rule'], { kind: K }>>,
): CarDefinition {
  return car.rule.kind === kind ? { ...car, rule: { ...car.rule, ...change } } : car;
}

const SPECIALS: Record<CarId, Special> = {
  rustbucket: {
    perLevel: 1,
    read: (car) => car.addGateBonus,
    write: (car, addGateBonus) => ({ ...car, addGateBonus }),
    words: (value) => `Add gates bring +${value} more`,
  },
  skitter: {
    perLevel: 0.02,
    read: ({ rule }) => (rule.kind === 'closeCalls' ? rule.step : 0),
    write: (car, step) => withRule(car, 'closeCalls', { step }),
    words: (value) => `Each close call: +${percent(value)} damage`,
  },
  mule: {
    perLevel: 2,
    read: (car) => car.crushes,
    write: (car, crushes) => ({ ...car, crushes }),
    words: (value) => `Runs over packs of up to ${value}`,
  },
  longhorn: {
    perLevel: -200,
    read: ({ rule }) => (rule.kind === 'spin' ? rule.upMs : 0),
    write: (car, upMs) => withRule(car, 'spin', { upMs }),
    words: (value) => `Full speed after ${(value / 1000).toFixed(1)} s in lane`,
  },
  nomad: {
    perLevel: 0.0015,
    read: ({ rule }) => (rule.kind === 'cells' ? rule.perCell : 0),
    write: (car, perCell) => withRule(car, 'cells', { perCell }),
    words: (value) => `Each cell: +${percent(value)} gun damage`,
  },
};

/** What the garage has done to a run. */
export interface RunUpgrades {
  readonly car: Levels<CarTrack>;
  readonly shared: Levels<SharedTrack>;
}

export const NO_CAR_LEVELS: Levels<CarTrack> = { weapon: 0, armor: 0, speed: 0, special: 0 };
export const NO_SHARED_LEVELS: Levels<SharedTrack> = { start_squad: 0, squad_cap: 0, rerolls: 0, scrap_income: 0 };
export const NO_UPGRADES: RunUpgrades = { car: NO_CAR_LEVELS, shared: NO_SHARED_LEVELS };

/** Where car upgrades are switched off, so that a best score is always about play. Scrap still counts. */
export function onlyScrapIncome({ shared }: RunUpgrades): RunUpgrades {
  return { car: NO_CAR_LEVELS, shared: { ...NO_SHARED_LEVELS, scrap_income: shared.scrap_income } };
}

const times = (track: 'weapon' | 'armor' | 'speed' | 'scrap_income', level: number): number => 1 + PER_LEVEL[track] * level;

export const scrapMultiplier = (shared: Levels<SharedTrack>): number => times('scrap_income', shared.scrap_income);

export function upgradeCar(car: CarDefinition, levels: Levels<CarTrack>): CarDefinition {
  const special = SPECIALS[car.id];
  const tuned = levels.special === 0 ? car : special.write(car, special.read(car) + special.perLevel * levels.special);
  return {
    ...tuned,
    maxHealth: Math.round(car.maxHealth * times('armor', levels.armor)),
    steerSpeed: car.steerSpeed * times('speed', levels.speed),
    gun: { ...car.gun, damage: car.gun.damage * times('weapon', levels.weapon) },
    squadDamage: car.squadDamage * times('weapon', levels.weapon),
  };
}

/** One short line on what a car's track does at a level. */
export function carTrackWords(track: CarTrack, base: CarDefinition, level: number): string {
  if (track === 'special') {
    const special = SPECIALS[base.id];
    return special.words(special.read(base) + special.perLevel * level);
  }
  const more = Math.round(PER_LEVEL[track] * level * 100);
  const what = { weapon: hasSoldiers(base) ? 'car and squad damage' : 'gun damage', armor: 'health', speed: 'steering' }[track];
  return more === 0 ? `Standard ${what}` : `+${more}% ${what}`;
}

export function sharedTrackWords(track: SharedTrack, level: number): string {
  const amount = PER_LEVEL[track] * level;
  switch (track) {
    case 'start_squad':
      return level === 0 ? 'No extra soldiers at the start' : `+${amount} soldier${amount === 1 ? '' : 's'} at the start`;
    case 'squad_cap':
      return level === 0 ? 'Standard squad limit' : `Squad limit +${amount}`;
    case 'rerolls':
      return level === 0 ? 'No rerolls' : `${amount} reroll${amount === 1 ? '' : 's'} per run`;
    case 'scrap_income':
      return level === 0 ? 'Standard scrap' : `+${Math.round(amount * 100)}% scrap`;
  }
}
