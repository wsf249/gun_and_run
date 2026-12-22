import { OVERDRIVE } from '../content/combat';
import { SQUAD_CORE_SLOTS, crowdRadius } from '../geometry';

/** The squad is one whole number between 0 and the cap; everything else follows from it. */
export class Squad {
  private size: number;
  private best: number;
  private overdriveLeftMs = 0;

  constructor(
    start: number,
    readonly cap: number,
  ) {
    this.size = Math.min(cap, Math.max(0, Math.floor(start)));
    this.best = this.size;
  }

  get count(): number {
    return this.size;
  }

  get peak(): number {
    return this.best;
  }

  get overdriveMs(): number {
    return this.overdriveLeftMs;
  }

  get fireRate(): number {
    return this.overdriveLeftMs > 0 ? OVERDRIVE.fireRate : 1;
  }

  /** Distance from the car to the edge of the crowd: more soldiers, wider squad. */
  get radius(): number {
    return crowdRadius(this.size, SQUAD_CORE_SLOTS);
  }

  /** Returns how many did not fit under the cap. */
  add(count: number): number {
    const fits = Math.min(count, this.cap - this.size);
    this.size += fits;
    this.best = Math.max(this.best, this.size);
    return count - fits;
  }

  /** Returns how many were actually there to lose. */
  remove(count: number): number {
    const lost = Math.min(count, this.size);
    this.size -= lost;
    return lost;
  }

  /** Returns the time added. */
  startOverdrive(surplusSoldiers: number, durationMult: number): number {
    const before = this.overdriveLeftMs;
    const added = surplusSoldiers * OVERDRIVE.msPerSoldier * durationMult;
    this.overdriveLeftMs = Math.min(OVERDRIVE.maxMs * durationMult, before + added);
    return this.overdriveLeftMs - before;
  }

  step(dtMs: number): void {
    this.overdriveLeftMs = Math.max(0, this.overdriveLeftMs - dtMs);
  }
}
