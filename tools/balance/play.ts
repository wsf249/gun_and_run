import { SIM_STEP_MS } from '../../src/sim/FixedStep';
import type { CarId } from '../../src/sim/content/cars';
import type { BossId } from '../../src/sim/content/enemies';
import type { PowerId } from '../../src/sim/content/powers';
import { clamp } from '../../src/sim/geometry';
import { SPRINT } from '../../src/sim/modes/sprint';
import type { ModeConfig } from '../../src/sim/modes/types';
import { Rng } from '../../src/sim/rng';
import type { LossCause, RunEvent } from '../../src/sim/run/events';
import { Run, type RunOptions, type RunResult } from '../../src/sim/run/Run';
import { createBot, type BotName } from './bots';
import type { Person } from './people';

/** A thumb reacts a few times a second. */
const DECIDE_EVERY_STEPS = 12;
/** Squad samples per run, evenly spread and including both ends. */
const SAMPLES = 7;
/** Longer than any charge or boss fight; past it the run is stuck. */
const SLACK_MS = 60_000;
const SLACK_PER_BOSS_MS = 150_000;
/** No bot has ever lived this long in endless. */
const LONGEST_ENDLESS_MS = 30 * 60_000;

export interface PlayOptions extends Pick<RunOptions, 'powers' | 'unlocked' | 'slots' | 'squad' | 'upgrades' | 'startMs' | 'godMode' | 'supplies'> {
  readonly bot?: BotName | Person;
  readonly car?: CarId;
  readonly mode?: ModeConfig;
  readonly onStep?: (run: Run) => void;
  readonly onEvent?: (event: RunEvent) => void;
}

export interface BossFightRecord {
  readonly id: BossId;
  /** From the end of its entrance to its last hit; null if it was never beaten. */
  readonly ms: number | null;
  readonly healthLost: number;
  readonly squadBefore: number;
  readonly squadAfter: number;
}

export interface PlayedRun {
  readonly result: RunResult;
  /** Squad size over the drive, first to last; zero after a wreck. */
  readonly squadAt: readonly number[];
  /** Largest fall from a peak, as a share of that peak. */
  readonly deepestDrop: number;
  readonly powers: readonly PowerId[];
  /** Mean of the car rule's gauge while driving: spin, or close calls held. */
  readonly ruleLevel: number;
  readonly bosses: readonly BossFightRecord[];
  /** What the car's health went to, and what took soldiers off the road. */
  readonly carLost: Tally;
  readonly soldiersLost: Tally;
}

/** Bosses under their own names, everything else by what it was. */
export type Tally = Readonly<Record<string, number>>;

export function playRun(seed: number, options: PlayOptions = {}): PlayedRun {
  const { bot = 'sensible', car = 'rustbucket', mode = SPRINT, onStep, onEvent, ...rest } = options;
  const run = new Run({ mode, car, seed, ...rest });
  const player = createBot(bot, seed);
  const { delayMs, thumbSpeed, aimError } = player.limits;
  const nerves = new Rng(seed ^ 0x3c6ef372);
  const sampleEveryMs = (mode.lengthMs ?? 300_000) / (SAMPLES - 1);
  const longestMs = mode.lengthMs === null ? LONGEST_ENDLESS_MS : mode.lengthMs + SLACK_MS + mode.meetings.length * SLACK_PER_BOSS_MS;
  const squadAt = new Array<number>(SAMPLES).fill(0);
  const decided: { atMs: number; x: number }[] = [];
  const bosses: { id: BossId; ms: number | null; healthLost: number; squadBefore: number; squadAfter: number }[] = [];
  const carLost: Record<string, number> = {};
  const soldiersLost: Record<string, number> = {};
  /** During a fight everything is the boss's doing. */
  const blame = (cause: LossCause): string => run.bosses.fight?.id ?? cause;
  let wanted = 0;
  let thumbX = 0;
  let peak = run.squad.count;
  let deepestDrop = 0;
  let ruleSum = 0;

  let steps = 0;
  for (; run.result === null && steps * SIM_STEP_MS < longestMs; steps++) {
    while (run.cards !== null && run.canReroll && player.rerolls?.(run) === true) run.reroll();
    if (run.cards !== null) run.choose(player.pickCard(run));
    if (steps % DECIDE_EVERY_STEPS === 0) {
      const x = player.steer(run) + (aimError === 0 ? 0 : nerves.normal(0, aimError));
      decided.push({ atMs: run.timeMs + delayMs, x });
    }
    while (decided.length > 0 && decided[0]!.atMs <= run.timeMs) wanted = decided.shift()!.x;
    const reach = (thumbSpeed * SIM_STEP_MS) / 1000;
    thumbX += clamp(wanted - thumbX, -reach, reach);
    run.step(SIM_STEP_MS, { targetX: thumbX });

    const slot = Math.floor(run.ctx.roadMs / sampleEveryMs);
    if (run.phase === 'driving') {
      if (slot < SAMPLES && (slot === 0 || squadAt[slot] === 0)) squadAt[slot] = run.squad.count;
      peak = Math.max(peak, run.squad.count);
      deepestDrop = Math.max(deepestDrop, 1 - run.squad.count / peak);
    }
    if (run.phase === 'charging' && squadAt[SAMPLES - 1] === 0) squadAt[SAMPLES - 1] = run.squad.count;
    ruleSum += run.rule.level;
    onStep?.(run);
    for (const event of run.drainEvents()) {
      onEvent?.(event);
      if (event.type === 'bossEntered') {
        bosses.push({ id: event.id, ms: null, healthLost: 0, squadBefore: run.squad.count, squadAfter: 0 });
      } else if (event.type === 'carHit') {
        if (run.bosses.fight !== null) bosses.at(-1)!.healthLost += event.damage;
        carLost[blame(event.cause)] = (carLost[blame(event.cause)] ?? 0) + event.damage;
      } else if (event.type === 'soldiersLost') {
        soldiersLost[blame(event.cause)] = (soldiersLost[blame(event.cause)] ?? 0) + event.count;
      } else if (event.type === 'bossDying') {
        const last = bosses.at(-1)!;
        last.ms = run.bosses.fight!.fightMs;
        last.squadAfter = run.squad.count;
      }
    }
  }
  if (run.result === null) throw new Error(`${JSON.stringify(bot)} in ${car}, ${mode.id} ${mode.stage ?? ''}, seed ${seed}, never ended`);
  squadAt[0] = mode.startSquad;
  return { result: run.result, squadAt, deepestDrop, powers: run.powers.owned, ruleLevel: ruleSum / steps, bosses, carLost, soldiersLost };
}
