import { MEDIC_DELAY_MS } from '../content/powers';
import type { Car } from './Car';
import type { BlowCause, GainCause, LossCause } from './events';
import type { Formation } from './Formation';
import type { Guard } from './Guard';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';
import { soldiersLost } from './strength';

export type FallenListener = (count: number, x: number, z: number) => void;

/** One blow from something other than raiders. */
export interface Smash {
  readonly cause: BlowCause;
  readonly soldiers: number;
  /** However hard the blow, no more than this many fall. */
  readonly inTheWay?: number | undefined;
  readonly carDamage: number;
  readonly x: number;
  readonly z: number;
}

/** A blow to everyone in a strip of the road. */
export interface Sweep {
  readonly cause: BlowCause;
  readonly left: number;
  readonly right: number;
  readonly z: number;
  /** Soldiers it can take at most. */
  readonly most: number;
  readonly carDamage: number;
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
    private readonly formation: Formation,
  ) {}

  onFallen(listener: FallenListener): void {
    this.fallenListener = listener;
  }

  /** Called when a blow lands or raiders get to the car. Soldiers fighting raiders is no hit on you. */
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

  /**
   * Costs the soldiers standing between `left` and `right`, and the car if it is there too.
   * Returns false if nobody was in the way.
   */
  sweep({ cause, left, right, z, most, carDamage }: Sweep): boolean {
    const hitsCar = this.formation.carBetween(left, right);
    const inTheWay = this.formation.soldiersBetween(left, right);
    if (!hitsCar && inTheWay === 0) return false;
    const x = Math.min(right, Math.max(left, this.car.x));
    // A car on its own has cells knocked out instead.
    this.smash({ cause, soldiers: most, inTheWay: this.squad.onFoot ? inTheWay : undefined, carDamage: hitsCar ? carDamage : 0, x, z });
    return true;
  }

  /** Every blow lands here. Returns false if shields, a plate or the drone took it. */
  smash({ cause, soldiers, inTheWay = Infinity, carDamage, x, z }: Smash): boolean {
    if (this.ctx.safe) return false;
    if (cause === 'shot' && this.squad.soldiers > 0 && this.powers.tier('riot_shields')?.stopsShots === true) {
      this.ctx.emit({ type: 'blocked', by: 'riot_shields', x, z });
      return false;
    }
    if (this.guard.blocks(x, z)) return false;
    const { harm } = this.ctx;
    this.lose(Math.min(soldiersLost(soldiers, harm), inTheWay), cause, x, z);
    this.damageCar(carDamage * harm, cause);
    this.hurtListener();
    return true;
  }

  /** Raiders nobody is left to fight. A plate can still stop them. */
  hitCar(damage: number, x: number, z: number): void {
    if (damage <= 0 || this.guard.blocks(x, z)) return;
    this.damageCar(damage, 'pack');
    this.hurtListener();
  }

  damageCar(damage: number, cause: LossCause): void {
    if (damage <= 0 || this.ctx.safe) return;
    if (!this.ctx.godMode) this.car.damage(damage);
    this.ctx.emit({ type: 'carHit', damage, cause });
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
