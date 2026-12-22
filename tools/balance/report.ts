import { ALL_POWER_IDS, POWERS } from '../../src/sim/content/powers';
import type { DamageSource } from '../../src/sim/run/events';
import { ALL_BOTS, type BotName } from './bots';
import { playSprint, type PlayedRun } from './play';

const mean = (values: readonly number[]): number =>
  values.reduce((a, b) => a + b, 0) / Math.max(1, values.length);

function quantile(values: readonly number[], q: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(q * (sorted.length - 1))] ?? 0;
}

const pct = (share: number): string => `${Math.round(share * 100)}%`;

export interface BotSummary {
  readonly bot: BotName;
  readonly runs: readonly PlayedRun[];
  readonly finished: number;
  readonly peak: number;
  /** Share of runs that lost half the squad at least once before the charge. */
  readonly halved: number;
  readonly crates: number;
  readonly damage: Readonly<Record<'car' | 'squad' | 'powers', number>>;
}

function damageShares(runs: readonly PlayedRun[]): BotSummary['damage'] {
  const totals = { car: 0, squad: 0, powers: 0 };
  for (const { result } of runs) {
    for (const [source, amount] of Object.entries(result.stats.damage)) {
      totals[source === 'car' || source === 'squad' ? source : 'powers'] += amount;
    }
  }
  const all = totals.car + totals.squad + totals.powers || 1;
  return { car: totals.car / all, squad: totals.squad / all, powers: totals.powers / all };
}

export function summarize(bot: BotName, seeds: number): BotSummary {
  const runs = Array.from({ length: seeds }, (_, seed) => playSprint(bot, seed + 1));
  return {
    bot,
    runs,
    finished: mean(runs.map((r) => Number(r.result.reason === 'finished'))),
    peak: mean(runs.map((r) => r.result.squadPeak)),
    halved: mean(runs.map((r) => Number(r.deepestDrop >= 0.5))),
    crates: mean(runs.map((r) => r.result.stats.cratesBroken)),
    damage: damageShares(runs),
  };
}

function row(s: BotSummary): string {
  const scores = s.runs.map((r) => r.result.score);
  const lines = s.runs.map((r) => r.result.linesBroken);
  const over = s.runs[0]!.squadAt.map((_, i) => Math.round(mean(s.runs.map((r) => r.squadAt[i]!))));
  return [
    s.bot.padEnd(9),
    pct(s.finished).padStart(6),
    over.map((n) => String(n).padStart(2)).join(' ').padStart(21),
    `${quantile(s.runs.map((r) => r.result.squadPeak), 0.1)}/${Math.round(s.peak)}/${quantile(s.runs.map((r) => r.result.squadPeak), 0.9)}`.padStart(9),
    pct(s.halved).padStart(6),
    s.crates.toFixed(1).padStart(6),
    `${pct(s.damage.car)}/${pct(s.damage.squad)}/${pct(s.damage.powers)}`.padStart(12),
    `${quantile(lines, 0.1)}/${mean(lines).toFixed(1)}/${quantile(lines, 0.9)}`.padStart(9),
    `${(mean(s.runs.map((r) => r.chargeMs)) / 1000).toFixed(1)}s`.padStart(6),
    [0.1, 0.5, 0.9].map((q) => quantile(scores, q)).join('/').padStart(15),
  ].join('  ');
}

const HEADER = [
  'bot      ',
  '  done',
  'squad at 0,10…60 s   ',
  ' peak*   ',
  'halved',
  'crates',
  'car/squad/pw',
  '  lines* ',
  'charge',
  '    score*     ',
].join('  ');

/** How runs that own a power differ from the average, and its own share of all damage in them. */
function powerRows(runs: readonly PlayedRun[]): string[] {
  const allLines = mean(runs.map((r) => r.result.linesBroken));
  return ALL_POWER_IDS.map((id) => {
    const owners = runs.filter((r) => r.powers.includes(id));
    const share = (r: PlayedRun): number => {
      const { damage } = r.result.stats;
      const all = Object.values(damage).reduce((a, b) => a + b, 0) || 1;
      return (damage[id as DamageSource] ?? 0) / all;
    };
    const shares = owners.map(share);
    const lines = mean(owners.map((r) => r.result.linesBroken)) - allLines;
    return [
      POWERS[id].displayName.padEnd(14),
      `owned in ${String(owners.length).padStart(3)}`,
      `own damage ${pct(mean(shares)).padStart(3)} (90th ${pct(quantile(shares, 0.9))})`.padEnd(28),
      `lines ${lines >= 0 ? '+' : ''}${lines.toFixed(1)}`,
    ].join('  ');
  });
}

export function balanceReport(seeds: number): string {
  const all = ALL_BOTS.map((bot) => summarize(bot, seeds));
  const sensible = all.find((s) => s.bot === 'sensible')!;
  return [
    `Sprint, ${seeds} seeds per bot (* = 10th percentile/mean or median/90th)`,
    '',
    HEADER,
    ...all.map(row),
    '',
    'Powers, sensible bot (lines compared with its average run)',
    ...powerRows(sensible.runs),
  ].join('\n');
}
