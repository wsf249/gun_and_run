import { version } from '../../../package.json';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { PACK } from '../../../src/sim/content/combat';
import { ALL_BOSS_IDS } from '../../../src/sim/content/enemies';
import { ALL_POWER_IDS, MAX_POWER_LEVEL } from '../../../src/sim/content/powers';
import { UPGRADE_LEVELS } from '../../../src/sim/content/upgrades';
import { STAGES } from '../../../src/sim/modes/campaign';
import { link, type PageLink, type PageRecord, type Text } from '../core/page';
import type { Wiki } from '../core/site';
import { bossPages, linkToBoss } from './bosses';
import { carPages, linkToCar } from './cars';
import { cratePage } from './crates';
import { enemyPages } from './enemies';
import { scrapPage, storePage, upgradePage } from './garage';
import { gatePage } from './gates';
import { modePages } from './modes';
import { powerPages } from './powers';
import { stagePages } from './stages';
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
  const row = (to: PageLink, words: Text): readonly Text[] => [[to], words];
  const listed = (links: readonly PageLink[]): Text => links.flatMap((to, i) => (i === 0 ? [to] : [', ', to]));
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
        heading: 'Your side',
        head: ['Page', 'What is in it'],
        rows: [
          row(link('cars/README'), listed(ALL_CAR_IDS.map(linkToCar))),
          row(link('powers/README'), `All ${ALL_POWER_IDS.length}, by what they help, with their numbers at each level`),
          row(link('gates'), 'What they do and what it takes to raise them'),
          row(link('crates'), 'Health, the pick of powers, boosts'),
        ],
      },
      {
        heading: 'The road',
        head: ['Page', 'What is in it'],
        rows: [
          row(link('modes/README'), listed([link('stages/README', 'Campaign'), link('modes/endless'), link('modes/sprint')])),
          row(link('stages/README'), `All ${STAGES.length}: what is new, who waits at the end, what you win`),
          row(link('enemies/README'), 'Raiders, vehicles and hazards: what they cost and how to beat them'),
          row(link('bosses/README'), listed(ALL_BOSS_IDS.map(linkToBoss))),
        ],
      },
      {
        heading: 'The garage',
        head: ['Page', 'What is in it'],
        rows: [
          row(link('scrap'), 'What pays, and how much'),
          row(link('upgrades'), 'What they do and what they cost'),
          row(link('store'), 'Help for a single run'),
        ],
      },
    ],
    links: [],
    categories: [],
  };
}

export const wiki: Wiki = {
  pages: [
    index(),
    ...carPages(),
    ...powerPages(),
    gatePage(),
    cratePage(),
    ...modePages(),
    ...stagePages(),
    ...enemyPages(),
    ...bossPages(),
    scrapPage(),
    upgradePage(),
    storePage(),
  ],
  facts,
  banned: [{ words: /gun[\s_-]*(and|&|n)[\s_-]*run/i, why: "says the game's name, which isn't final: write \"the game\"" }],
};
