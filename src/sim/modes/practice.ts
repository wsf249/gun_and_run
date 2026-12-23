import type { PatternId } from '../content/patterns';
import { SPRINT } from './sprint';
import type { Beat, ModeConfig } from './types';

/**
 * Five minutes of sprint patterns for testing cars and powers over a long run, reached only by a
 * debug link. The campaign and endless modes replace it.
 */
const LENGTH_MS = 300_000;
const FIRST_GATE_MS = 4_500;
const GATE_EVERY_MS = 5_600;
const FIRST_CRATE_MS = 20_000;
const CRATE_EVERY_MS = 35_000;

const EARLY: readonly PatternId[] = ['charge', 'guardedAdd', 'headOn', 'rammerAdds', 'guardedOverRed'];
const MIDDLE: readonly PatternId[] = ['guardedAdd', 'pincer', 'rammerRed', 'bothRed', 'guardedMultiply', 'headOn', 'lesserEvil'];
const LATE: readonly PatternId[] = ['ambush', 'pincer', 'rammerRed', 'lesserEvil', 'guardedMultiply', 'guardedAdd', 'bothRed'];

function practiceBeats(): Beat[] {
  const beats: Beat[] = [{ atMs: FIRST_GATE_MS, deck: ['opening'] }];
  let nextCrate = FIRST_CRATE_MS;
  for (let atMs = FIRST_GATE_MS + GATE_EVERY_MS; atMs < LENGTH_MS - 6_000; atMs += GATE_EVERY_MS) {
    if (atMs >= nextCrate) {
      nextCrate += CRATE_EVERY_MS;
      beats.push({ atMs, deck: ['crateBesideGate', 'crateBeforeRed'] });
    } else {
      beats.push({ atMs, deck: atMs < 60_000 ? EARLY : atMs < 170_000 ? MIDDLE : LATE });
    }
  }
  return [...beats, { atMs: LENGTH_MS - 5_000, deck: ['finalMultiply'] }];
}

export const PRACTICE: ModeConfig = {
  ...SPRINT,
  id: 'practice',
  powerSlots: 5,
  firstPowerLevel: 1,
  beats: practiceBeats(),
  packSize: [
    [0, 8],
    [60_000, 22],
    [150_000, 34],
    [300_000, 48],
  ],
  raiderHealth: [
    [0, 22],
    [60_000, 24],
    [300_000, 50],
  ],
  crateHealth: [
    [20_000, 320],
    [300_000, 1000],
  ],
  rammerHealth: [
    [15_000, 230],
    [300_000, 1100],
  ],
  gates: {
    ...SPRINT.gates,
    add: [
      [0, 3],
      [60_000, 7],
      [300_000, 13],
    ],
    subtract: [
      [0, 4],
      [60_000, 10],
      [300_000, 16],
    ],
    costPerPoint: [
      [0, 40],
      [60_000, 70],
      [300_000, 150],
    ],
    intendedSquad: [
      [0, 10],
      [20_000, 20],
      [90_000, 38],
      [300_000, 46],
    ],
    multipliesPerRun: 5,
  },
  finale: { ...SPRINT.finale, atMs: LENGTH_MS, healthPerCost: 70 },
};
