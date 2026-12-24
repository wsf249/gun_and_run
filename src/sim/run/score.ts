import type { ScoreTuning } from '../modes/types';

export interface ScoreInput {
  readonly timeMs: number;
  readonly kills: number;
  readonly vehiclesDestroyed: number;
  readonly cratesBroken: number;
  /** Barricade lines broken, plus the paid share of the one that held. */
  readonly lines: number;
}

export function computeScore(tuning: ScoreTuning, run: ScoreInput): number {
  return Math.round(
    (run.timeMs / 1000) * tuning.perSecond +
      run.kills * tuning.perKill +
      run.vehiclesDestroyed * tuning.perVehicle +
      run.cratesBroken * tuning.perCrate +
      run.lines * tuning.perLine,
  );
}
