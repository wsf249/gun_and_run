import { CRATE } from '../../../src/sim/content/combat';
import type { Threat } from '../../../src/sim/content/patterns';
import { scrapFor } from '../../../src/sim/content/scrap';
import { LONG_ROAD, STAGES, stageMode, type StageDefinition, type Unlock } from '../../../src/sim/modes/campaign';
import type { LookId } from '../../../src/sim/modes/types';
import { crateHealth, raiderHealth, vehicleHealth } from '../../../src/sim/run/strength';
import { wordsFor } from '../../../src/view/menu/unlocks';
import { link, say, type PageLink, type PageRecord, type Text } from '../core/page';
import { linkToBoss } from './bosses';
import { linkToCar } from './cars';
import { linkToEnemy, packAt } from './enemies';
import { blow, contextAt, linkToStage, stageEnd, stagePath, threatsOn, type Place } from './places';
import { clock, percent, times, whole } from './units';

const THREATS: Readonly<Record<Threat, PageLink>> = {
  rammer: linkToEnemy('rammer'),
  hazards: link('enemies/hazards'),
  shieldTruck: linkToEnemy('shieldTruck'),
  bomber: linkToEnemy('bomber'),
  leaper: linkToEnemy('leaper'),
  chainPair: linkToEnemy('chainCar'),
  drumTruck: linkToEnemy('drumTruck'),
  weaver: linkToEnemy('weaver'),
  slidingGates: link('gates', 'Sliding gates'),
};
const LOOKS: Readonly<Record<LookId, string>> = { day: 'Day', dusk: 'Dusk', night: 'Night, with rain' };
/** As the patterns are graded. */
const BUSY = { 1: 'easy', 2: 'busy', 3: 'hard', 4: 'several things at once' } as Readonly<Record<number, string>>;

const NOTHING = '–';
const listed = (links: readonly PageLink[]): Text => (links.length === 0 ? NOTHING : links.flatMap((to, i) => (i === 0 ? [to] : [', ', to])));

function linkToUnlock(unlock: Unlock): PageLink {
  if (unlock.kind === 'car') return linkToCar(unlock.id);
  if (unlock.kind === 'power') return link(`powers/${unlock.id}`);
  return unlock.kind === 'store' ? link('store') : link(`modes/${unlock.id}`, `${wordsFor(unlock).name} mode`);
}

/** Scrap for the win alone. */
export const winScrap = (number: number): string =>
  whole(
    scrapFor({
      mode: stageMode(number),
      won: true,
      timeMs: 0,
      linesBroken: 0,
      stats: { damage: {}, killsByKind: {}, kills: 0, cratesBroken: 0, vehiclesDestroyed: 0, bossesBeaten: 0, soldiersLost: 0 },
    }),
  );

const packCell = (place: Place): string => whole(packAt(place));
const raiderCell = ({ ctx, atMs }: Place): string => whole(raiderHealth(ctx, atMs));

export const stagePages = (): readonly PageRecord[] => [overview(), ...STAGES.map(stagePage)];

/** The campaign itself, as it is nothing but its stages. */
function overview(): PageRecord {
  return {
    id: 'overview',
    kind: 'stage',
    path: 'stages/README',
    title: 'Stages',
    summary: `The campaign has ${STAGES.length} stages. Beat the boss at the end of one to open the next.`,
    fields: [],
    notes: [
      `You start each stage with ${LONG_ROAD.startSquad} soldiers. The limit is ${LONG_ROAD.squadCap}, and there is room for ${LONG_ROAD.powerSlots} powers.`,
      'You lose when the car has no health left. Scrap earned until then is yours to keep.',
      say`Soldiers and limit are without ${link('upgrades')} and the rules of some ${link('cars/README', 'cars')}.`,
    ],
    tables: [
      {
        head: ['Stage', 'New', 'Ends with'],
        rows: STAGES.map(({ number, name, introduces, meetings }) => [
          [linkToStage(number, `${number}. ${name}`)],
          listed(introduces.map(({ threat }) => THREATS[threat])),
          [linkToBoss(meetings.at(-1)!.id)],
        ]),
      },
      {
        heading: 'What you win',
        intro: say`The first win opens these. Every win pays ${link('scrap')}.`,
        head: ['Stage', 'Unlocks', 'Scrap'],
        rows: STAGES.map(({ number, unlocks }) => [[linkToStage(number)], listed(unlocks.map(linkToUnlock)), winScrap(number)]),
      },
      {
        heading: 'How hard they are',
        intro: say`At the end of each stage. Pack is the usual number of ${linkToEnemy('raider')} and Health what one of them has. Crash is what running into a ${link('crates', 'crate')} costs in soldiers, as an example of how blows get dearer.`,
        head: ['Stage', 'Pack', 'Health', 'Crash'],
        rows: STAGES.map(({ number }) => {
          const place = stageEnd(number);
          return [place.where, packCell(place), raiderCell(place), blow(place.ctx, CRATE.soldierCost, 0)[0]];
        }),
      },
    ],
    links: [link('modes/README', 'All modes'), link('README', 'Index')],
    categories: ['Stages'],
  };
}

function stagePage(stage: StageDefinition): PageRecord {
  const { number, name, flavour, look, introduces, difficulty, meetings, harm, unlocks } = stage;
  const mode = stageMode(number);
  const { lengthMs } = mode;
  const here = threatsOn(mode);
  const familiar = [...here].filter((threat) => introduces.every((added) => added.threat !== threat));
  /** On whole five seconds, as nobody meets anything at 0:33.75. */
  const moments = [1 / 4, 1 / 2, 1].map((share): Place => {
    const atMs = Math.round((lengthMs! * share) / 5000) * 5000;
    return { where: clock(atMs), atMs, ctx: contextAt(mode, atMs) };
  });
  const row = (label: string, cell: (place: Place) => string): readonly string[] => [label, ...moments.map(cell)];
  const [early, late] = difficulty.map((grade) => BUSY[grade]!);
  const [first, next] = [STAGES[number - 2], STAGES[number]];
  return {
    id: String(number),
    kind: 'stage',
    path: stagePath(number),
    title: name,
    summary: flavour,
    fields: [
      { name: 'number', label: 'Stage', value: `${number} of ${STAGES.length}` },
      { name: 'introduces', label: 'New here', value: introduces.length === 0 ? 'Nothing' : listed(introduces.map(({ threat }) => THREATS[threat])) },
      ...(familiar.length === 0 ? [] : [{ name: 'enemies', label: 'Also here', value: listed(familiar.map((threat) => THREATS[threat])) }]),
      { name: 'rewards', label: 'Unlocks', value: listed(unlocks.map(linkToUnlock)) },
      { name: 'scrap', label: 'Scrap for a win', value: winScrap(number) },
      { name: 'length', label: 'Road', value: `${clock(lengthMs!)}, plus the fights` },
      { name: 'look', label: 'Look', value: LOOKS[look] },
    ],
    notes: introduces.map(({ threat, words }) => say`${THREATS[threat]}: the game says "${words}".`),
    tables: [
      {
        heading: 'Bosses',
        intro: `When is time on the road. Speed is how fast ${meetings.length === 1 ? 'it attacks' : 'they attack'}; more means shorter warnings.`,
        head: ['Boss', 'When', 'Health', 'Speed'],
        rows: meetings.map(({ id, atMs, health, tempo }) => [[linkToBoss(id)], clock(atMs), whole(health), times(tempo)]),
      },
      {
        heading: 'How hard it is',
        intro: early === late ? `Traffic: ${early} all the way.` : `Traffic: ${early} at first, ${late} later.`,
        head: ['', ...moments.map(({ where }) => where as string)],
        rows: [
          row('Raiders in a pack', packCell),
          row('Health of a raider', raiderCell),
          ...(here.has('rammer') ? [row('Health of a rammer', ({ ctx, atMs }) => whole(vehicleHealth(ctx, atMs)))] : []),
          row('Health of a crate', ({ ctx, atMs }) => whole(crateHealth(ctx, atMs))),
        ],
      },
    ],
    closing: harm === STAGES[0]!.harm ? `Blows cost the least here: running into a crate takes ${blow(moments[0]!.ctx, CRATE.soldierCost, 0)[0]} soldiers.` : `Blows cost ${percent(harm / STAGES[0]!.harm - 1)} more than in stage 1. Running into a crate takes ${blow(moments[0]!.ctx, CRATE.soldierCost, 0)[0]} soldiers.`,
    links: [...(first === undefined ? [] : [linkToStage(first.number, 'Stage before')]), ...(next === undefined ? [] : [linkToStage(next.number, 'Next stage')]), link('stages/README', 'All stages'), link('README', 'Index')],
    categories: ['Stages'],
  };
}
