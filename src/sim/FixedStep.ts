export const SIM_STEP_MS = 1000 / 60;

/** Frame deltas are floats, so 16.666 + 16.667 must still count as two whole steps. */
const EPSILON_MS = 1e-6;

/**
 * Turns uneven frame deltas into whole fixed-size steps. After a stall it runs at most
 * `maxSteps` and drops the rest, so a slow frame can't snowball.
 */
export class FixedStep {
  private accumulatorMs = 0;

  constructor(
    readonly stepMs = SIM_STEP_MS,
    readonly maxSteps = 5,
  ) {}

  /** Calls `step` once per whole step due and returns how many ran. */
  advance(deltaMs: number, step: (stepMs: number) => void): number {
    if (deltaMs > 0) {
      this.accumulatorMs += deltaMs;
    }
    const due = Math.floor((this.accumulatorMs + EPSILON_MS) / this.stepMs);
    const count = Math.min(due, this.maxSteps);
    this.accumulatorMs = Math.max(0, this.accumulatorMs - due * this.stepMs);
    for (let i = 0; i < count; i++) {
      step(this.stepMs);
    }
    return count;
  }

  /** How far into the next step we are, 0–1, for smoothing drawn positions. */
  get alpha(): number {
    return Math.min(1, this.accumulatorMs / this.stepMs);
  }

  /** Drop any partial step, e.g. when resuming. */
  reset(): void {
    this.accumulatorMs = 0;
  }
}
