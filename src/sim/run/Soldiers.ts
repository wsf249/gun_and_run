import { MEDIC_DELAY_MS } from '../content/powers';
import type { Car } from './Car';
import type { GainCause, LossCause } from './events';
import type { Guard } from './Guard';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';

export type FallenListener = (count: number, x: number, z: number) => void;

/** One blow from something other than raiders. */
export interface Smash {
  readonly cause: 'rammer' | 'crate' | 'bomb' | 'shot';
  readonly soldiers: number;
  readonly carDamage: number;
  readonly x: number;
  readonly z: number;
}

/** Every gain and loss goes through here, so medics, plates and events can't be forgotten. */
export class Soldiers {
  private readonly returning: { atMs: number; count: number }[] = [];
  private medicCarry = 0;
  private cellCarry = 0;
  private fallenListener: FallenListener = () => {};
  private hurtListener: () => void = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly squad: Squad,
    private readonly car: Car,
    private readonly powers: PowerBook,
    private readonly guard: Guard,
  ) {}

  onFallen(listener: FallenListener): void {
    this.fallenListener = listener;
  }

  /** Called when raiders or a smash cost soldiers, or the car takes damage. */
  onHurt(listener: () => void): void {
    this.hurtListener = listener;
  }

  gain(count: number, cause: GainCause): void {
    if (count <= 0) return;
    const overflow = this.squad.add(count);
    this.ctx.emit({ type: 'soldiersGained', count: count - overflow, cause });
    if (overflow > 0) {
      const { rule } = this.ctx.car;
      if (rule.kind === 'cells') this.car.repair(overflow * rule.spareRepair);
      const mult = this.powers.tier('war_drums')?.overdriveMult ?? 1;
      const addedMs = this.squad.startOverdrive(overflow, mult);
      if (addedMs > 0) this.ctx.emit({ type: 'overdrive', addedMs });
    }
  }

  /**
   * Returns how many stood in the way, which is fewer than asked once the squad runs out. Cells
   * pay for gates and barricades like soldiers do, but never block anything on the road.
   */
  lose(count: number, cause: LossCause, x: number, z: number): number {
    const { rule } = this.ctx.car;
    if (rule.kind === 'cells' && cause !== 'gate' && cause !== 'barricade') {
      this.cellCarry += count * rule.knockedOut;
      const knocked = Math.floor(this.cellCarry);
      this.cellCarry -= knocked;
      this.take(knocked, cause, x, z);
      return 0;
    }
    const lost = this.take(count, cause, x, z);
    if (lost === 0 || !this.squad.onFoot) return lost;
    if (cause !== 'gate') this.fallenListener(lost, x, z);
    if (cause === 'pack') this.hurtListener();
    if (cause !== 'gate' && cause !== 'barricade') this.treat(lost);
    return lost;
  }

  private take(count: number, cause: LossCause, x: number, z: number): number {
    const lost = this.squad.remove(count);
    if (lost === 0) return 0;
    this.ctx.stats.soldiersLost += lost;
    this.ctx.emit({ type: 'soldiersLost', count: lost, cause, x, z });
    return lost;
  }

  /** Crates, rammers, bombs and bullets land here. Returns false if shields, a plate or the drone took it. */
  smash({ cause, soldiers, carDamage, x, z }: Smash): boolean {
    if (cause === 'shot' && this.squad.soldiers > 0 && this.powers.tier('riot_shields')?.stopsShots === true) {
      this.ctx.emit({ type: 'blocked', by: 'riot_shields', x, z });
      return false;
    }
    if (this.guard.blocks(x, z)) return false;
    this.lose(soldiers, cause, x, z);
    this.damageCar(carDamage);
    this.hurtListener();
    return true;
  }

  /** Damage from something a plate can still stop, such as raiders nobody is left to fight. */
  hitCar(damage: number, x: number, z: number): void {
    if (damage <= 0 || this.guard.blocks(x, z)) return;
    this.damageCar(damage);
    this.hurtListener();
  }

  damageCar(damage: number): void {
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
