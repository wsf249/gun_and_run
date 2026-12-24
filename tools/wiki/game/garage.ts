import { getCar, ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { SCRAP } from '../../../src/sim/content/scrap';
import { ALL_SUPPLIES, SUPPLY, SUPPLY_PRICES, supplyWords } from '../../../src/sim/content/supplies';
import { CAR_TRACKS, SHARED_TRACKS, TRACK_NAMES, UPGRADE_LEVELS, carTrackWords, priceOf, sharedTrackWords, spentOn, type TrackId } from '../../../src/sim/content/upgrades';
import { LONG_ROAD, STAGES, STARTER_CAR } from '../../../src/sim/modes/campaign';
import { link, say, type PageRecord, type Table, type Text } from '../core/page';
import { linkToCar } from './cars';
import { linkToStage } from './places';
import { winScrap } from './stages';
import { plain, times, whole } from './units';
import { unlockWords } from './unlocks';

const INDEX = [link('README', 'Index')];
const BASE = getCar(STARTER_CAR);
const LEVELS = Array.from({ length: UPGRADE_LEVELS }, (_, i) => i + 1);
const totalOf = (tracks: readonly TrackId[]): number => tracks.reduce((sum, track) => sum + spentOn(track, UPGRADE_LEVELS), 0);

export function upgradePage(): PageRecord {
  const car = totalOf(CAR_TRACKS);
  const shared = totalOf(SHARED_TRACKS);
  return {
    id: 'upgrades',
    kind: 'page',
    path: 'upgrades',
    title: 'Upgrades',
    summary: say`${link('scrap')} buys upgrades that last. Each has ${UPGRADE_LEVELS} levels, and selling a level pays back all it cost.`,
    fields: [],
    notes: [
      `Everything for one car costs ${whole(car)}. What all cars share costs ${whole(shared)}. For all ${ALL_CAR_IDS.length} cars that makes ${whole(car * ALL_CAR_IDS.length + shared)}.`,
      say`In the ${link('modes/sprint')} only ${TRACK_NAMES.scrap_income} counts.`,
    ],
    tables: [
      {
        heading: 'For one car',
        intro: 'You buy these again for each car.',
        head: ['Upgrade', 'At level 1'],
        rows: CAR_TRACKS.map((track) => [TRACK_NAMES[track], track === 'special' ? 'Depends on the car, see below' : carTrackWords(track, BASE, 1)]),
      },
      {
        heading: 'For all cars',
        intro: say`Soldiers count as cells for the ${linkToCar('nomad')}.`,
        head: ['Upgrade', 'At level 1', `At level ${UPGRADE_LEVELS}`],
        rows: SHARED_TRACKS.map((track) => [TRACK_NAMES[track], sharedTrackWords(track, 1), sharedTrackWords(track, UPGRADE_LEVELS)]),
      },
      {
        heading: 'Special rules',
        head: ['Car', 'Without', `At level ${UPGRADE_LEVELS}`],
        rows: ALL_CAR_IDS.map((id) => [[linkToCar(id)], carTrackWords('special', getCar(id), 0), carTrackWords('special', getCar(id), UPGRADE_LEVELS)]),
      },
      prices('Prices for one car', 'In scrap.', CAR_TRACKS),
      prices('Prices for all cars', 'In scrap.', SHARED_TRACKS),
    ],
    links: INDEX,
    categories: ['Upgrades'],
  };
}

/** Tracks with the same prices share a column. */
function prices(heading: string, intro: string, tracks: readonly TrackId[]): Table {
  const list = (track: TrackId): readonly string[] => [...LEVELS.map((level) => whole(priceOf(track, level - 1)!)), whole(spentOn(track, UPGRADE_LEVELS))];
  const columns = new Map<string, { readonly cells: readonly string[]; readonly names: string[] }>();
  for (const track of tracks) {
    const cells = list(track);
    const column = columns.get(cells.join()) ?? { cells, names: [] };
    column.names.push(TRACK_NAMES[track]);
    columns.set(cells.join(), column);
  }
  const all = [...columns.values()];
  return {
    heading,
    intro,
    head: ['Level', ...all.map(({ names }) => names.join(', '))],
    rows: [...LEVELS.map(String), 'All'].map((level, i) => [level, ...all.map(({ cells }) => cells[i]!)]),
  };
}

export function storePage(): PageRecord {
  const name = (id: (typeof ALL_SUPPLIES)[number]): string => supplyWords(id, BASE)[0];
  return {
    id: 'store',
    kind: 'page',
    path: 'store',
    title: 'Store',
    summary: say`Sells help for a single run, for ${link('scrap')}.`,
    fields: [
      { name: 'unlock', label: 'Unlock', value: unlockWords('store') },
      { name: 'modes', label: 'For', value: say`${link('stages/README', 'Campaign')} and ${link('modes/endless')}, not the ${link('modes/sprint')}` },
      { name: 'total_cost', label: 'All of it', value: `${whole(ALL_SUPPLIES.reduce((sum, id) => sum + SUPPLY_PRICES[id], 0))} scrap` },
    ],
    notes: [
      'Each thing is sold once a run. You pay as the run starts, and it is gone when the run ends. Starting again is without it.',
      say`**${name('start_power')}:** one of your ${link('powers/README', 'powers')}, at level ${LONG_ROAD.firstPowerLevel}. It takes up a slot.`,
      `**${name('order')}:** one of the cards at every pick, rerolls included, until it is at its last level or there is no slot for it.`,
      `**${name('leave_out')}:** at least ${SUPPLY.leastPool} powers always stay in the crates.`,
      `**${name('soldiers')}:** can't go over the squad limit.`,
    ],
    tables: [{ head: ['What', 'Effect', 'Scrap'], rows: ALL_SUPPLIES.map((id) => [...supplyWords(id, BASE), String(SUPPLY_PRICES[id])]) }],
    links: INDEX,
    categories: ['Mechanics'],
  };
}

export function scrapPage(): PageRecord {
  const rows: readonly (readonly [Text, number])[] = [
    [[link('enemies/raider', 'Raider')], SCRAP.perRaider],
    [[link('enemies/README', 'Vehicle')], SCRAP.perVehicle],
    [[link('crates', 'Crate')], SCRAP.perCrate],
    [[link('bosses/README', 'Boss')], SCRAP.perBoss],
    ['Minute of play', SCRAP.perMinute],
    [say`Line broken in the ${link('modes/sprint')}`, SCRAP.perLine],
  ];
  return {
    id: 'scrap',
    kind: 'page',
    path: 'scrap',
    title: 'Scrap',
    summary: 'The money of the game. Every run pays, won or lost.',
    fields: [],
    notes: [
      say`It buys ${link('upgrades')}, and help for one run in the ${link('store')}.`,
      'If you lose or leave, you keep all you earned until then. Only the reward for the win is missing.',
      say`${link('modes/endless')} can't be won, so it pays ${times(SCRAP.endlessRate)} for everything.`,
      say`The upgrade ${TRACK_NAMES.scrap_income} adds to all of it: ${sharedTrackWords('scrap_income', UPGRADE_LEVELS)} at its last level.`,
    ],
    tables: [
      { heading: 'What pays', head: ['For each', 'Scrap'], rows: rows.map(([label, amount]) => [label, plain(amount)]) },
      { heading: 'Winning a stage', intro: 'On top, every time you win it.', head: ['Stage', 'Scrap'], rows: STAGES.map(({ number, name }) => [[linkToStage(number, `${number}. ${name}`)], winScrap(number)]) },
    ],
    links: INDEX,
    categories: ['Mechanics'],
  };
}
