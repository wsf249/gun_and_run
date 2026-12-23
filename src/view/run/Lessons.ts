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
  /** `about` is what the words belong to; they stay close to it. */
  showHint(words: string, lifeMs: number, about: Lesson['until']): void;
  endHint(): void;
}

/**
 * Shows the mode's few words of advice, each until the player has done it. Steering comes first and
 * waits for as long as it takes: nothing else can be done without it.
 */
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
    // Done, or driven past, before there was time to say it.
    const missed = this.left.findIndex((lesson) => lesson.until === done && lesson.atMs <= this.run.ctx.roadMs);
    if (missed >= 0) this.left.splice(missed, 1);
  }

  update(): void {
    if (this.current?.until === 'steer') {
      if (Math.abs(this.run.car.x - this.startX) <= STEERED_BY) return;
      this.finish();
    }
    const due = this.left.filter((lesson) => lesson.atMs <= this.run.ctx.roadMs).at(-1);
    if (due === undefined) return;
    this.left.splice(0, this.left.indexOf(due) + 1);
    this.current = due;
    this.startX = this.run.car.x;
    const lifeMs = due.until === 'steer' ? Infinity : due.until === 'time' ? TIMED_MS : LONGEST_MS;
    this.currentUntilMs = this.run.ctx.roadMs + lifeMs;
    this.board.showHint(due.words, lifeMs, due.until);
  }

  private finish(): void {
    this.current = null;
    this.board.endHint();
  }
}
