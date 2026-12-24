import { GATE, OVERDRIVE } from '../../../src/sim/content/combat';
import type { GatePairKind } from '../../../src/sim/content/patterns';
import { LAST_STAGE, LONG_ROAD, STAGES, stageMode } from '../../../src/sim/modes/campaign';
import { SPRINT } from '../../../src/sim/modes/sprint';
import { sampleCurve, type GateTuning } from '../../../src/sim/modes/types';
import { pointCost } from '../../../src/sim/run/Gates';
import { gateLabel, multiplierFor } from '../../../src/sim/run/gateMath';
import { link, say, type PageRecord, type Table, type Text } from '../core/page';
import { contextAt, endlessAt, firstStageWith, linkToStage, sprintEnd, type Place } from './places';
import { clock, metres, percent, seconds, times, whole } from './units';

const firstWith = (...kinds: readonly GatePairKind[]): Text => [linkToStage(firstStageWith(({ gates }) => kinds.includes(gates)))];
const MOMENTS_MS = [30_000, 60_000, 120_000, 240_000];
const SPRINT_MOMENTS_MS = [10_000, 30_000, 50_000];
/** When the prices below are read off. */
const PRICED_AT_MS = 60_000;

export function gatePage(): PageRecord {
  const { rivalAdd, rivalCut } = LONG_ROAD.gates;
  return {
    id: 'gates',
    kind: 'page',
    path: 'gates',
    title: 'Gates',
    summary: 'Gates come in pairs and change your squad. The number on a gate is exactly what you get.',
    fields: [],
    notes: [
      'You take the side that the middle of the car is on.',
      'Shots raise the number, and there is no cap. A red gate climbs to zero and then turns green.',
      say`Shots fly through gates that multiply or divide. Only ${link('powers/gate_jammer')} at its last level can raise a multiplier.`,
      'Halves round up, so no division takes your last soldier.',
      `Soldiers over the squad limit become Overdrive: you fire ${times(OVERDRIVE.fireRate)} as fast for ${seconds(OVERDRIVE.msPerSoldier)} a soldier, up to ${seconds(OVERDRIVE.maxMs)}.`,
      say`For the ${link('cars/nomad')} all this counts cells instead of soldiers.`,
    ],
    tables: [
      {
        heading: 'Kinds',
        head: ['Gate', 'What it does', 'First in'],
        rows: [
          ['Add', 'Green. Brings soldiers', firstWith('twoAdds', 'lessonChoice')],
          ['Subtract', 'Red. Costs soldiers', firstWith('addOrSubtract', 'lessonChoice')],
          ['Multiply', `${label(2)} or ${label(1.5)}`, firstWith('multiplyOrAdd', 'lessonMultiply', 'finalMultiply')],
          ['Divide', `${gateLabel({ op: 'divide', by: 2 })}: half the squad is lost`, firstWith('divideOrSubtract')],
          ['Sliding', `The line between the two moves ${metres(GATE.slideReach)} to either side, there and back in ${seconds(GATE.slidePeriodMs)}`, [linkToStage(firstStageWith((pattern) => pattern.slides === true))]],
        ],
      },
      sizes('Usual size', say`In the campaign and in ${link('modes/endless')}, before anyone shoots. The number you meet can be well above or below it.`, LONG_ROAD.gates, MOMENTS_MS),
      sizes('Usual size in the sprint', undefined, SPRINT.gates, SPRINT_MOMENTS_MS),
      closeness(),
      multipliers(),
      prices(),
    ],
    closing: `Beside a multiplier stands an add worth ${percent(rivalAdd[0])} to ${percent(rivalAdd[1])} of it. Beside a division stands a subtract that takes ${percent(rivalCut[0])} to ${percent(rivalCut[1])} as much. Both are worked out for the squad you have when the gates come into sight.`,
    links: [link('README', 'Index')],
    handwritten: true,
    categories: ['Mechanics'],
  };
}

const label = (factor: number): string => gateLabel({ op: 'times', factor });

function sizes(heading: string, intro: Text | undefined, { add, subtract }: Pick<GateTuning, 'add' | 'subtract'>, moments: readonly number[]): Table {
  return {
    heading,
    ...(intro === undefined ? {} : { intro }),
    head: ['Time', 'Add', 'Subtract'],
    rows: moments.map((ms) => [clock(ms), gateLabel({ op: 'add', amount: Math.round(sampleCurve(add, ms)) }), gateLabel({ op: 'add', amount: -Math.round(sampleCurve(subtract, ms)) })]),
  };
}

/** Stages in a row with the same numbers share one. */
function closeness(): Table {
  const shares = STAGES.map(({ number }) => ({ number, words: stageMode(number).gates.lesserAdd.map(percent).join(' to ') }));
  const firsts = shares.filter(({ words }, i) => words !== shares[i - 1]?.words);
  return {
    heading: 'Two green gates',
    intro: 'What the smaller one brings, as a share of the bigger one. It is always at least 1 less.',
    head: ['Where', 'Smaller gate'],
    rows: [
      ...firsts.map(({ number, words }, i): readonly Text[] => [i === firsts.length - 1 ? [linkToStage(number), ' and later'] : [linkToStage(number)], words]),
      [[link('modes/endless'), ', ', link('modes/sprint')], SPRINT.gates.lesserAdd.map(percent).join(' to ')],
    ],
  };
}

/** The biggest squads that are still offered each multiplier, found by asking the game for every size. */
function multipliers(): Table {
  const row = (where: Text, { gates, squadCap }: { readonly gates: GateTuning; readonly squadCap: number }): readonly Text[] => {
    const biggest = (factor: number): string => {
      const squads = Array.from({ length: squadCap }, (_, i) => i + 1).filter((squad) => multiplierFor(squad, gates.multiplyMost) === factor);
      return `Up to ${squads.at(-1)!}`;
    };
    return [where, biggest(2), biggest(1.5), String(gates.multipliesPerRun)];
  };
  return {
    heading: 'Multipliers',
    intro: `Which squads are offered which. Bigger squads get two adds instead. The first gate of stage 2 and the last multiplier of the sprint are always ${label(2)}.`,
    head: ['Where', label(2), label(1.5), 'Most a run'],
    rows: [row([link('stages/README', 'Campaign'), ', ', link('modes/endless')], LONG_ROAD), row([link('modes/sprint')], SPRINT)],
  };
}

function prices(): Table {
  const places: readonly Place[] = [
    ...[1, Math.ceil(LAST_STAGE / 2), LAST_STAGE].map((number) => ({ where: [linkToStage(number)], atMs: PRICED_AT_MS, ctx: contextAt(stageMode(number), PRICED_AT_MS) })),
    { ...endlessAt(PRICED_AT_MS), where: [link('modes/endless')] },
    { ...sprintEnd(), atMs: PRICED_AT_MS },
  ];
  /** From a gate that says nothing yet; a green one costs the same from wherever it starts. */
  const damage = ({ ctx, atMs }: Place, points: number): string => {
    const costPerPoint = sampleCurve(ctx.mode.gates.costPerPoint, atMs);
    return whole(Array.from({ length: points }, (_, i) => pointCost({ start: 0, costPerPoint }, i)).reduce((sum, cost) => sum + cost, 0));
  };
  return {
    heading: 'Damage to raise a green gate',
    intro: `At ${clock(PRICED_AT_MS)}. Each point costs ${percent(GATE.steeper)} of the first one more than the last. On a red gate, every point up to zero costs as much as the first. A squad bigger than usual pays more on green gates.`,
    head: ['Where', '1 point', '3 points', '6 points'],
    rows: places.map((place) => [place.where, damage(place, 1), damage(place, 3), damage(place, 6)]),
  };
}
