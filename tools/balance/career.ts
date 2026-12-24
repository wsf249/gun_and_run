import type { CarId } from '../../src/sim/content/cars';
import { STAGES, stageMode, unlockedBefore } from '../../src/sim/modes/campaign';
import { spendAsUsual } from '../../src/sim/modes/typical';
import { learned, type Person } from './people';
import { playRun } from './play';

/** Someone who plays the campaign in order. `learns` starts them as newcomers. */
export interface Career {
  readonly name: string;
  readonly best: Person;
  readonly learns: boolean;
  /** Which car they take to a stage; the newest by default. */
  readonly drives?: (stage: number, open: readonly CarId[]) => CarId;
}

export interface StageRecord {
  readonly tries: number;
  /** Everything earned and played up to and including this stage. */
  readonly scrap: number;
  readonly minutes: number;
}

/** Someone this stuck has long put the phone away. */
export const MOST_TRIES = 15;

/** Plays the whole campaign on what each run pays: what `TYPICAL_SCRAP` is measured with. */
export function playCareer(seed: number, { best, learns, drives }: Career): readonly StageRecord[] {
  let scrap = 0;
  let minutes = 0;
  let runs = 0;
  return STAGES.map(({ number }) => {
    const { cars, powers } = unlockedBefore(number);
    const car = drives?.(number, cars) ?? cars.at(-1)!;
    let tries = 0;
    for (let won = false; !won && tries < MOST_TRIES; tries++, runs++) {
      const bot = learns ? { ...best, skill: learned(runs, best.skill) } : best;
      const { upgrades } = spendAsUsual(scrap);
      const { result } = playRun(seed * 100_000 + number * 100 + tries, { bot, mode: stageMode(number), car, unlocked: powers, upgrades });
      scrap += result.scrap;
      minutes += result.timeMs / 60_000;
      won = result.won;
    }
    return { tries, scrap, minutes };
  });
}
