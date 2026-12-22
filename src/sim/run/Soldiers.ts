import { MEDIC_DELAY_MS } from '../content/powers';
import type { Car } from './Car';
import type { GainCause, LossCause } from './events';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';

export type FallenListener = (count: number, x: number, z: number) => void;

/** Every gain and loss goes through here, so medics, overdrive and events can't be forgotten. */
export class Soldiers {
  private readonly returning: { atMs: number; count: number }[] = [];
  private medicCarry = 0;
  private fallenListener: FallenListener = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly squad: Squad,
    private readonly car: Car,
    private readonly powers: PowerBook,
  ) {}

  onFallen(listener: FallenListener): void {
    this.fallenListener = listener;
  }

  gain(count: number, cause: GainCause): void {
    if (count <= 0) return;
    const overflow = this.squad.add(count);
    this.ctx.emit({ type: 'soldiersGained', count: count - overflow, cause });
    if (overflow > 0) {
      const mult = this.powers.tier('war_drums')?.overdriveMult ?? 1;
      const addedMs = this.squad.startOverdrive(overflow, mult);
      if (addedMs > 0) this.ctx.emit({ type: 'overdrive', addedMs });
    }
  }

  /** Returns how many were lost, which is fewer than asked once the squad runs out. */
  lose(count: number, cause: LossCause, x: number, z: number): number {
    const lost = this.squad.remove(count);
    if (lost === 0) return 0;
    this.ctx.stats.soldiersLost += lost;
    this.ctx.emit({ type: 'soldiersLost', count: lost, cause, x, z });
    if (cause !== 'gate') this.fallenListener(lost, x, z);
    if (cause === 'pack' || cause === 'rammer' || cause === 'crate') this.treat(lost);
    return lost;
  }

  hitCar(damage: number): void {
    if (damage <= 0) return;
    if (!this.ctx.godMode) this.car.damage(damage);
    this.ctx.emit({ type: 'carHit', damage });
  }

  step(): void {
    while (this.returning.length > 0 && this.returning[0]!.atMs <= this.ctx.clock.nowMs) {
      this.gain(this.returning.shift()!.count, 'field_medic');
    }
  }

  private treat(lost: number): void {
    const medic = this.powers.tier('field_medic');
    if (medic === null) return;
    this.medicCarry += lost * medic.share;
    const saved = Math.floor(this.medicCarry);
    if (saved === 0) return;
    this.medicCarry -= saved;
    this.returning.push({ atMs: this.ctx.clock.nowMs + MEDIC_DELAY_MS, count: saved });
  }
}
