import type { CarId } from '../content/cars';
import type { BossId } from '../content/enemies';
import { EASY_CRATES, HARD_CRATES, deckOf, type PatternId, type Threat } from '../content/patterns';
import { STARTER_POWERS, type PowerId } from '../content/powers';
import { SPRINT } from './sprint';
import type { Beat, Curve, Lesson, LookId, Meeting, ModeConfig, ModeId } from './types';

/** The car everyone starts with, and the only mode open from the beginning. */
export const STARTER_CAR: CarId = 'rustbucket';

export type Unlock =
  | { readonly kind: 'car'; readonly id: CarId }
  | { readonly kind: 'power'; readonly id: PowerId }
  | { readonly kind: 'mode'; readonly id: ModeId }
  /** Help for one run, for scrap: open once stages start to take more than a try or two. */
  | { readonly kind: 'store'; readonly id: 'store' };

const car = (id: CarId): Unlock => ({ kind: 'car', id });
const power = (id: PowerId): Unlock => ({ kind: 'power', id });
const mode = (id: ModeId): Unlock => ({ kind: 'mode', id });

export interface StageDefinition {
  readonly number: number;
  readonly name: string;
  readonly flavour: string;
  readonly look: LookId;
  /** Met here for the first time: alone at first, then in the stage's mixes. */
  readonly introduces: readonly { readonly threat: Threat; readonly pattern: PatternId; readonly words: string }[];
  /** Hardest patterns early and late in the stage. */
  readonly difficulty: readonly [number, number];
  /** Elites in the middle of the stage, and the one that ends it; `atMs` is time on the road. */
  readonly meetings: readonly Meeting[];
  /** Multiplies the health of everything that has any, bosses aside. */
  readonly toughness: number;
  /** Multiplies the size of packs. */
  readonly crowds: number;
  /** Multiplies what blows cost. */
  readonly harm: number;
  /** Everything the player gets for beating it the first time. */
  readonly unlocks: readonly Unlock[];
}

const meet = (id: BossId, seconds: number, health: number, tempo = 1): Meeting => ({ id, atMs: seconds * 1000, health, tempo });

/** Ten stages, day to dusk to storm. Each brings one new thing and opens at least one. */
export const STAGES: readonly StageDefinition[] = [
  {
    number: 1,
    name: 'Last Exit',
    flavour: 'The only road out runs through raider country.',
    look: 'day',
    introduces: [],
    difficulty: [1, 1],
    meetings: [meet('plow', 80, 2000, 0.85)],
    toughness: 1.15,
    crowds: 1.1,
    harm: 1,
    unlocks: [mode('sprint'), power('last_stand')],
  },
  {
    number: 2,
    name: 'Rust Flats',
    flavour: 'Something fast is picking your lane.',
    look: 'day',
    introduces: [{ threat: 'rammer', pattern: 'rammerAdds', words: 'Leave the yellow lane!' }],
    difficulty: [1, 2],
    meetings: [meet('fangs', 100, 2300, 0.9)],
    toughness: 1.4,
    crowds: 1.15,
    harm: 1.1,
    unlocks: [car('skitter'), power('riot_shields')],
  },
  {
    number: 3,
    name: 'Boneyard Mile',
    flavour: 'Dead cars everywhere. Some of them tick.',
    look: 'day',
    introduces: [{ threat: 'hazards', pattern: 'twoWrecks', words: 'Steer your squad around' }],
    difficulty: [1, 2],
    meetings: [meet('hive', 120, 2100)],
    toughness: 1.45,
    crowds: 1.65,
    harm: 1.35,
    unlocks: [power('drone_wingman'), power('molotovs')],
  },
  {
    number: 4,
    name: 'Red Canyon',
    flavour: 'They bolted half the junkyard to the front.',
    look: 'dusk',
    introduces: [{ threat: 'shieldTruck', pattern: 'shieldAlone', words: 'Swerve: shoot it as it turns' }],
    difficulty: [1, 2],
    meetings: [meet('plow', 135, 2400)],
    toughness: 1.7,
    crowds: 1.6,
    harm: 1.5,
    unlocks: [car('mule')],
  },
  {
    number: 5,
    name: 'Falling Sky',
    flavour: 'Where the road turns yellow, be elsewhere.',
    look: 'dusk',
    introduces: [{ threat: 'bomber', pattern: 'bomberAlone', words: 'Bombs land on the marks' }],
    difficulty: [1, 3],
    meetings: [meet('fangs', 150, 2300, 1.1)],
    toughness: 1.7,
    crowds: 1.48,
    harm: 1.45,
    unlocks: [mode('endless'), power('ram_plate'), { kind: 'store', id: 'store' }],
  },
  {
    number: 6,
    name: 'Ambush Ridge',
    flavour: 'These ones jump.',
    look: 'dusk',
    introduces: [{ threat: 'leaper', pattern: 'leapersAlone', words: 'They leap: keep up' }],
    difficulty: [2, 3],
    meetings: [meet('plow', 75, 1500, 1.05), meet('hive', 165, 2300, 1.1)],
    toughness: 2.1,
    crowds: 1.45,
    harm: 2.0,
    unlocks: [car('longhorn'), power('oil_fire')],
  },
  {
    number: 7,
    name: 'Chainlink Pass',
    flavour: 'Two cars, one chain, no patience.',
    look: 'night',
    introduces: [{ threat: 'chainPair', pattern: 'chainAlone', words: 'Kill one car, or go round' }],
    difficulty: [2, 3],
    meetings: [meet('fangs', 85, 1900, 1.1), meet('plow', 180, 2500, 1.15)],
    toughness: 2.0,
    crowds: 1.48,
    harm: 1.8,
    unlocks: [power('executioner'), power('nitro_lance')],
  },
  {
    number: 8,
    name: 'Drumfire Valley',
    flavour: 'You will hear them before you see them.',
    look: 'night',
    introduces: [{ threat: 'drumTruck', pattern: 'drumsAlone', words: 'The drums make them run' }],
    difficulty: [2, 4],
    meetings: [meet('hive', 90, 1500, 1.1), meet('fangs', 195, 3200, 1.2)],
    toughness: 2.05,
    crowds: 1.4,
    harm: 1.85,
    unlocks: [car('nomad')],
  },
  {
    number: 9,
    name: 'Storm Front',
    flavour: 'Nothing on this road stands still.',
    look: 'night',
    introduces: [
      { threat: 'slidingGates', pattern: 'slidingAdds', words: 'The gates slide' },
      { threat: 'weaver', pattern: 'weaversAlone', words: 'They weave: wait for them' },
    ],
    difficulty: [2, 4],
    meetings: [meet('plow', 95, 1850, 1.15), meet('hive', 210, 3400, 1.2)],
    toughness: 2.35,
    crowds: 1.35,
    harm: 1.9,
    unlocks: [power('sharpshooters'), power('volatile_cargo')],
  },
  {
    number: 10,
    name: 'Kingbreaker',
    flavour: 'Three sections, one driver, no exits.',
    look: 'night',
    introduces: [],
    difficulty: [3, 4],
    meetings: [meet('fangs', 85, 2200, 1.2), meet('hive', 180, 3000, 1.2), meet('overlord', 235, 12_800)],
    toughness: 2.12,
    crowds: 1.12,
    harm: 1.88,
    unlocks: [power('emp_pulse')],
  },
];

export const LAST_STAGE = STAGES.length;

export function getStage(number: number): StageDefinition {
  const stage = STAGES[number - 1];
  if (stage === undefined) throw new Error(`There is no stage ${number}`);
  return stage;
}

/** Threats a player has met by the end of a stage. */
export function threatsBy(number: number): readonly Threat[] {
  return STAGES.slice(0, number).flatMap((stage) => stage.introduces.map(({ threat }) => threat));
}

/** What is open to someone who has beaten every stage before this one. */
export function unlockedBefore(number: number): { cars: CarId[]; powers: PowerId[]; modes: ModeId[]; store: boolean } {
  const open = STAGES.slice(0, number - 1).flatMap((stage) => stage.unlocks);
  return {
    cars: [STARTER_CAR, ...open.flatMap((u) => (u.kind === 'car' ? [u.id] : []))],
    powers: [...STARTER_POWERS, ...open.flatMap((u) => (u.kind === 'power' ? [u.id] : []))],
    modes: ['campaign', ...open.flatMap((u) => (u.kind === 'mode' ? [u.id] : []))],
    store: open.some((u) => u.kind === 'store'),
  };
}

export const scaled = (curve: Curve, by: number): Curve => curve.map(([t, value]) => [t, value * by]);

/** The road that the campaign and endless share. Stages scale the enemies on it. */
export const LONG_ROAD = {
  roadSpeed: 235,
  startSquad: 5,
  squadCap: 60,
  powerSlots: 5,
  firstPowerLevel: 1,
  upgradeOfferChance: 0.7,
  packLean: [0.5, 1.6],
  packSize: [
    [0, 6],
    [20_000, 12],
    [60_000, 26],
    [120_000, 37],
    [240_000, 48],
  ],
  raiderHealth: [
    [0, 22],
    [40_000, 28],
    [120_000, 42],
    [240_000, 58],
  ],
  crateHealth: [
    [0, 190],
    [60_000, 300],
    [240_000, 520],
  ],
  vehicleHealth: [
    [0, 200],
    [60_000, 330],
    [240_000, 660],
  ],
  gates: {
    ...SPRINT.gates,
    add: [
      [0, 4],
      [60_000, 6],
      [240_000, 9],
    ],
    subtract: [
      [0, 3],
      [60_000, 8],
      [240_000, 14],
    ],
    costPerPoint: [
      [0, 36],
      [60_000, 65],
      [240_000, 130],
    ],
    intendedSquad: [
      [0, 5],
      [20_000, 13],
      [60_000, 26],
      [120_000, 36],
      [240_000, 44],
    ],
    budgetRange: [0.35, 1.3],
    multiplyMost: 15,
    multipliesPerRun: 9,
  },
} satisfies Partial<ModeConfig>;

/** Drag, choose a gate, shoot one, break a crate, meet raiders: in that order, one at a time. */
const OPENING_BEATS: readonly Beat[] = [
  { atMs: 6_500, deck: ['lessonChoice'] },
  { atMs: 12_500, deck: ['lessonCharge'] },
  { atMs: 20_500, deck: ['lessonCrate'] },
  { atMs: 28_000, deck: ['lessonPack'] },
];
const OPENING_LESSONS: readonly Lesson[] = [
  { atMs: 300, words: 'Drag to steer', until: 'steer' },
  { atMs: 2_600, words: 'Pick the green gate', until: 'gate' },
  { atMs: 8_400, words: 'Shoot red gates green', until: 'charge' },
  { atMs: 15_000, words: 'Shoot the crate open', until: 'crate' },
  { atMs: 23_000, words: 'Shoot raiders before they reach you', until: 'pack' },
];

/** How close two add gates are, by stage: from plain to see to a matter of where you shoot. */
const CLOSENESS = [[0.3, 0.4], [0.5, 0.85], [0.7, 0.98]] as const;
const FIRST_GATE_MS = 4_500;
/** Multipliers are new in stage 2. */
const MULTIPLY_LESSON: Lesson = { atMs: 600, words: 'x2 doubles your squad', until: 'gate' };
const GATE_EVERY_MS = 6_400;
/** The new thing gets a moment to itself, and a second look before it is mixed in. */
const INTRODUCE_AT_MS = 15_500;
const INTRODUCE_EVERY_MS = 7_600;
const WORDS_BEFORE_MS = 4_200;

/** The settings of one campaign stage. */
export function stageMode(number: number): ModeConfig {
  const stage = getStage(number);
  const { toughness, meetings, introduces } = stage;
  const known = threatsBy(number - 1);
  const all = threatsBy(number);
  const [early, late] = stage.difficulty;
  const lengthMs = meetings[meetings.length - 1]!.atMs;
  const first = number === 1;

  const meetNew = introduces.flatMap(({ pattern, words }, i) => {
    const atMs = INTRODUCE_AT_MS + i * 2 * INTRODUCE_EVERY_MS;
    return [0, INTRODUCE_EVERY_MS].map((later): Beat & { words: string } => ({ atMs: atMs + later, deck: [pattern], words: later === 0 ? words : '' }));
  });
  const beats: readonly Beat[] = first
    ? OPENING_BEATS
    : [{ atMs: FIRST_GATE_MS, deck: [number === 2 ? 'lessonMultiply' : 'opening'] }, { atMs: FIRST_GATE_MS + 5_200, deck: ['charge', 'guardedAdd'] }, ...meetNew];
  const streamFrom = beats[beats.length - 1]!.atMs + GATE_EVERY_MS;

  return {
    ...LONG_ROAD,
    id: 'campaign',
    stage: number,
    look: stage.look,
    beats,
    stream: {
      fromMs: streamFrom,
      everyMs: [
        [0, GATE_EVERY_MS],
        [lengthMs, GATE_EVERY_MS - 60 * number],
      ],
      firstCrateMs: first ? 36_000 : 13_000,
      crateEveryMs: 22_000,
      crateDecks: [{ fromMs: 0, patterns: number < 3 ? EASY_CRATES : HARD_CRATES }],
      decks: [
        { fromMs: 0, patterns: deckOf(known, 1, early) },
        { fromMs: streamFrom, patterns: deckOf(all, Math.max(1, early - 1), early) },
        { fromMs: lengthMs * 0.55, patterns: deckOf(all, early, late) },
      ],
    },
    meetings,
    rota: null,
    lengthMs,
    harm: stage.harm,
    rise: null,
    lessons: first ? OPENING_LESSONS : [...(number === 2 ? [MULTIPLY_LESSON] : []), ...meetNew.filter(({ words }) => words !== '').map(({ atMs, words }): Lesson => ({ atMs: atMs - WORDS_BEFORE_MS, words, until: 'time' }))],
    packSize: scaled(LONG_ROAD.packSize, stage.crowds),
    raiderHealth: scaled(LONG_ROAD.raiderHealth, toughness),
    crateHealth: scaled(LONG_ROAD.crateHealth, 1 + (toughness - 1) * 0.3),
    vehicleHealth: scaled(LONG_ROAD.vehicleHealth, toughness),
    gates: {
      ...LONG_ROAD.gates,
      costPerPoint: scaled(LONG_ROAD.gates.costPerPoint, first ? 0.95 : 1 + (toughness - 1) * 0.35),
      lesserAdd: CLOSENESS[Math.min(number, CLOSENESS.length) - 1]!,
    },
    finale: null,
    score: null,
  };
}
