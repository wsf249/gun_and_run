import { loadMeta, saveMeta } from '../meta/save';

/**
 * Souls earned this run. Kills only add up in memory; `bank` writes them, at run end and when the
 * page is hidden.
 */
export class RunEarnings {
  private unbanked = 0;
  private total: number;

  constructor(
    startingSouls: number,
    private readonly incomeMult: number,
    /** Debug runs with an unfair advantage still show Souls but never save them. */
    private readonly persist: boolean,
  ) {
    this.total = startingSouls;
  }

  /** What the player owns, banked or not. */
  get souls(): number {
    return this.total;
  }

  /** Adds `base` × income (at least 1) and returns the amount. */
  earn(base: number): number {
    const gain = Math.max(1, Math.floor(base * this.incomeMult));
    this.total += gain;
    this.unbanked += gain;
    return gain;
  }

  /** Adds onto the save as it is now, so changes made in another tab survive. */
  bank(): void {
    if (!this.persist || this.unbanked === 0) return;
    const meta = loadMeta();
    meta.souls += this.unbanked;
    if (saveMeta(meta)) {
      this.unbanked = 0;
    }
  }
}
