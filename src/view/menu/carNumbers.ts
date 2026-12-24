import { ALL_CAR_IDS, getCar, type CarDefinition, type CarId } from '../../sim/content/cars';
import { CRIT_DAMAGE } from '../../sim/content/combat';
import { CAR_TRACKS, UPGRADE_LEVELS, carTrackWords, upgradeCar, type CarTrack, type Levels } from '../../sim/content/upgrades';
import { UNITS_PER_METRE } from '../../sim/run/Run';

/** Cells assumed in the gun of a car that has no squad. */
const USUAL_CELLS = 20;

export interface CarBar {
  readonly id: 'damage' | 'armor' | 'speed';
  /** 0 to 1 of what the best car can reach: without upgrades, and as it is now. */
  readonly base: number;
  readonly now: number;
}

function damagePerSecond({ gun, rule }: CarDefinition): number {
  const crits = 1 + gun.critChance * (CRIT_DAMAGE - 1);
  const loaded = rule.kind === 'cells' ? 1 + USUAL_CELLS * rule.perCell : 1;
  return gun.barrels * gun.volleysPerSecond * gun.damage * crits * loaded;
}

const damageNote = ({ rule, gun }: CarDefinition): string => {
  if (rule.kind === 'cells') return ` with ${USUAL_CELLS} cells`;
  if (rule.kind === 'spin') return ' at full spin';
  return gun.farDamage < 1 ? ' up close' : gun.splash > 0 ? ', in blasts' : '';
};

const VALUES: Record<CarBar['id'], (car: CarDefinition) => number> = {
  damage: damagePerSecond,
  armor: (car) => car.maxHealth,
  speed: (car) => car.steerSpeed,
};

const MAXED = Object.fromEntries(CAR_TRACKS.map((track) => [track, UPGRADE_LEVELS])) as Record<CarTrack, number>;
/** A bar is never quite empty, and the best car with everything fills it. */
const FLOOR = 0.08;

export function carBars(id: CarId, levels: Levels<CarTrack>): readonly CarBar[] {
  const base = getCar(id);
  const now = upgradeCar(base, levels);
  return (Object.keys(VALUES) as CarBar['id'][]).map((bar) => {
    const read = VALUES[bar];
    const most = Math.max(...ALL_CAR_IDS.map((other) => read(upgradeCar(getCar(other), MAXED))));
    const share = (car: CarDefinition): number => FLOOR + ((1 - FLOOR) * read(car)) / most;
    return { id: bar, base: share(base), now: share(now) };
  });
}

/** Label and value, for whoever wants to know exactly. */
export function carFacts(id: CarId, levels: Levels<CarTrack>): readonly (readonly [string, string])[] {
  const base = getCar(id);
  const car = upgradeCar(base, levels);
  const { gun } = car;
  return [
    [`Damage a second${damageNote(car)}`, String(Math.round(damagePerSecond(car)))],
    ['Damage per shot', String(Math.round(gun.damage * 10) / 10)],
    ['Shots a second', String(Math.round(gun.barrels * gun.volleysPerSecond * 10) / 10)],
    ['Range', `${Math.round(gun.range / UNITS_PER_METRE)} m`],
    ...(gun.critChance > 0 ? [['Critical hits', `${Math.round(gun.critChance * 100)}%`] as const] : []),
    ['Health', String(car.maxHealth)],
    ['Steering', `${Math.round(car.steerSpeed / UNITS_PER_METRE)} m/s`],
    ['Special', carTrackWords('special', base, levels.special)],
  ];
}
