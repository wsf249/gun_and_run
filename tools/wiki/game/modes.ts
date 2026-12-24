import { CRATE } from '../../../src/sim/content/combat';
import { TRACK_NAMES } from '../../../src/sim/content/upgrades';
import { LONG_ROAD, STARTER_CAR } from '../../../src/sim/modes/campaign';
import { ENDLESS } from '../../../src/sim/modes/endless';
import { SPRINT } from '../../../src/sim/modes/sprint';
import type { ModeId } from '../../../src/sim/modes/types';
import { Run } from '../../../src/sim/run/Run';
import { raiderHealth, vehicleHealth } from '../../../src/sim/run/strength';
import { wordsFor } from '../../../src/view/menu/unlocks';
import { link, say, type PageRecord, type Table, type Text } from '../core/page';
import { endlessMeetings, linkToBoss } from './bosses';
import { packAt } from './enemies';
import { blow, contextAt, endlessAt } from './places';
import { clock, count, metres, percent, speed, times, whole } from './units';
import { unlockWords } from './unlocks';

const FOOT = [link('modes/README', 'All modes'), link('README', 'Index')];
const MINUTES = [1, 2, 3, 5, 8];
const PAGES: Readonly<Record<ModeId, Text>> = { campaign: [link('stages/README', 'Campaign')], endless: [link('modes/endless')], sprint: [link('modes/sprint')] };

export const modePages = (): readonly PageRecord[] => [overview(), endless(), sprint()];

const lineOf = (id: ModeId): string => `${wordsFor({ kind: 'mode', id }).line}.`.replace('?.', '?');

function overview(): PageRecord {
  const ids = Object.keys(PAGES) as readonly ModeId[];
  return {
    id: 'overview',
    kind: 'mode',
    path: 'modes/README',
    title: 'Modes',
    summary: `There are ${ids.length} ways to play. All pay scrap.`,
    fields: [],
    notes: [],
    tables: [
      { head: ['Mode', 'What it is', 'Unlock'], rows: ids.map((id) => [PAGES[id], lineOf(id), unlockWords(id)]) },
      {
        heading: 'Compared',
        head: ['', 'Campaign', 'Endless', 'Sprint'],
        rows: [
          ['Soldiers at the start', LONG_ROAD.startSquad, ENDLESS.startSquad, SPRINT.startSquad].map(String),
          ['Squad limit', LONG_ROAD.squadCap, ENDLESS.squadCap, SPRINT.squadCap].map(String),
          ['Power slots', LONG_ROAD.powerSlots, ENDLESS.powerSlots, SPRINT.powerSlots].map(String),
          ['New powers at level', LONG_ROAD.firstPowerLevel, ENDLESS.firstPowerLevel, SPRINT.firstPowerLevel].map(String),
          ['Things you buy help', 'Yes', 'Yes', 'No'],
          ['Your best is', 'Time', 'Metres', 'Points'],
        ],
      },
    ],
    links: [link('README', 'Index')],
    categories: ['Modes'],
  };
}

function endless(): PageRecord {
  const { rota, rise } = ENDLESS;
  const joins = ENDLESS.stream!.decks[2]!.fromMs;
  return {
    id: 'endless',
    kind: 'mode',
    path: 'modes/endless',
    title: 'Endless',
    summary: lineOf('endless'),
    fields: [
      { name: 'unlock', label: 'Unlock', value: unlockWords('endless') },
      { name: 'score', label: 'Score', value: 'Metres driven' },
      { name: 'start', label: 'You start with', value: count(ENDLESS.startSquad, 'soldier') },
      { name: 'ends', label: 'It ends when', value: 'The car has no health left' },
    ],
    notes: [
      `The road goes by at ${speed(ENDLESS.roadSpeed)}, also during fights.`,
      `From ${clock(rise!.fromMs)} on, everything but bosses gains ${percent(rise!.health)} health a minute, and blows cost ${percent(rise!.harm)} more a minute. Both add up without end.`,
      say`Enemies that the campaign brings after its fifth stage join in at ${clock(joins)}.`,
      `Each boss is ${percent(rota!.growth - 1)} tougher than the one before, on top of its own health. Each is also ${percent(rota!.tempoStep)} faster, up to ${times(rota!.mostTempo)}.`,
      say`${link('upgrades')} and the ${link('store')} count here, and ${link('scrap')} pays more.`,
    ],
    tables: [
      {
        heading: 'Bosses',
        intro: 'When is time on the road: the clock stands still during fights.',
        head: ['When', 'Boss', 'Health', 'Speed'],
        rows: endlessMeetings().map(({ id, atMs, health, tempo }) => [clock(atMs), [linkToBoss(id)], whole(health), times(tempo)]),
      },
      {
        heading: 'How hard it gets',
        intro: say`Pack is the usual number of ${link('enemies/raider')}, Health what one of them has. Crash is what running into a ${link('crates', 'crate')} costs in soldiers.`,
        head: ['Time', 'Pack', 'Health', 'Crash'],
        rows: MINUTES.map((minute) => endlessAt(minute * 60_000)).map((place) => [
          clock(place.atMs),
          whole(packAt(place)),
          whole(raiderHealth(place.ctx, place.atMs)),
          blow(place.ctx, CRATE.soldierCost, 0)[0],
        ]),
      },
    ],
    links: FOOT,
    categories: ['Modes'],
  };
}

function sprint(): PageRecord {
  const { finale, score } = SPRINT;
  return {
    id: 'sprint',
    kind: 'mode',
    path: 'modes/sprint',
    title: 'Sprint',
    summary: lineOf('sprint'),
    fields: [
      { name: 'unlock', label: 'Unlock', value: unlockWords('sprint') },
      { name: 'score', label: 'Score', value: 'Points' },
      { name: 'start', label: 'You start with', value: count(SPRINT.startSquad, 'soldier') },
      { name: 'ends', label: 'It ends when', value: 'A line holds, the last one breaks, or the car has no health left' },
    ],
    notes: [
      say`Car and squad upgrades do nothing here and the ${link('store')} is closed, so a best score is about play alone. Only ${TRACK_NAMES.scrap_income} still counts.`,
      say`There is room for ${SPRINT.powerSlots} ${link('powers/README', 'powers')}, and each starts at level ${SPRINT.firstPowerLevel}.`,
      say`The only vehicle is the ${link('enemies/rammer')}. No bosses come.`,
    ],
    tables: [
      {
        heading: 'Points',
        head: ['For each', 'Points'],
        rows: [
          [`Second, up to ${clock(finale.atMs)}`, score.perSecond],
          ['Raider', score.perKill],
          ['Vehicle', score.perVehicle],
          ['Crate', score.perCrate],
          ['Line broken', score.perLine],
        ].map((row) => row.map(String)),
      },
      charge(),
      {
        heading: 'How hard it gets',
        intro: `One raider has ${whole(raiderHealth(contextAt(SPRINT, 0), 0))} health all the way.`,
        head: ['Time', 'Raiders in a pack', 'Health of a rammer'],
        rows: [20_000, 40_000, 51_000].map((atMs) => {
          const place = { where: '', atMs, ctx: contextAt(SPRINT, atMs) };
          return [clock(atMs), whole(packAt(place)), whole(vehicleHealth(place.ctx, atMs))];
        }),
      },
    ],
    links: FOOT,
    categories: ['Modes'],
  };
}

/** Asks real barricades what they cost: untouched, shot at for ever, and through the gap as well. */
function charge(): Table {
  const { finale } = SPRINT;
  const { barricades } = new Run({ mode: SPRINT, car: STARTER_CAR, seed: 1 });
  barricades.spawn(finale.runUp);
  const costs = barricades.list.map((line) => {
    /** Anywhere the gap is not. */
    const beside = line.weakX + 2 * finale.weakSpot.halfWidth;
    const fresh = [barricades.costOf(line, beside), barricades.costOf(line, line.weakX)];
    barricades.damage(line, Infinity, 'car');
    return [...fresh, barricades.costOf(line, line.weakX)].map(String);
  });
  const { halfWidth, step } = finale.weakSpot;
  return {
    heading: 'The charge',
    intro: say`After ${clock(finale.atMs)} the squad runs into ${finale.lines} lines, ${metres(finale.spacing)} apart, at ${speed(finale.chargeSpeed)}. The number on a line is what it costs in soldiers. Shooting lowers it by 1 for every ${finale.healthPerCost} damage, down to half. Steer through the gap in the line and it costs half of what is left: the gap is ${metres(halfWidth * 2)} wide and only the middle of the car has to fit. The next one is ${metres(step[0])} to ${metres(step[1])} to the side. Without soldiers the car pays ${finale.ramHealthPerCost} health for each.`,
    head: ['Line', 'Full', 'Gap', 'Shot, gap'],
    rows: costs.map((cells, i) => [String(i + 1), ...cells]).filter((_, i) => i % 2 === 0),
  };
}
