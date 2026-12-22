import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import type { PowerId } from '../../src/sim/content/powers';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import type { RunEvent } from '../../src/sim/run/events';
import type { GatePanel } from '../../src/sim/run/Gates';
import { Run, type RunOptions } from '../../src/sim/run/Run';

/** A sprint with nothing on the road, so a test can place exactly what it needs. */
export const EMPTY_ROAD: ModeConfig = { ...SPRINT, beats: [] };

export function emptyRun(options: Partial<RunOptions> = {}): Run {
  return new Run({ mode: EMPTY_ROAD, car: 'rustbucket', seed: 1, ...options });
}

export function withPower(id: PowerId, level: number, options: Partial<RunOptions> = {}): Run {
  return emptyRun({ ...options, powers: new Map([[id, level]]) });
}

/** Steps for `ms`, or until the run stops, and returns everything that happened. */
export function play(run: Run, ms: number, targetX = 0): RunEvent[] {
  const events: RunEvent[] = [];
  for (let t = 0; t < ms && run.result === null && run.cards === null; t += SIM_STEP_MS) {
    run.step(SIM_STEP_MS, { targetX });
    events.push(...run.drainEvents());
  }
  return events;
}

export function addPanel(amount: number, extra: Partial<GatePanel> = {}): GatePanel {
  return { base: { op: 'add', amount }, cap: amount, start: amount, costPerPoint: 40, banked: 0, ...extra };
}

export const eventsOf = <T extends RunEvent['type']>(
  events: readonly RunEvent[],
  type: T,
): Extract<RunEvent, { type: T }>[] =>
  events.filter((e): e is Extract<RunEvent, { type: T }> => e.type === type);
