import { OVERDRIVE, SQUAD } from '../content/combat';
import { SQUAD_CORE_SLOTS, crowdRadius } from '../geometry';

/**
 * One whole number between 0 and the cap; everything else follows from it. For most cars it is
 * soldiers. For a car that rides alone it counts the cells loaded in its gun: gates and barricades
 * work the same, but nobody stands on the road to fire or to stop a raider.
 */
export class Squad {
  private size: number;
  private best: number;
  private overdriveLeftMs = 0;

  constructor(
    start: number,
    readonly cap: number,
    readonly onFoot: boolean,
  ) {
    this.size = Math.min(cap, Math.max(0, Math.floor(start)));
    this.best = this.size;
  }

  get count(): number {
    return this.size;
  }

  /** Those who can fire, block and fall. */
  get soldiers(): number {
    return this.onFoot ? this.size : 0;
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

  /** Damage a second of everyone firing, before upgrades and drums. */
  get firepower(): number {
    return SQUAD.firepower * Math.pow(this.soldiers, SQUAD.growth);
  }

  /** Distance from the car to the edge of the crowd: more soldiers, wider squad. */
  get radius(): number {
    return crowdRadius(this.soldiers, SQUAD_CORE_SLOTS);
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
