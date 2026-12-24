import { version } from '../../../package.json';
import { ALL_CAR_IDS } from '../../../src/sim/content/cars';
import { ALL_BOSS_IDS } from '../../../src/sim/content/enemies';
import { ALL_POWER_IDS } from '../../../src/sim/content/powers';
import { STAGES } from '../../../src/sim/modes/campaign';
import { link, type PageLink, type PageRecord, type Text } from '../core/page';
import { approvalOf, type Approval, type Reviewed } from '../core/review';
import type { Files, Wiki } from '../core/site';
import { bossPages, linkToBoss } from './bosses';
import { carPages, linkToCar } from './cars';
import { cratePage } from './crates';
import { enemyPages } from './enemies';
import { FACTS } from './facts';
import { scrapPage, storePage, upgradePage } from './garage';
import { gatePage } from './gates';
import { modePages } from './modes';
import { PICTURES } from './pictures';
import { powerPages } from './powers';
import { prosePages, proseTable, type ProseId } from './prose';
import { stagePages } from './stages';
import { WATCH } from './watch';

export { check, checkImages, render } from '../core/site';
export * from '../core/review';
export { WATCH };

function index(approval: (path: ProseId) => Approval): PageRecord {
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
      proseTable(approval),
      {
        heading: 'Your side',
        head: ['Page', 'What is in it'],
        rows: [
          row(link('cars/README'), listed(ALL_CAR_IDS.map(linkToCar))),
          row(link('powers/README'), `All ${ALL_POWER_IDS.length}, by what they help, with their numbers at each level`),
        ],
      },
      {
        heading: 'What you meet',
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

function withPicture(page: PageRecord): PageRecord {
  const image = PICTURES.get(page.path)?.image;
  return image === undefined ? page : { ...page, image };
}

/** The index tells which of the pages, as they are now, have been approved. */
export const wikiFor = (current: Files, reviewed: Reviewed): Wiki => ({
  pages: [
    index((path) => approvalOf(current[`${path}.md`] ?? '', path, reviewed)),
    ...prosePages(),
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
  ].map(withPicture),
  facts: FACTS,
  banned: [{ words: /gun[\s_-]*(and|&|n)[\s_-]*run/i, why: "says the game's name, which isn't final: write \"the game\"" }],
});
