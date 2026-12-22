import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import type { PowerId } from '../../src/sim/content/powers';
import { clamp } from '../../src/sim/geometry';
import { SPRINT } from '../../src/sim/modes/sprint';
import { Run, type RunResult } from '../../src/sim/run/Run';
import { createBot, type BotName } from './bots';

/** A thumb reacts a few times a second and takes a moment to cross the screen. */
const DECIDE_EVERY_STEPS = 12;
const THUMB_SPEED = 900;
const SAMPLE_EVERY_MS = 10_000;
/** Far beyond any real run; reaching it means the run is stuck. */
export const MAX_STEPS = 60 * 120;

export interface PlayedRun {
  readonly result: RunResult;
  /** Squad size at 0:00, 0:10 … 1:00; zero after a wreck. */
  readonly squadAt: readonly number[];
  /** Largest fall from a peak, as a share of that peak. */
  readonly deepestDrop: number;
  readonly powers: readonly PowerId[];
  readonly chargeMs: number;
}

export function playSprint(bot: BotName, seed: number, onStep?: (run: Run) => void): PlayedRun {
  const run = new Run({ mode: SPRINT, car: 'rustbucket', seed });
  const player = createBot(bot, seed);
  const samples = Math.floor(SPRINT.finale.atMs / SAMPLE_EVERY_MS) + 1;
  const squadAt = new Array<number>(samples).fill(0);
  let wanted = 0;
  let thumbX = 0;
  let peak = run.squad.count;
  let deepestDrop = 0;

  let steps = 0;
  for (; run.result === null && steps < MAX_STEPS; steps++) {
    if (run.cards !== null) run.choose(player.pickCard(run));
    if (steps % DECIDE_EVERY_STEPS === 0) wanted = player.steer(run);
    const reach = (THUMB_SPEED * SIM_STEP_MS) / 1000;
    thumbX += clamp(wanted - thumbX, -reach, reach);
    run.step(SIM_STEP_MS, { targetX: thumbX });

    const slot = Math.floor(run.timeMs / SAMPLE_EVERY_MS);
    if (run.phase === 'driving' && slot < samples && (slot === 0 || squadAt[slot] === 0)) {
      squadAt[slot] = run.squad.count;
    }
    if (run.phase === 'driving') {
      peak = Math.max(peak, run.squad.count);
      deepestDrop = Math.max(deepestDrop, 1 - run.squad.count / peak);
    }
    if (run.phase === 'charging' && squadAt[samples - 1] === 0) squadAt[samples - 1] = run.squad.count;
    onStep?.(run);
    run.drainEvents();
  }
  if (run.result === null) throw new Error(`${bot} seed ${seed} never ended`);
  squadAt[0] = SPRINT.startSquad;
  return {
    result: run.result,
    squadAt,
    deepestDrop,
    powers: run.powers.owned,
    chargeMs: Math.max(0, run.timeMs - SPRINT.finale.atMs),
  };
}
