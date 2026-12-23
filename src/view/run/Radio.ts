import { getSettings } from '../../save/session';
import type { RunEvent } from '../../sim/run/events';
import type { Run } from '../../sim/run/Run';
import type { Lessons } from './Lessons';
import { RADIO_LINES, type RadioMoment } from './radioLines';

export interface RadioBoard {
  /** One line from the radio, for this long. */
  say(words: string, lifeMs: number): void;
}

const STAYS_MS = 2800;
/** Quiet between two lines, and between two about the same sort of thing. */
const GAP_MS = 7_000;
const SAME_GAP_MS = 25_000;
const START_AFTER_MS = 700;
/** Lets the name of an elite, or the number of a gate, be read first. */
const AFTER_EVENT_MS = 650;
/** An add gate this good counts as a big one. */
const BIG_ADD = 16;
/** A line that had to wait longer than this has lost its point. */
const STALE_MS = 4_000;
const DANGER_BELOW = 0.3;
const SAFE_ABOVE = 0.5;

/** The last line about each moment, so that even a new run doesn't start with it again. */
const lastLines = new Map<RadioMoment, string>();

/** Says something now and then. Only ever words: nothing here is needed to play. */
export class Radio {
  private timeMs = 0;
  private lastMs = -Infinity;
  private readonly lastOf = new Map<RadioMoment, number>();
  private due: { readonly moment: RadioMoment; readonly atMs: number } | null;
  private inDanger = false;

  constructor(
    private readonly run: Run,
    private readonly board: RadioBoard,
    private readonly lessons: Pick<Lessons, 'speaksWithin'>,
    private readonly random: () => number = Math.random,
  ) {
    this.due = { moment: run.mode.id, atMs: START_AFTER_MS };
  }

  hear(event: RunEvent): void {
    if (event.type === 'bossEntered') this.plan(event.id);
    if (event.type !== 'gatePassed') return;
    const { value } = event;
    if (value.op === 'times' || (value.op === 'add' && value.amount >= BIG_ADD)) this.plan(this.run.squad.onFoot ? 'soldiers' : 'cells');
  }

  update(dtMs: number): void {
    this.timeMs += dtMs;
    const { car } = this.run;
    const health = car.health / car.maxHealth;
    if (health > SAFE_ABOVE) this.inDanger = false;
    else if (health < DANGER_BELOW && !this.inDanger) {
      this.inDanger = true;
      this.plan('danger');
    }
    const { due } = this;
    if (due === null || this.timeMs < due.atMs) return;
    // Nobody should be reading while something is about to strike.
    if (this.run.warnings.list.length > 0 && this.timeMs < due.atMs + STALE_MS) return;
    this.due = null;
    if (this.run.warnings.list.length === 0) this.speak(due.moment);
  }

  private plan(moment: RadioMoment): void {
    this.due = { moment, atMs: this.timeMs + AFTER_EVENT_MS };
  }

  private speak(moment: RadioMoment): void {
    const { timeMs } = this;
    if (!getSettings().chatter || timeMs - this.lastMs < GAP_MS || timeMs - (this.lastOf.get(moment) ?? -Infinity) < SAME_GAP_MS) return;
    // Learning comes first.
    if (this.lessons.speaksWithin(STAYS_MS) || this.run.phase !== 'driving') return;
    const lines = RADIO_LINES[moment].filter((line) => line !== lastLines.get(moment));
    const line = lines[Math.floor(this.random() * lines.length)]!;
    lastLines.set(moment, line);
    this.lastMs = timeMs;
    this.lastOf.set(moment, timeMs);
    this.board.say(line, STAYS_MS);
  }
}
