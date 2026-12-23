import type { RunEvent } from '../../sim/run/events';
import type { Lesson } from '../../sim/modes/types';
import type { Run } from '../../sim/run/Run';

/** What the player has to do, as something that happens in the run. Steering is read off the car. */
const DONE_BY: Partial<Record<RunEvent['type'], Lesson['until']>> = {
  gatePassed: 'gate',
  gateCharged: 'charge',
  crateBroken: 'crate',
  packBeaten: 'pack',
};
const LONGEST_MS = 7_500;
const TIMED_MS = 3_200;
const STEERED_BY = 70;

export interface HintBoard {
  showHint(words: string, lifeMs: number, sways?: boolean): void;
  endHint(): void;
}

/** Shows the mode's few words of advice, each until the player has done it. */
export class Lessons {
  private readonly left: Lesson[];
  private current: Lesson | null = null;
  private startX = 0;
  /** In road time: when the words have faded by themselves. */
  private currentUntilMs = 0;

  constructor(
    private readonly run: Run,
    private readonly board: HintBoard,
  ) {
    this.left = run.mode.lessons.filter((lesson) => lesson.atMs >= run.ctx.roadMs);
  }

  /** For someone who has done all this before. */
  skip(): void {
    this.left.length = 0;
  }

  /** Whether there are words up now, or will be soon. A whole scripted opening counts as one lesson. */
  speaksWithin(ms: number): boolean {
    const { roadMs } = this.run.ctx;
    if (this.current !== null && roadMs < this.currentUntilMs) return true;
    const next = this.left[0];
    return next !== undefined && (this.run.mode.stage === 1 || next.atMs < roadMs + ms);
  }

  hear(event: RunEvent): void {
    const done = DONE_BY[event.type];
    if (done === undefined) return;
    if (event.type === 'gateCharged' && !event.turnedGood) return;
    if (this.current?.until === done) this.finish();
  }

  update(): void {
    const next = this.left[0];
    if (next !== undefined && this.run.ctx.roadMs >= next.atMs) {
      this.current = this.left.shift()!;
      this.startX = this.run.car.x;
      const lifeMs = next.until === 'time' ? TIMED_MS : LONGEST_MS;
      this.currentUntilMs = this.run.ctx.roadMs + lifeMs;
      this.board.showHint(next.words, lifeMs, next.until === 'steer');
    }
    if (this.current?.until === 'steer' && Math.abs(this.run.car.x - this.startX) > STEERED_BY) this.finish();
  }

  private finish(): void {
    this.current = null;
    this.board.endHint();
  }
}
