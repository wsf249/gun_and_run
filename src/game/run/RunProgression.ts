export type BossMinute = 1 | 2 | 3 | 4 | 5;

const BOSS_MINUTES: readonly BossMinute[] = [1, 2, 3, 4, 5];

export const RUN_MS_PER_MINUTE = 60_000;

/** Five-minute run: a boss is due at each full minute, and beating the fifth wins. */
export class RunProgression {
  private bossesDefeated: number;
  private readonly upcoming: BossMinute[];
  private readonly due: BossMinute[] = [];

  /** Starting late counts every boss before `startMs` as beaten; one exactly at it still comes. */
  constructor(startMs = 0) {
    this.upcoming = BOSS_MINUTES.filter((m) => m * RUN_MS_PER_MINUTE >= startMs);
    this.bossesDefeated = BOSS_MINUTES.length - this.upcoming.length;
  }

  update(nowMs: number): void {
    while (this.upcoming[0] !== undefined && nowMs >= this.upcoming[0] * RUN_MS_PER_MINUTE) {
      this.due.push(this.upcoming.shift()!);
    }
  }

  /** Next boss waiting for its turn; call only when it can spawn right away. */
  takeDueBoss(): BossMinute | null {
    return this.due.shift() ?? null;
  }

  /** Returns true when that was the final boss. */
  recordBossDefeated(minute: BossMinute): boolean {
    this.bossesDefeated = minute;
    return minute === 5;
  }

  /** Trash tier 1–5; steps up with each boss beaten. */
  get trashWave(): number {
    return Math.min(this.bossesDefeated + 1, 5);
  }
}
