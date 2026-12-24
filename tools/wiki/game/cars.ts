import { ALL_CAR_IDS, getCar, type CarDefinition, type CarId } from '../../../src/sim/content/cars';
import { BLAST, CRIT_DAMAGE } from '../../../src/sim/content/combat';
import {
  CAR_TRACKS,
  NO_CAR_LEVELS,
  TRACK_NAMES,
  UPGRADE_LEVELS,
  carTrackWords,
  spentOn,
  type CarTrack,
} from '../../../src/sim/content/upgrades';
import { carFacts } from '../../../src/view/menu/carNumbers';
import { link, say, type Field, type PageRecord, type Table, type Text } from '../core/page';
import { count, metres, percent, plain, seconds, speed, whole } from './units';
import { UNLOCK_NOTE, unlockCell, unlockWords } from './unlocks';

type FactName = 'damage_per_second' | 'damage_per_shot' | 'shots_per_second' | 'range' | 'critical_hits' | 'health' | 'steering' | 'special';

/** How the garage's labels begin. */
const FACT_NAMES: Readonly<Record<string, FactName>> = {
  'Damage a second': 'damage_per_second',
  'Damage per shot': 'damage_per_shot',
  'Shots a second': 'shots_per_second',
  Range: 'range',
  'Critical hits': 'critical_hits',
  Health: 'health',
  Steering: 'steering',
  Special: 'special',
};
const DAMAGE = 'Damage a second';

/** What the garage says about a car, with or without upgrades. */
function factsOf(id: CarId, levels = NO_CAR_LEVELS): readonly (Field & { readonly name: FactName; readonly value: string })[] {
  return carFacts(id, levels).map(([label, value]) => {
    const start = Object.keys(FACT_NAMES).find((words) => label.startsWith(words));
    if (start === undefined) throw new Error(`The garage shows "${label}", which the wiki has no name for`);
    return { name: FACT_NAMES[start]!, label, value };
  });
}

const factOf = (id: CarId, name: FactName, levels = NO_CAR_LEVELS): ReturnType<typeof factsOf>[number] => factsOf(id, levels).find((fact) => fact.name === name)!;

export const carPath = (id: CarId): string => `cars/${id}`;
export const linkToCar = (id: CarId): ReturnType<typeof link> => link(carPath(id));

export const carPages = (): readonly PageRecord[] => [overview(), ...ALL_CAR_IDS.map(carPage)];

function overview(): PageRecord {
  const measured = ALL_CAR_IDS.flatMap((id) => {
    const how = factOf(id, 'damage_per_second').label.slice(DAMAGE.length).replace(/^,? /, '');
    return how === '' ? [] : [`${getCar(id).displayName} ${how}`];
  });
  return {
    id: 'overview',
    kind: 'car',
    path: 'cars/README',
    title: 'Cars',
    summary: `There are ${ALL_CAR_IDS.length} cars. Each has one gun and one special rule of its own.`,
    fields: [],
    notes: [UNLOCK_NOTE],
    tables: [
      { head: ['Car', 'Special rule', 'Unlock'], rows: ALL_CAR_IDS.map((id) => [[linkToCar(id)], getCar(id).motto, unlockCell(id)]) },
      {
        heading: 'Compared',
        intro: 'Without upgrades. Damage is what the gun alone does in a second; the squad adds its own. Speed is how fast it steers.',
        head: ['Car', 'Damage', 'Health', 'Speed'],
        rows: ALL_CAR_IDS.map((id) => [[linkToCar(id)], ...(['damage_per_second', 'health', 'steering'] as const).map((name) => factOf(id, name).value)]),
      },
    ],
    closing: `Damage is measured as in the garage: ${measured.join('; ')}.`,
    links: [link('README', 'Index')],
    categories: ['Cars'],
  };
}

function carPage(id: CarId): PageRecord {
  const car = getCar(id);
  return {
    id,
    kind: 'car',
    path: carPath(id),
    title: car.displayName,
    summary: `${car.motto}.`,
    fields: [{ name: 'gun', label: 'Gun', value: car.weaponName }, ...factsOf(id), { name: 'unlock', label: 'Unlock', value: unlockWords(id) }],
    notes: [...gunNotes(car), ...ruleNotes(car)],
    tables: upgradeTables(id),
    closing: say`All ${UPGRADE_LEVELS} levels of all ${CAR_TRACKS.length} upgrades cost ${whole(CAR_TRACKS.reduce((sum, track) => sum + spentOn(track, UPGRADE_LEVELS), 0))} scrap. Prices are the same for every car: see ${link('upgrades')}.`,
    links: [link('cars/README', 'All cars'), link('README', 'Index')],
    categories: ['Cars'],
  };
}

function gunNotes({ gun }: CarDefinition): Text[] {
  const volley = `${count(gun.barrels, 'shot')} at a time, ${plain(gun.volleysPerSecond)} times a second${gun.spread > 0 ? ', in a cone' : ''}.`;
  return [
    volley,
    ...(gun.farDamage < 1 ? [`Shots lose power on the way, down to ${percent(gun.farDamage)} of their damage at full range.`] : []),
    ...(gun.critChance > 0 ? [`A critical hit does ${CRIT_DAMAGE} times the damage. Damage a second counts them in.`] : []),
    ...(gun.splash > 0 ? [`Every shot explodes and hurts all within ${metres(gun.splash)}. The more raiders of a pack it catches, the more damage it does: up to double, at ${BLAST.fullCrowd}.`] : []),
    ...(gun.pierces ? ['Shots go through everything in their way and hit each thing once.'] : []),
  ];
}

/** Every number that sets this car apart, special rule first. */
function ruleNotes(car: CarDefinition): Text[] {
  return [
    ...(car.addGateBonus > 0 ? [`Every green gate that adds soldiers brings ${car.addGateBonus} more. The number on the gate already counts them.`] : []),
    ...(car.crushes > 0 ? [`Packs of ${car.crushes} raiders or fewer are run over and cost nothing.`] : []),
    ...(car.squadCapBonus > 0 ? [`The squad limit is ${car.squadCapBonus} higher than for other cars.`] : []),
    ...specialNotes(car),
  ];
}

function specialNotes({ rule, raiderDamage }: CarDefinition): Text[] {
  switch (rule.kind) {
    case 'none':
      return [];
    case 'closeCalls':
      return [
        `A close call is something dangerous that slips past within ${metres(rule.gap)} of the squad, or that is destroyed within ${metres(rule.killRange)} of the car.`,
        `Each one adds ${percent(rule.step)} gun damage. Up to ${rule.max} count at once, which makes ${percent(rule.step * rule.max)}.`,
        'Any blow that lands, or raiders who reach the car, take them all away. Soldiers fighting raiders do not.',
      ];
    case 'spin':
      return [
        `Until it spins up, the gun fires at ${percent(rule.idleRate)} of its full rate. Spinning up takes ${seconds(rule.upMs)} in one lane.`,
        `Leaving the lane slows the gun down again, all the way in ${seconds(rule.downMs)}.`,
        `The lane reaches ${metres(rule.lane)} to either side and follows the car at ${speed(rule.followSpeed)}, so drifting slowly is fine.`,
      ];
    case 'cells':
      return [
        'There are no soldiers. What gates would add or take away in soldiers, they add or take away in cells for the gun.',
        `Each cell adds ${percent(rule.perCell)} gun damage. Each cell over the limit repairs ${plain(rule.spareRepair)} health.`,
        `On the road, what would cost another car a soldier knocks out ${plain(rule.knockedOut)} of a cell and still hurts the car. Raiders do only ${percent(raiderDamage)} of the usual damage to it.`,
        'Barricades take whole cells, one for each soldier they would cost.',
        say`Crates never offer ${link('powers/README', 'powers')} that need a squad.`,
      ];
  }
}

/** What to read off the car to see what a track has done; a special rule says it in words. */
const HEADS = { weapon: 'Damage', armor: 'Health', speed: 'Steering' } as const;
const SHOWN_BY: Readonly<Record<CarTrack, FactName>> = { weapon: 'damage_per_second', armor: 'health', speed: 'steering', special: 'special' };

/** The three that every car has side by side, then the car's own. */
function upgradeTables(id: CarId): readonly Table[] {
  const shared = CAR_TRACKS.filter((track): track is keyof typeof HEADS => track !== 'special');
  const levels = Array.from({ length: UPGRADE_LEVELS }, (_, i) => i + 1);
  const at = (track: CarTrack, level: number): string => factOf(id, SHOWN_BY[track], { ...NO_CAR_LEVELS, [track]: level }).value;
  return [
    {
      heading: 'Upgrades',
      intro: `Each column is an upgrade of its own. A level of ${TRACK_NAMES.weapon} brings ${carTrackWords('weapon', getCar(id), 1)}; the table shows the car's.`,
      head: ['Level', ...shared.map((track) => HEADS[track])],
      rows: levels.map((level) => [String(level), ...shared.map((track) => at(track, level))]),
    },
    { heading: TRACK_NAMES.special, head: ['Level', 'Effect'], rows: levels.map((level) => [String(level), at('special', level)]) },
  ];
}
