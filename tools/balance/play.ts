import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import type { CarId } from '../../src/sim/content/cars';
import type { PowerId } from '../../src/sim/content/powers';
import { clamp } from '../../src/sim/geometry';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import { Run, type RunOptions, type RunResult } from '../../src/sim/run/Run';
import { createBot, type BotName } from './bots';

/** A thumb reacts a few times a second and takes a moment to cross the screen. */
const DECIDE_EVERY_STEPS = 12;
const THUMB_SPEED = 900;
/** Squad samples per run, evenly spread and including both ends. */
const SAMPLES = 7;
/** Far beyond any real charge; reaching it means the run is stuck. */
const LONGEST_CHARGE_MS = 60_000;

export interface PlayOptions extends Pick<RunOptions, 'powers' | 'unlocked' | 'slots'> {
  readonly bot?: BotName;
  readonly car?: CarId;
  readonly mode?: ModeConfig;
  readonly onStep?: (run: Run) => void;
}

export interface PlayedRun {
  readonly result: RunResult;
  /** Squad size over the drive, first to last; zero after a wreck. */
  readonly squadAt: readonly number[];
  /** Largest fall from a peak, as a share of that peak. */
  readonly deepestDrop: number;
  readonly powers: readonly PowerId[];
  readonly chargeMs: number;
  /** Mean of the car rule's gauge while driving: spin, or close calls held. */
  readonly ruleLevel: number;
}

export function playRun(seed: number, options: PlayOptions = {}): PlayedRun {
  const { bot = 'sensible', car = 'rustbucket', mode = SPRINT, onStep, ...rest } = options;
  const run = new Run({ mode, car, seed, ...rest });
  const player = createBot(bot, seed);
  const sampleEveryMs = mode.finale.atMs / (SAMPLES - 1);
  const maxSteps = (mode.finale.atMs + LONGEST_CHARGE_MS) / SIM_STEP_MS;
  const squadAt = new Array<number>(SAMPLES).fill(0);
  let wanted = 0;
  let thumbX = 0;
  let peak = run.squad.count;
  let deepestDrop = 0;
  let ruleSum = 0;

  let steps = 0;
  for (; run.result === null && steps < maxSteps; steps++) {
    if (run.cards !== null) run.choose(player.pickCard(run));
    if (steps % DECIDE_EVERY_STEPS === 0) wanted = player.steer(run);
    const reach = (THUMB_SPEED * SIM_STEP_MS) / 1000;
    thumbX += clamp(wanted - thumbX, -reach, reach);
    run.step(SIM_STEP_MS, { targetX: thumbX });

    const slot = Math.floor(run.timeMs / sampleEveryMs);
    if (run.phase === 'driving') {
      if (slot < SAMPLES && (slot === 0 || squadAt[slot] === 0)) squadAt[slot] = run.squad.count;
      peak = Math.max(peak, run.squad.count);
      deepestDrop = Math.max(deepestDrop, 1 - run.squad.count / peak);
    }
    if (run.phase === 'charging' && squadAt[SAMPLES - 1] === 0) squadAt[SAMPLES - 1] = run.squad.count;
    ruleSum += run.rule.level;
    onStep?.(run);
    run.drainEvents();
  }
  if (run.result === null) throw new Error(`${bot} in ${car}, seed ${seed}, never ended`);
  squadAt[0] = mode.startSquad;
  return {
    result: run.result,
    squadAt,
    deepestDrop,
    powers: run.powers.owned,
    chargeMs: Math.max(0, run.timeMs - mode.finale.atMs),
    ruleLevel: ruleSum / steps,
  };
}
