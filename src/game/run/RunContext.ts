import type { Rng } from '../../sim/rng';
import type { RunClock } from '../../sim/RunClock';

/** Shared by every gameplay system of one run. */
export interface RunContext {
  /** Gameplay time; stands still while paused, drafting or over. Never use `scene.time.now` for rules. */
  readonly clock: RunClock;
  /** All gameplay rolls. Purely cosmetic randomness may use `Math.random`. */
  readonly rng: Rng;
}
