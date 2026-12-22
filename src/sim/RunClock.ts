/**
 * The only time source for gameplay rules. Whoever owns the run advances it while the run is
 * being played, and simply doesn't while it is paused, drafting or over.
 */
export class RunClock {
  private elapsedMs: number;

  constructor(startMs = 0) {
    this.elapsedMs = startMs;
  }

  get nowMs(): number {
    return this.elapsedMs;
  }

  advance(deltaMs: number): void {
    if (deltaMs > 0) {
      this.elapsedMs += deltaMs;
    }
  }
}
