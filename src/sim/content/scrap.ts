import type { ModeConfig } from '../modes/types';
import type { RunStats } from '../run/RunContext';

/** Scrap for a run. Everything counts, won or lost, so no run is wasted. */
export const SCRAP = {
  perRaider: 0.1,
  perVehicle: 3,
  perCrate: 4,
  perBoss: 15,
  perMinute: 6,
  /** For finishing a campaign stage: this, plus a step for every stage after the first. */
  stageWin: 40,
  stageWinStep: 12,
  /** The sprint pays by how far the charge gets. */
  perLine: 3,
  /** Endless has no win to pay for, so all it earns counts for more. */
  endlessRate: 1.6,
} as const;

export interface Haul {
  readonly mode: ModeConfig;
  readonly won: boolean;
  readonly timeMs: number;
  readonly linesBroken: number;
  readonly stats: RunStats;
}

/** `rate` is what the garage makes of it. */
export function scrapFor({ mode, won, timeMs, linesBroken, stats }: Haul, rate = 1): number {
  const win = won && mode.stage !== null ? SCRAP.stageWin + SCRAP.stageWinStep * (mode.stage - 1) : 0;
  return Math.round(
    rate *
      (mode.id === 'endless' ? SCRAP.endlessRate : 1) *
      (win +
        stats.kills * SCRAP.perRaider +
        stats.vehiclesDestroyed * SCRAP.perVehicle +
        stats.cratesBroken * SCRAP.perCrate +
        stats.bossesBeaten * SCRAP.perBoss +
        (timeMs / 60_000) * SCRAP.perMinute +
        linesBroken * SCRAP.perLine),
  );
}
