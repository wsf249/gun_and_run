import { ALL_CAR_IDS, getCar, type CarId } from '../../src/sim/content/cars';
import { ALL_POWER_IDS, POWERS, type PowerId } from '../../src/sim/content/powers';
import { PRACTICE } from '../../src/sim/modes/practice';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import type { DamageSource } from '../../src/sim/run/events';
import { ALL_BOTS, type BotName } from './bots';
import { playRun, type PlayOptions, type PlayedRun } from './play';

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
}

const pct = (share: number): string => `${Math.round(share * 100)}%`;
const signed = (value: number, digits = 0): string => `${value >= 0 ? '+' : ''}${value.toFixed(digits)}`;

export interface Summary {
  readonly runs: readonly PlayedRun[];
  readonly finished: number;
  readonly peak: number;
  /** Share of runs that lost half the squad at least once before the charge. */
  readonly halved: number;
  readonly crates: number;
  readonly lines: number;
  readonly score: number;
  readonly damage: Readonly<Record<'car' | 'squad' | 'powers', number>>;
}

function shareOf(run: PlayedRun, source: DamageSource): number {
  const { damage } = run.result.stats;
  const all = Object.values(damage).reduce((a, b) => a + b, 0) || 1;
  return (damage[source] ?? 0) / all;
}

export function summarize(seeds: number, options: PlayOptions = {}, firstSeed = 1): Summary {
  const runs = Array.from({ length: seeds }, (_, i) => playRun(firstSeed + i, options));
  const car = mean(runs.map((r) => shareOf(r, 'car')));
  const squad = mean(runs.map((r) => shareOf(r, 'squad')));
  return {
    runs,
    finished: mean(runs.map((r) => Number(r.result.reason === 'finished'))),
    peak: mean(runs.map((r) => r.result.squadPeak)),
    halved: mean(runs.map((r) => Number(r.deepestDrop >= 0.5))),
    crates: mean(runs.map((r) => r.result.stats.cratesBroken)),
    lines: mean(runs.map((r) => r.result.linesBroken)),
    score: mean(runs.map((r) => r.result.score)),
    damage: { car, squad, powers: 1 - car - squad },
  };
}

function row(name: string, s: Summary): string {
  const scores = s.runs.map((r) => r.result.score);
  const lines = s.runs.map((r) => r.result.linesBroken);
  const peaks = s.runs.map((r) => r.result.squadPeak);
  const over = s.runs[0]!.squadAt.map((_, i) => Math.round(mean(s.runs.map((r) => r.squadAt[i]!))));
  return [
    name.padEnd(10),
    pct(s.finished).padStart(5),
    over.map((n) => String(n).padStart(2)).join(' '),
    `${quantile(peaks, 0.1)}/${Math.round(s.peak)}/${quantile(peaks, 0.9)}`.padStart(8),
    pct(s.halved).padStart(6),
    s.crates.toFixed(1).padStart(6),
    `${pct(s.damage.car)}/${pct(s.damage.squad)}/${pct(s.damage.powers)}`.padStart(12),
    `${quantile(lines, 0.1)}/${s.lines.toFixed(1)}/${quantile(lines, 0.9)}`.padStart(9),
    [0.1, 0.5, 0.9].map((q) => quantile(scores, q)).join('/').padStart(17),
    String(Math.round(s.score)).padStart(6),
    pct(mean(s.runs.map((r) => r.ruleLevel))).padStart(5),
  ].join('  ');
}

const HEADER = [
  'who       ',
  ' done',
  'squad, 7 samples    ',
  '  peak* ',
  'halved',
  'crates',
  'car/squad/pw',
  '  lines* ',
  '      score*     ',
  '  mean',
  'gauge',
].join('  ');

/** Nothing but the power under test: crates only bring boosts. */
const alone = (id: PowerId | null, level: number, car: CarId, mode: ModeConfig): PlayOptions => ({
  car,
  mode,
  unlocked: [],
  slots: 1,
  ...(id === null ? {} : { powers: new Map([[id, level]]) }),
});

/** Two very different users: a squad car and the one that rides alone. */
const VALUE_CARS: readonly CarId[] = ['rustbucket', 'nomad'];

/** What one power adds to runs with no other: the same seeds with and without it. */
function valueRow(id: PowerId, mode: ModeConfig, levels: readonly number[], seeds: number): string {
  const cells = VALUE_CARS.flatMap((car) => {
    if (POWERS[id].needsSquad && getCar(car).rule.kind === 'cells') return levels.map(() => '-'.padStart(26));
    const without = summarize(seeds, alone(null, 1, car, mode));
    return levels.map((level) => {
      const withIt = summarize(seeds, alone(id, level, car, mode));
      return [
        `${signed((withIt.score / without.score - 1) * 100)}%`.padStart(6),
        signed(withIt.lines - without.lines, 1).padStart(6),
        `${signed((withIt.finished - without.finished) * 100)}`.padStart(5),
        pct(mean(withIt.runs.map((r) => shareOf(r, id)))).padStart(6),
      ].join(' ');
    });
  });
  return [POWERS[id].displayName.padEnd(14), ...cells].join(' |');
}

function valueHeader(levels: readonly number[]): string {
  const cells = VALUE_CARS.flatMap((car) => levels.map((level) => `${car} at ${level}`.padEnd(26)));
  const columns = cells.map(() => ' score  lines  done  share');
  return `${['power'.padEnd(14), ...cells].join(' |')}\n${[' '.repeat(14), ...columns].join(' |')}`;
}

/** Real drafts with every car: who owned what, and how much of the damage it did for them. */
function draftedRows(mode: ModeConfig, seeds: number): string {
  const all = ALL_CAR_IDS.map((car, i) => summarize(seeds, { car, mode }, 1 + i * 1000));
  return ALL_POWER_IDS.map((id) => {
    const shares: number[] = [];
    const scores: number[] = [];
    for (const { runs, score } of all) {
      for (const run of runs) {
        if (!run.powers.includes(id)) continue;
        shares.push(shareOf(run, id));
        scores.push(run.result.score / score - 1);
      }
    }
    return [
      POWERS[id].displayName.padEnd(14),
      String(shares.length).padStart(5),
      `${signed(mean(scores) * 100)}%`.padStart(6),
      pct(mean(shares)).padStart(6),
      pct(quantile(shares, 0.9)).padStart(6),
    ].join('  ');
  }).join('\n');
}
const DRAFTED_HEADER = 'power           runs   score  share   90th';

export interface Section {
  readonly title: string;
  readonly header: string;
  /** Each makes one line. They share nothing, so they can run on different threads. */
  readonly rows: readonly (() => string)[];
}

/** `scale` 1 is the quick default; bigger plays that many times more runs. */
export function balanceSections(scale: number): Section[] {
  const runs = (n: number): number => Math.max(2, Math.round(n * scale));
  const cars = (mode: ModeConfig, seeds: number): Section['rows'] =>
    ALL_CAR_IDS.map((car) => () => row(car, summarize(seeds, { car, mode })));
  const values = (mode: ModeConfig, levels: readonly number[], seeds: number): Section['rows'] =>
    ALL_POWER_IDS.map((id) => () => valueRow(id, mode, levels, seeds));
  return [
    {
      title: `Bots, sprint, Rustbucket, ${runs(80)} seeds (* = 10th percentile/mean or median/90th)`,
      header: HEADER,
      rows: ALL_BOTS.map((bot: BotName) => () => row(bot, summarize(runs(80), { bot }))),
    },
    { title: `Cars, sprint, sensible bot, ${runs(120)} seeds`, header: HEADER, rows: cars(SPRINT, runs(120)) },
    { title: `Cars, practice, sensible bot, ${runs(30)} seeds`, header: HEADER, rows: cars(PRACTICE, runs(30)) },
    {
      title: `Powers, sprint: what one alone adds over ${runs(12)} seeds (score, lines, points of runs finished, share of damage)`,
      header: valueHeader([2, 3]),
      rows: values(SPRINT, [2, 3], runs(12)),
    },
    {
      title: `Powers, practice: the same over ${runs(4)} seeds`,
      header: valueHeader([1, 3]),
      rows: values(PRACTICE, [1, 3], runs(4)),
    },
    {
      title: `Powers as drafted, all cars, sprint, ${runs(60)} seeds each (score against the car's average)`,
      header: DRAFTED_HEADER,
      rows: [() => draftedRows(SPRINT, runs(60))],
    },
    {
      title: `Powers as drafted, all cars, practice, ${runs(16)} seeds each`,
      header: DRAFTED_HEADER,
      rows: [() => draftedRows(PRACTICE, runs(16))],
    },
  ];
}
