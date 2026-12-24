import { CRATE } from '../../../src/sim/content/combat';
import { HARD_CRATES } from '../../../src/sim/content/patterns';
import { BOOSTS, CELLS_BOOST, MAX_POWER_LEVEL } from '../../../src/sim/content/powers';
import { SUPPLY_PRICES, supplyWords } from '../../../src/sim/content/supplies';
import { getCar } from '../../../src/sim/content/cars';
import { LONG_ROAD, STAGES, STARTER_CAR, stageMode } from '../../../src/sim/modes/campaign';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { CARDS_PER_DRAFT } from '../../../src/sim/run/draft';
import { crateHealth } from '../../../src/sim/run/strength';
import { link, say, type PageRecord } from '../core/page';
import { AT_THE_END, blow, everyPlace, linkToStage } from './places';
import { percent, whole } from './units';

/** The first stage whose crates ask for something. */
export const costlyCratesFrom = (): number => STAGES.find(({ number }) => stageMode(number).stream!.crateDecks.some(({ patterns }) => patterns === HARD_CRATES))!.number;

export function cratePage(): PageRecord {
  const costly = costlyCratesFrom();
  const name = (id: 'order' | 'start_power'): string => supplyWords(id, getCar(STARTER_CAR))[0];
  return {
    id: 'crates',
    kind: 'page',
    path: 'crates',
    title: 'Crates',
    summary: say`Shoot a crate open and pick one of ${CARDS_PER_DRAFT} ${link('powers/README', 'powers')}.`,
    fields: [],
    notes: [
      'Run into a crate and you get nothing. It costs soldiers, and hurts the car only if there are none left.',
      say`From ${linkToStage(costly, `stage ${costly}`)} on, a crate asks for something: the better gate, or a fight with raiders. One that raiders guard has less health.`,
      say`Beating one of the ${link('bosses/README')} brings a pick as well, unless the run ends there.`,
    ],
    tables: [
      {
        heading: 'By stage',
        intro: `${AT_THE_END} Soldiers and Car are what running into one costs.`,
        head: ['Where', 'Health', 'Soldiers', 'Car'],
        rows: everyPlace().map((place) => [place.where, whole(crateHealth(place.ctx, place.atMs)), ...blow(place.ctx, CRATE.soldierCost, CRATE.carDamage)]),
      },
      {
        heading: 'The pick',
        intro: 'The run stands still while you choose. All cards are different.',
        head: ['', 'Campaign, endless', 'Sprint'],
        rows: [
          ['Room for powers', String(LONG_ROAD.powerSlots), String(SPRINT.powerSlots)],
          ['A new power starts at level', String(LONG_ROAD.firstPowerLevel), String(SPRINT.firstPowerLevel)],
          ['Chance that a card raises a power you own', percent(LONG_ROAD.upgradeOfferChance), percent(SPRINT.upgradeOfferChance)],
        ],
      },
      {
        heading: 'When no power is left',
        intro: `With every slot full and every power at level ${MAX_POWER_LEVEL}, boosts take their place.`,
        head: ['Boost', 'What it does'],
        rows: Object.values(BOOSTS).map(({ displayName, effect }) => [displayName, effect]),
      },
    ],
    closing: say`The ${link('cars/nomad')} gets ${CELLS_BOOST.displayName} instead of ${BOOSTS.recruits.displayName}: ${CELLS_BOOST.effect}. ${link('upgrades', 'Rerolls')} swap the cards for others. The ${link('store')} sells a ${name('start_power').toLowerCase()} (${SUPPLY_PRICES.start_power} scrap) and a ${name('order').toLowerCase()}, which puts one power in every pick (${SUPPLY_PRICES.order}).`,
    links: [link('README', 'Index')],
    handwritten: true,
    categories: ['Mechanics'],
  };
}
