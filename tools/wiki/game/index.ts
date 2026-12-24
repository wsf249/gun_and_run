import { version } from '../../../package.json';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { PACK } from '../../../src/sim/content/combat';
import { ALL_POWER_IDS, MAX_POWER_LEVEL } from '../../../src/sim/content/powers';
import { UPGRADE_LEVELS } from '../../../src/sim/content/upgrades';
import { STAGES } from '../../../src/sim/modes/campaign';
import { link, type PageRecord } from '../core/page';
import type { Wiki } from '../core/site';
import { carPages, linkToCar } from './cars';
import { powerPages } from './powers';
import { seconds } from './units';

export { check, render } from '../core/site';

/** Keys for numbers in handwritten sentences. Add one when a sentence needs it. */
const facts = {
  'cars.count': String(ALL_CAR_IDS.length),
  'powers.count': String(ALL_POWER_IDS.length),
  'powers.levels': String(MAX_POWER_LEVEL),
  'upgrades.levels': String(UPGRADE_LEVELS),
  'stages.count': String(STAGES.length),
  'pack.tradeMs': seconds(PACK.tradeMs),
};

function index(): PageRecord {
  return {
    id: 'index',
    kind: 'wiki',
    path: 'README',
    title: 'Wiki',
    summary: `How the game is right now, in version ${version}. The numbers come straight out of the game.`,
    fields: [],
    notes: [],
    tables: [
      {
        head: ['Page', 'What is in it'],
        rows: [
          [[link('cars/README')], ALL_CAR_IDS.flatMap((id, i) => [...(i === 0 ? [] : [', ']), linkToCar(id)])],
          [[link('powers/README')], `All ${ALL_POWER_IDS.length}, by what they help, with their numbers at each level`],
        ],
      },
    ],
    links: [],
    categories: [],
  };
}

export const wiki: Wiki = {
  pages: [index(), ...carPages(), ...powerPages()],
  facts,
  banned: [{ words: /gun[\s_-]*(and|&|n)[\s_-]*run/i, why: "says the game's name, which isn't final: write \"the game\"" }],
};
