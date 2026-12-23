import { deckOf, type Threat } from '../content/patterns';
import { LAST_STAGE, LONG_ROAD, threatsBy } from './campaign';
import type { ModeConfig } from './types';

/** Endless opens after stage 5; what later stages introduce joins further down the road. */
const FAMILIAR = threatsBy(5);
const ALL: readonly Threat[] = threatsBy(LAST_STAGE);

/** An elite every minute, tougher each time, on a road that never stops getting harder. */
export const ENDLESS: ModeConfig = {
  ...LONG_ROAD,
  id: 'endless',
  stage: null,
  look: 'dusk',
  startSquad: 8,
  beats: [
    { atMs: 4_500, deck: ['opening'] },
    { atMs: 10_000, deck: ['charge', 'guardedAdd'] },
  ],
  stream: {
    fromMs: 15_500,
    everyMs: [
      [0, 6_000],
      [300_000, 5_000],
    ],
    firstCrateMs: 15_000,
    crateEveryMs: 26_000,
    decks: [
      { fromMs: 0, patterns: deckOf(FAMILIAR, 1, 1) },
      { fromMs: 45_000, patterns: deckOf(FAMILIAR, 1, 2) },
      { fromMs: 120_000, patterns: deckOf(ALL, 1, 3) },
      { fromMs: 210_000, patterns: deckOf(ALL, 2, 4) },
    ],
  },
  meetings: [],
  rota: {
    everyMs: 60_000,
    order: ['plow', 'fangs', 'hive', 'overlord'],
    first: { plow: 2000, fangs: 1500, hive: 1300, overlord: 3000 },
    growth: 1.42,
    tempoStep: 0.05,
    mostTempo: 1.7,
  },
  lengthMs: null,
  harm: 1,
  rise: { fromMs: 30_000, health: 0.24, harm: 0.18 },
  lessons: [],
  finale: null,
  score: null,
};
