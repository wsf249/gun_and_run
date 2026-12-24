import { PACK, RAMMER } from '../../../src/sim/content/combat';
import {
  BOMB,
  BOMBER,
  CHAIN_PAIR,
  DRUM_TRUCK,
  ENEMY_NAMES,
  HAZARDS,
  LEAPER,
  MINE_TRIGGER,
  PLOW,
  SHIELD_TRUCK,
  VEHICLE_REPAIR,
  WEAVER,
  type HazardKind,
  type PackKind,
  type VehicleKind,
} from '../../../src/sim/content/enemies';
import type { Pattern, PatternExtra } from '../../../src/sim/content/patterns';
import { ROAD_HALF_WIDTH, SIGHT } from '../../../src/sim/geometry';
import { LONG_ROAD } from '../../../src/sim/modes/campaign';
import { sampleCurve } from '../../../src/sim/modes/types';
import { raiderHealth, vehicleHealth } from '../../../src/sim/run/strength';
import { link, say, type Field, type PageLink, type PageRecord, type Table, type Text } from '../core/page';
import { AT_THE_END, blow, everyPlace, firstStageWith, hasExtra, linkToStage, placesWith, type Place } from './places';
import { metres, percent, seconds, speed, times, whole } from './units';

type EnemyId = PackKind | VehicleKind | HazardKind;

const HAZARD_KINDS = Object.keys(HAZARDS) as readonly HazardKind[];
const isHazard = (id: EnemyId): id is HazardKind => id in HAZARDS;
export const linkToEnemy = (id: EnemyId): PageLink => (isHazard(id) ? link('enemies/hazards', ENEMY_NAMES[id]) : link(`enemies/${id}`));

/** How the patterns call what isn't a pack. */
const PLACED_AS: Readonly<Record<Exclude<EnemyId, PackKind>, PatternExtra['kind']>> = {
  rammer: 'rammer',
  shieldTruck: 'shieldTruck',
  chainCar: 'chainPair',
  bomber: 'bomber',
  drumTruck: 'drumTruck',
  wreck: 'wreck',
  mine: 'mines',
  barrier: 'gap',
};
const isPack = (id: EnemyId): id is PackKind => !(id in PLACED_AS);

const brings = (id: EnemyId): ((pattern: Pattern) => boolean) =>
  isPack(id) ? ({ extras }) => extras.some((extra) => extra.kind === 'pack' && ('variant' in extra ? extra.variant : 'raider') === id) : hasExtra(PLACED_AS[id]);

/** What a vehicle says about itself on its page. */
interface VehicleWords {
  readonly summary: string;
  /** The one line for the overview. */
  readonly brief: string;
  readonly warning: Text;
  readonly weakPoint: Text;
  readonly notes: readonly Text[];
  /** The table by stage: what stands in it besides the place, and what goes there. */
  readonly columns: readonly string[];
  readonly cells: (place: Place) => readonly string[];
}

const healthAt = ({ ctx, atMs }: Place, share = 1): string => whole(vehicleHealth(ctx, atMs) * share);
const arrives = (closing: number): string => `about ${seconds(Math.round((SIGHT / closing) * 10) * 100)}`;
const HIT = ['Soldiers', 'Car'] as const;

const VEHICLES: Readonly<Record<VehicleKind, VehicleWords>> = {
  rammer: {
    summary: 'Marks the lane you are in, then charges down it.',
    brief: 'Charges down your lane',
    warning: `${seconds(RAMMER.warnMs)} of yellow before it charges`,
    weakPoint: 'It never changes its lane. Leave the yellow, or shoot it in time',
    notes: [
      `It picks the lane you are in when the yellow appears. The strip is ${metres(RAMMER.halfWidth * 2)} wide.`,
      `The charge goes at ${speed(RAMMER.chargeSpeed)}. If it touches any part of the squad, it costs the full number of soldiers.`,
      'The car takes damage only if it stands in the lane itself.',
    ],
    columns: ['Health', ...HIT],
    cells: (place) => [healthAt(place), ...blow(place.ctx, RAMMER.soldiersCrushed, RAMMER.carDamage)],
  },
  shieldTruck: {
    summary: 'Hides behind a steel plate, follows you across the road, then charges.',
    brief: 'Blocks shots, then charges',
    warning: `${seconds(SHIELD_TRUCK.warnMs)} of yellow before it charges`,
    weakPoint: 'Its side, which shows while it turns to follow you',
    notes: [
      `It stays ${metres(SHIELD_TRUCK.holdZ)} ahead for ${seconds(SHIELD_TRUCK.holdMs)} and follows you at ${speed(SHIELD_TRUCK.followSpeed)}.`,
      `Steer away and it has to turn, so its side shows and your shots get past the plate. It takes up to ${seconds(SHIELD_TRUCK.straightenMs)} to straighten up again.`,
      say`The plate stops only what the car's gun and the squad fire from ahead. Blasts, fire, lightning and turrets get past it, and so does the gun of the ${link('cars/nomad')}.`,
      `The plate has ${times(SHIELD_TRUCK.plateHealth / SHIELD_TRUCK.bodyHealth)} the health of the truck. When it has lost all of it, it falls off.`,
      'Once it charges it keeps to its lane.',
    ],
    columns: ['Health', ...HIT],
    cells: (place) => [healthAt(place, SHIELD_TRUCK.bodyHealth), ...blow(place.ctx, SHIELD_TRUCK.soldiers, SHIELD_TRUCK.carDamage)],
  },
  chainCar: {
    summary: 'Two cars with a chain between them, across two of the three lanes.',
    brief: 'A chain across two lanes',
    warning: `The road under the chain is yellow from the start. It reaches you after ${arrives(LONG_ROAD.roadSpeed + CHAIN_PAIR.speed)}`,
    weakPoint: 'Destroy either car and the chain drops',
    notes: [
      `The chain is ${metres(CHAIN_PAIR.innerX + CHAIN_PAIR.outerX)} wide on a road of ${metres(ROAD_HALF_WIDTH * 2)}. The way past is on the far left or the far right.`,
      `A car that hits you costs half as much as the chain.`,
      say`${link('powers/emp_pulse')} at its last level drops the chain as well.`,
    ],
    columns: ['Each car', ...HIT],
    cells: (place) => [healthAt(place, CHAIN_PAIR.health), ...blow(place.ctx, CHAIN_PAIR.soldiers, CHAIN_PAIR.carDamage)],
  },
  bomber: {
    summary: 'Stays ahead of you and throws bombs at where you are.',
    brief: 'Bombs the place you are in',
    warning: `${seconds(BOMB.flightMs)} from the yellow mark until the bomb lands`,
    weakPoint: 'It has no armor. Shoot it from its lane, and step aside for each bomb',
    notes: [
      `It throws ${BOMBER.throws} bombs, one every ${seconds(BOMBER.everyMs)}, and then drives off.`,
      `A bomb comes down where you were when it was thrown and hits everything in a strip ${metres(BOMB.radius * 2)} wide.`,
      'It changes lanes after every second bomb.',
      say`Your guns can't hit a bomb in the air. ${link('powers/side_guns')} at their last level can.`,
    ],
    columns: ['Health', ...HIT],
    cells: (place) => [healthAt(place, BOMBER.health), ...blow(place.ctx, BOMB.soldiers, BOMB.carDamage)],
  },
  drumTruck: {
    summary: 'Its drums make all raiders run faster and call new ones.',
    brief: 'Makes raiders faster, calls more',
    warning: 'None. It never attacks by itself',
    weakPoint: 'It has no armor. The drums stop when it dies or is stunned',
    notes: [
      `While it drums, raiders run ${speed(DRUM_TRUCK.runSpeed)} faster and follow you to the side ${percent(DRUM_TRUCK.chase - 1)} quicker.`,
      `It stays ${metres(DRUM_TRUCK.holdZ)} ahead for ${seconds(DRUM_TRUCK.stayMs)} and calls a pack every ${seconds(DRUM_TRUCK.callEveryMs)}.`,
    ],
    columns: ['Health', 'Raiders a call'],
    cells: (place) => [healthAt(place, DRUM_TRUCK.health), whole(packAt(place) * DRUM_TRUCK.callSize)],
  },
};

export const packAt = ({ ctx, atMs }: Place): number => sampleCurve(ctx.mode.packSize, atMs);
const VEHICLE_KINDS = Object.keys(VEHICLES) as readonly VehicleKind[];

const firstField = (id: EnemyId): Field => ({ name: 'first_stage', label: 'First met in', value: [linkToStage(firstStageWith(brings(id)))] });
const FOOT = [link('enemies/README', 'All enemies'), link('README', 'Index')];

export const enemyPages = (): readonly PageRecord[] => [overview(), raiders(), leapers(), weavers(), ...VEHICLE_KINDS.map(vehicle), hazards()];

function overview(): PageRecord {
  const first = (id: EnemyId): Text => [linkToStage(firstStageWith(brings(id)))];
  const row = (id: EnemyId, words: string): readonly Text[] => [[linkToEnemy(id)], words, first(id)];
  const head = ['Enemy', 'What it does', 'First met'];
  return {
    id: 'overview',
    kind: 'enemy',
    path: 'enemies/README',
    title: 'Enemies',
    summary: 'Raiders come on foot and in vehicles. Vehicles turn the road yellow where they are about to strike.',
    fields: [],
    notes: [
      'Blows cost more in later stages. Each page has the numbers for every stage.',
      'A number of soldiers is the most that a hit can cost. If fewer stand in the way, it costs less. Rammers, mines and crates always cost the full number.',
      say`Elites and the last boss have pages of their own: ${link('bosses/README')}.`,
    ],
    tables: [
      { heading: 'On foot', head, rows: [row('raider', 'Fight your squad one for one'), row('leaper', 'Jump from side to side'), row('weaver', 'Sway across the road')] },
      {
        heading: 'Vehicles',
        intro: `Destroying one repairs ${VEHICLE_REPAIR} car health, a rammer ${RAMMER.repair}. Those that stay ahead of you leave when an elite arrives.`,
        head,
        rows: VEHICLE_KINDS.map((id) => row(id, VEHICLES[id].brief)),
      },
      {
        heading: 'Hazards',
        intro: 'These lie on the road. Steer round them.',
        head,
        rows: [row('wreck', 'Blocks part of the road'), row('mine', 'Blows up when touched'), row('barrier', 'Leaves one gap')],
      },
    ],
    links: [link('README', 'Index')],
    categories: ['Enemies'],
  };
}

function raiders(): PageRecord {
  return {
    id: 'raider',
    kind: 'enemy',
    path: 'enemies/raider',
    title: ENEMY_NAMES.raider,
    summary: 'They come in packs and fight your squad one for one.',
    fields: [
      { name: 'type', label: 'Type', value: 'On foot' },
      firstField('raider'),
      { name: 'soldiers_lost', label: 'Soldiers lost', value: '1 for each raider that reaches the squad' },
      { name: 'car_damage', label: 'Car damage', value: `${PACK.carDamageEach} for each raider nobody stops` },
    ],
    notes: [
      `A soldier falls for each raider. The smaller side is gone in about ${seconds(PACK.tradeMs)}, and raiders left over go for the car.`,
      `They run ${speed(PACK.runSpeed)} faster than the road. Within ${metres(PACK.chaseWithin)} they follow you to the side at ${speed(PACK.chaseSpeed)}.`,
      `The last ${metres(PACK.rushWithin)} are a sprint: ${speed(PACK.rushSpeed)} faster still, and ${speed(PACK.rushChase)} to the side.`,
      `Those who touch the squad, or come within ${metres(PACK.grab)} of its edge, fight. The others run past, so dodging half a pack saves half the losses. Fewer than ${PACK.leastParted} don't split off.`,
      say`Blows from vehicles and elites cost more in later stages. A raider always costs the same, but packs get bigger and tougher.`,
    ],
    tables: [
      {
        heading: 'Packs by stage',
        intro: `${AT_THE_END} Pack is the usual size; single packs can be much smaller or larger.`,
        head: ['Where', 'Pack', 'Health each'],
        rows: everyPlace().map((place) => [place.where, whole(packAt(place)), whole(raiderHealth(place.ctx, place.atMs))]),
      },
    ],
    links: FOOT,
    categories: ['Enemies'],
  };
}

/** The two that move in a way of their own. */
function variant(id: 'leaper' | 'weaver', summary: string, weakPoint: string, notes: readonly Text[]): PageRecord {
  return {
    id,
    kind: 'enemy',
    path: `enemies/${id}`,
    title: ENEMY_NAMES[id],
    summary,
    fields: [{ name: 'type', label: 'Type', value: 'On foot' }, firstField(id), { name: 'weak_point', label: 'Weak point', value: weakPoint }],
    notes: [...notes, say`They fight like other ${link('enemies/raider')} and have the same health.`],
    tables: [],
    links: FOOT,
    categories: ['Enemies'],
  };
}

const leapers = (): PageRecord =>
  variant('leaper', 'Packs that jump from side to side on their way to you.', 'After the last jump they are slow to the side, and they never sprint', [
    `They jump ${metres(LEAPER.reach)} to one side every ${seconds(LEAPER.everyMs)}, from ${metres(LEAPER.startZ)} to ${metres(LEAPER.stopZ)} ahead of you.`,
    `A jump lasts ${seconds(LEAPER.airMs)}. Bullets pass under them in that time; blasts, fire and lightning still hit.`,
    `On the ground for good, they follow you to the side at only ${speed(LEAPER.chaseSpeed)}.`,
  ]);

const weavers = (): PageRecord =>
  variant('weaver', 'Packs that sway from side to side across the road.', 'The middle of their sway hardly follows you, and they never sprint', [
    `They swing ${metres(WEAVER.reach)} to either side, there and back in ${seconds(WEAVER.periodMs)}.`,
    `Within ${metres(PACK.chaseWithin)} the middle of the swing follows you at ${speed(WEAVER.chaseSpeed)}.`,
  ]);

function vehicle(id: VehicleKind): PageRecord {
  const { summary, warning, weakPoint, notes, columns, cells } = VEHICLES[id];
  const hits = columns.includes(HIT[0]);
  return {
    id,
    kind: 'enemy',
    path: `enemies/${id}`,
    title: ENEMY_NAMES[id],
    summary,
    fields: [
      { name: 'type', label: 'Type', value: 'Vehicle' },
      firstField(id),
      { name: 'warning', label: 'Warning', value: warning },
      { name: 'weak_point', label: 'Weak point', value: weakPoint },
      { name: 'repair', label: 'Repair for destroying it', value: `${id === 'rammer' ? RAMMER.repair : VEHICLE_REPAIR} car health${id === 'chainCar' ? ', for each car' : ''}` },
    ],
    notes,
    tables: [
      {
        heading: 'By stage',
        intro: `${AT_THE_END}${hits ? ' Soldiers and Car are what a hit costs at most.' : ''}`,
        head: ['Where', ...columns],
        rows: placesWith(brings(id)).map((place) => [place.where, ...cells(place)]),
      },
    ],
    links: FOOT,
    categories: ['Enemies'],
  };
}

/** All three on one page: there is little to say about each, and they come together. */
function hazards(): PageRecord {
  const { wreck, mine } = HAZARDS;
  const all = placesWith((pattern) => HAZARD_KINDS.some((id) => brings(id)(pattern)));
  const costs = (heading: string, intro: string, cell: 0 | 1): Table => ({
    heading,
    intro,
    head: ['Where', ...HAZARD_KINDS.map((id) => ENEMY_NAMES[id])],
    rows: all.map((place) => [place.where, ...HAZARD_KINDS.map((id) => blow(place.ctx, HAZARDS[id].soldiers, HAZARDS[id].carDamage)[cell])]),
  });
  return {
    id: 'hazards',
    kind: 'enemy',
    path: 'enemies/hazards',
    title: 'Hazards',
    summary: 'Wrecks, mines and walls lie on the road. Steer round them, or shoot what can be shot.',
    fields: [{ name: 'type', label: 'Type', value: 'Hazards' }, firstField('wreck')],
    notes: [
      `**${ENEMY_NAMES.wreck}:** ${metres(wreck.halfWidth * 2)} wide. It hits the soldiers in its way, and the car if that is in the way too.`,
      `**${ENEMY_NAMES.mine}:** goes off when any part of the squad comes within ${metres(mine.halfWidth + MINE_TRIGGER)}. It always costs the full number of soldiers, and hurts the car only if the car is over it.`,
      `**${ENEMY_NAMES.barrier}:** a low wall across the road with one gap. It hits everyone outside the gap, up to the number below on each side. The bigger the squad, the more of it stands outside.`,
      'Wrecks and mines can be shot. For walls it is no use: shots pass over them.',
      'Destroying one repairs nothing and brings no scrap.',
      say`${link('bosses/plow')} pushes wrecks at you that are ${metres(PLOW.wreckHalfWidth * 2)} wide, and ${link('bosses/overlord')} drops mines.`,
    ],
    tables: [
      costs('Soldiers lost', 'The most a hit can cost.', 0),
      costs('Car damage', 'If the car is in the way.', 1),
      {
        heading: 'Health',
        intro: AT_THE_END,
        head: ['Where', ENEMY_NAMES.wreck, ENEMY_NAMES.mine],
        rows: all.map((place) => [place.where, healthAt(place, wreck.health), healthAt(place, mine.health)]),
      },
    ],
    links: FOOT,
    categories: ['Enemies'],
  };
}
