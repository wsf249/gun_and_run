import { ALL_CAR_IDS, getCar, hasSoldiers } from '../../../src/sim/content/cars';
import { ALL_POWER_IDS, MAX_POWER_LEVEL, POWERS, POWER_KIND_NAMES, type PowerId, type PowerKind } from '../../../src/sim/content/powers';
import { LONG_ROAD } from '../../../src/sim/modes/campaign';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { link, type Field, type PageRecord, type Table, type Text } from '../core/page';
import { carPath, linkToCar } from './cars';
import { levelRows } from './powerFields';
import { POWER_WORDS } from './powerWords';
import { UNLOCK_NOTE, isOpenFromStart, unlockCell, unlockWords } from './unlocks';

const CATEGORIES: Readonly<Record<PowerKind, string>> = { squad: 'Squad powers', gun: 'Gun powers', gates: 'Gate powers', car: 'Car powers' };
const KINDS = Object.keys(POWER_KIND_NAMES) as readonly PowerKind[];
const LEVELS = Array.from({ length: MAX_POWER_LEVEL }, (_, i) => String(i + 1));
const NO_SQUAD = ALL_CAR_IDS.filter((id) => !hasSoldiers(getCar(id)));

/** The cars that can't use what needs a squad, as links with commas. */
const carsWithoutSquad = (): readonly (string | ReturnType<typeof link>)[] => NO_SQUAD.flatMap((id, i) => [i === 0 ? 'the ' : ', the ', linkToCar(id)]);

export const powerPages = (): readonly PageRecord[] => [overview(), ...ALL_POWER_IDS.map(powerPage)];

function overview(): PageRecord {
  const rows = (kind: PowerKind): readonly (readonly Text[])[] =>
    ALL_POWER_IDS.filter((id) => POWERS[id].kind === kind).map((id) => [[link(`powers/${id}`)], POWERS[id].effect[0], unlockCell(id)]);
  return {
    id: 'overview',
    kind: 'power',
    path: 'powers/README',
    title: 'Powers',
    summary: `There are ${ALL_POWER_IDS.length} powers. They come out of crates, last for one run and have ${MAX_POWER_LEVEL} levels each.`,
    fields: [],
    notes: [
      `The campaign and endless have room for ${LONG_ROAD.powerSlots} powers, and a new one starts at level ${LONG_ROAD.firstPowerLevel}.`,
      `The sprint has room for ${SPRINT.powerSlots}, and a new one starts at level ${SPRINT.firstPowerLevel}.`,
      UNLOCK_NOTE,
    ],
    tables: KINDS.map((kind): Table => {
      const needy = ALL_POWER_IDS.filter((id) => POWERS[id].kind === kind).every((id) => POWERS[id].needsSquad);
      return {
        heading: POWER_KIND_NAMES[kind],
        ...(needy ? { intro: ['These need soldiers, so they are never offered to ', ...carsWithoutSquad(), '.'] } : {}),
        head: ['Power', 'At level 1', 'Unlock'],
        rows: rows(kind),
      };
    }),
    links: [link('README', 'Index')],
    categories: ['Powers'],
  };
}

function powerPage(id: PowerId): PageRecord {
  const { displayName, kind, effect, needsSquad } = POWERS[id];
  const { how, twist } = POWER_WORDS[id];
  const fields: readonly Field[] = [
    { name: 'type', label: 'Type', value: POWER_KIND_NAMES[kind] },
    ...(needsSquad ? [{ name: 'needs_squad', label: 'Needs a squad', value: ['Yes, so not for ', ...carsWithoutSquad()] }] : []),
    { name: 'level_3', label: `Level ${MAX_POWER_LEVEL}`, value: effect[MAX_POWER_LEVEL - 1]! },
    { name: 'unlock', label: 'Unlock', value: unlockWords(id) },
  ];
  return {
    id,
    kind: 'power',
    path: `powers/${id}`,
    title: displayName,
    summary: `${effect[0]}.`,
    fields,
    notes: how,
    tables: [{ heading: 'Levels', head: ['Level', ...LEVELS], rows: levelRows(id) }, ...(id === 'extra_barrel' ? [extraShots()] : [])],
    ...(twist === null ? {} : { closing: typeof twist === 'string' ? `**At level ${MAX_POWER_LEVEL}:** ${twist}` : [`**At level ${MAX_POWER_LEVEL}:** `, ...twist] }),
    links: [link('powers/README', 'All powers'), link('README', 'Index')],
    categories: ['Powers', CATEGORIES[kind], ...(isOpenFromStart(id) ? ['Starting powers'] : [])],
  };
}

/** The one number of a power that lies with the cars. */
function extraShots(): Table {
  return {
    heading: 'Extra shots at a time',
    head: ['Car', ...LEVELS],
    rows: ALL_CAR_IDS.map((id) => [[link(carPath(id))], ...getCar(id).gun.extraShots.map(String)]),
  };
}
