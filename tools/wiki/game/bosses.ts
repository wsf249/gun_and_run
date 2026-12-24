import {
  ALL_BOSS_IDS,
  BOMB,
  BOSS_NAMES,
  BOSS_REPAIR,
  BOSS_RUSH,
  ENEMY_SHOT,
  FANGS,
  HAZARDS,
  HIVE,
  OVERLORD,
  PLOW,
  type BossId,
} from '../../../src/sim/content/enemies';
import { SCRAP } from '../../../src/sim/content/scrap';
import { STAGES, stageMode } from '../../../src/sim/modes/campaign';
import { ENDLESS } from '../../../src/sim/modes/endless';
import { rotaMeeting, type Meeting } from '../../../src/sim/modes/types';
import { link, say, type PageLink, type PageRecord, type Table, type Text } from '../core/page';
import { blow, contextAt, endlessAt, linkToStage, stageEnd, type Place } from './places';
import { clock, count, metres, percent, seconds, times, whole } from './units';

/** Twice round, which is further than most runs get. */
const ENDLESS_MEETINGS = ENDLESS.rota!.order.length * 2;

export const linkToBoss = (id: BossId): PageLink => link(`bosses/${id}`);
export const endlessMeetings = (): readonly Meeting[] => Array.from({ length: ENDLESS_MEETINGS }, (_, n) => rotaMeeting(ENDLESS.rota!, n));

interface Encounter extends Meeting {
  readonly place: Place;
}

/** Everywhere a boss turns up. */
function encounters(id: BossId): readonly Encounter[] {
  const inStages = STAGES.flatMap(({ number, meetings }) =>
    meetings.map((meeting) => ({ ...meeting, place: { ...stageEnd(number), ctx: contextAt(stageMode(number), meeting.atMs) } })),
  );
  return [...inStages, ...endlessMeetings().map((meeting) => ({ ...meeting, place: endlessAt(meeting.atMs) }))].filter((meeting) => meeting.id === id);
}

interface BossWords {
  readonly summary: string;
  readonly weakPoint: string;
  /** The warning before its main attack, at normal speed. */
  readonly warnMs: number;
  readonly notes: readonly Text[];
  readonly hits: (all: readonly Encounter[]) => Table;
}

const bullets = (volleys: number): string => count(volleys * 2, 'bullet');
/** What one attack costs wherever the boss turns up. */
const byPlace = (soldiers: number, carDamage: number) => (all: readonly Encounter[]): Table => ({
  heading: 'If it hits you',
  intro: 'What one hit costs at most.',
  head: ['Where', 'Soldiers', 'Car'],
  rows: all.map(({ place }) => [place.where, ...blow(place.ctx, soldiers, carDamage)]),
});

const WORDS: Readonly<Record<BossId, BossWords>> = {
  plow: {
    summary: 'A huge blade that pushes wrecks down two of the three lanes.',
    weakPoint: `Its engine, open for ${seconds(PLOW.exposedMs)} after each push`,
    warnMs: PLOW.warnMs,
    notes: [
      'Two lanes turn yellow, and yours is always one of them. The free lane is right next to yours.',
      `Until the engine opens, only ${percent(PLOW.closedArmor)} of your damage gets through.`,
      `Below ${percent(PLOW.enragedBelow)} health it pushes twice before the engine opens.`,
    ],
    hits: byPlace(HAZARDS.wreck.soldiers, HAZARDS.wreck.carDamage),
  },
  fangs: {
    summary: 'Two cars that take turns to fire down your lane.',
    weakPoint: 'No armor. Each car has half of the health',
    warnMs: FANGS.aimMs,
    notes: [
      `One car fires ${bullets(FANGS.volleys)} down the lane you were in when it took aim. The strip is ${metres(FANGS.laneHalfWidth * 2)} wide.`,
      `One turn in ${FANGS.bothEvery}, both fire: one down your lane, one down another. The last lane is free.`,
      `The car that is left is ${percent(FANGS.survivorTempo - 1)} faster, and every second attack is a charge down your lane.`,
      'A bullet hurts the car only when you have no soldiers left.',
    ],
    hits: (all) => ({
      heading: 'If it hits you',
      intro: 'What one bullet costs, and what the charge costs at most.',
      head: ['Where', 'Bullet', 'Charge', 'Charge, car'],
      rows: all.map(({ place }) => [place.where, blow(place.ctx, ENEMY_SHOT.soldiers, 0)[0], ...blow(place.ctx, FANGS.soldiers, FANGS.carDamage)]),
    }),
  },
  hive: {
    summary: 'A truck full of raiders, who run out of its three doors.',
    weakPoint: 'The doors. When all three are gone, the rest lies open',
    warnMs: HIVE.aimMs,
    notes: [
      `The doors open one after another. Yellow shows which, ${seconds(HIVE.warnMs)} ahead. A pack about ${percent(HIVE.packSize)} of the usual size runs out, and the door stays open for ${seconds(HIVE.openMs)}.`,
      `Each door has ${percent(HIVE.doorHealth)} of the health. An open door takes full damage, a closed one ${percent(HIVE.closedArmor)} and the truck behind them ${percent(HIVE.hullArmor)}.`,
      `Without doors no more raiders come. It slams down on your half of the road instead, in a strip ${metres(HIVE.halfWidth * 2)} wide.`,
    ],
    hits: byPlace(HIVE.soldiers, HIVE.carDamage),
  },
  overlord: {
    summary: 'A road train in three sections, fought one after another. The last boss.',
    weakPoint: 'Bomb rack and engine, each open only part of the time',
    warnMs: OVERLORD.aimMs,
    notes: [
      'It overtakes you on the side of the road you are not on. Stay out of the yellow.',
      `**Turrets** (${percent(OVERLORD.health[0])} of the health): two of them. Each fires ${bullets(OVERLORD.volleys)} along a yellow line across the road, at first mostly one at a time. They have no armor.`,
      `**Bomb rack** (${percent(OVERLORD.health[1])}): bombs fall on two of the three lanes, again and again. The free lane is always right next to yours. The rack is open while it throws and ${seconds(OVERLORD.rackOpenMs)} longer, then drops mines behind it. Closed, it takes ${percent(OVERLORD.rackArmor)} of your damage.`,
      `**Cab** (${percent(OVERLORD.health[2])}): brakes hard into your side of the road, ${seconds(OVERLORD.slamWarnMs)} after the yellow. Then its engine is open for ${seconds(OVERLORD.overheatMs)}. Closed, it takes ${percent(OVERLORD.coreArmor)}. Raiders come to its help.`,
      'A section you destroy rolls back past you on the side you are not on. Then a pair of green gates comes by before the next section starts.',
    ],
    hits: (all) => ({
      heading: 'If it hits you',
      intro: say`What each attack costs at most, in ${all[0]!.place.where}. In ${link('modes/endless')} it is more.`,
      head: ['Attack', 'Soldiers', 'Car'],
      rows: [
        ['Overtaking', ...blow(all[0]!.place.ctx, OVERLORD.soldiers / 2, OVERLORD.carDamage / 2)],
        ['A bullet', ...blow(all[0]!.place.ctx, ENEMY_SHOT.soldiers, ENEMY_SHOT.carDamage)],
        ['A bomb', ...blow(all[0]!.place.ctx, BOMB.soldiers, BOMB.carDamage)],
        ['A mine', ...blow(all[0]!.place.ctx, HAZARDS.mine.soldiers, HAZARDS.mine.carDamage)],
        ['Cab or loose section', ...blow(all[0]!.place.ctx, OVERLORD.soldiers, OVERLORD.carDamage)],
      ],
    }),
  },
};

/** The Overlord is a boss; the others are elites, wherever the game talks about them. */
const isElite = (id: BossId): boolean => id !== 'overlord';
const rushAfter = (id: BossId): number => (isElite(id) ? BOSS_RUSH.afterMs : OVERLORD.rushAfterMs);

export const bossPages = (): readonly PageRecord[] => [overview(), ...ALL_BOSS_IDS.map(bossPage)];

function overview(): PageRecord {
  const stagesOf = (id: BossId): Text => {
    const numbers = STAGES.filter(({ meetings }) => meetings.some((meeting) => meeting.id === id)).map(({ number }) => number);
    return numbers.flatMap((number, i) => [i === 0 ? '' : ', ', linkToStage(number, String(number))]);
  };
  return {
    id: 'overview',
    kind: 'boss',
    path: 'bosses/README',
    title: 'Bosses',
    summary: say`Three elites and one last boss, ${linkToBoss('overlord')}. Every stage ends with one of them.`,
    fields: [],
    notes: [
      say`The road waits until you have won. In ${link('modes/endless')} all four take turns.`,
      `Beating one repairs ${percent(BOSS_REPAIR)} of the car's health and pays ${SCRAP.perBoss} scrap. If the run goes on, you also pick a power.`,
      'Its raiders drop out when it dies, and nothing hurts you until the last explosion is over.',
      `Long fights speed up. After ${seconds(BOSS_RUSH.afterMs)} (${seconds(OVERLORD.rushAfterMs)} for the last boss) attacks get ${percent(BOSS_RUSH.tempoPerSecond)} faster every second, up to ${times(BOSS_RUSH.mostTempo)}. Your hits do ${percent(BOSS_RUSH.damagePerSecond)} more every second.`,
    ],
    tables: [
      {
        head: ['Boss', 'What it does', 'Stages'],
        rows: ALL_BOSS_IDS.map((id) => [[linkToBoss(id)], WORDS[id].summary, stagesOf(id)]),
      },
    ],
    links: [link('README', 'Index')],
    categories: ['Bosses'],
  };
}

function bossPage(id: BossId): PageRecord {
  const { summary, weakPoint, warnMs, notes, hits } = WORDS[id];
  const all = encounters(id);
  return {
    id,
    kind: 'boss',
    path: `bosses/${id}`,
    title: BOSS_NAMES[id],
    summary,
    fields: [
      { name: 'type', label: 'Type', value: isElite(id) ? 'Elite' : 'Last boss' },
      { name: 'first_stage', label: 'First met in', value: all[0]!.place.where },
      { name: 'weak_point', label: 'Weak point', value: weakPoint },
      { name: 'rush', label: 'Speeds up after', value: seconds(rushAfter(id)) },
    ],
    notes,
    tables: [
      {
        heading: 'Where you meet it',
        intro: 'When is time on the road, without earlier fights. Warning is how long the road is yellow before its main attack. Other times on this page are at normal speed.',
        head: ['Where', 'When', 'Health', 'Warning'],
        rows: all.map(({ place, atMs, health, tempo }) => [place.ctx.mode.id === 'endless' ? [link('modes/endless')] : place.where, clock(atMs), whole(health), seconds(warnMs / tempo)]),
      },
      hits(all),
    ],
    links: [link('bosses/README', 'All bosses'), link('README', 'Index')],
    categories: ['Bosses'],
  };
}
