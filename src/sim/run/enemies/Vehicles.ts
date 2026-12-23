import { VEHICLE_REPAIR, type VehicleKind } from '../../content/enemies';
import { BEHIND, SIGHT, type Point } from '../../geometry';
import type { DamageSource } from '../events';
import { removeWhere } from '../Gates';
import { box, slowFactor, type Target, type TargetGroup, type TargetRank } from '../Targets';
import type { EnemyWorld } from './EnemyWorld';

/** What every raider vehicle shares: a box that takes damage, pays for its end and is cleared away. */
export abstract class Vehicles<T extends Target> implements TargetGroup<T> {
  abstract readonly kind: VehicleKind;
  protected abstract readonly halfWidth: number;
  protected abstract readonly halfLength: number;
  readonly list: T[] = [];
  /** Health the car gets back for destroying one. */
  protected readonly repair: number = VEHICLE_REPAIR;

  constructor(protected readonly world: EnemyWorld) {}

  rankOf(): TargetRank {
    return 'vehicle';
  }

  halfDepthAt(target: T, x: number): number {
    return box.halfDepthAt(target, x, this.halfWidth, this.halfLength);
  }

  gapTo(target: T, from: Point): number {
    return box.gapTo(target, from, this.halfWidth, this.halfLength);
  }

  damage(target: T, amount: number, source: DamageSource, x = target.x, z = target.z): void {
    const dealt = Math.min(amount, target.health);
    if (dealt <= 0) return;
    const { ctx, car } = this.world;
    target.health -= dealt;
    ctx.recordDamage(source, dealt);
    ctx.emit({ type: 'damage', target: this.kind, id: target.id, x, z, amount: dealt, source });
    if (target.health > 0) return;
    ctx.stats.vehiclesDestroyed += 1;
    ctx.countKill(this.kind);
    car.repair(this.repair);
    ctx.emit({ type: 'vehicleDestroyed', kind: this.kind, id: target.id, x: target.x, z: target.z });
    ctx.felled({ rank: 'vehicle', count: 1, x: target.x, z: target.z, last: true });
  }

  step(dtMs: number, roadSpeed: number): void {
    for (const target of this.list) {
      target.prevX = target.x;
      target.prevZ = target.z;
      this.move(target, dtMs, roadSpeed);
    }
    removeWhere(this.list, (t) => t.health <= 0 || t.z < BEHIND || t.z > SIGHT + 200);
  }

  protected abstract move(target: T, dtMs: number, roadSpeed: number): void;

  /** Rolls along with the road, harmless; true while something has knocked it out. */
  protected drifts(target: T, dtMs: number, roadSpeed: number): boolean {
    if (target.status.disarmedMs <= 0) return false;
    target.z -= (roadSpeed * slowFactor(target.status) * dtMs) / 1000;
    return true;
  }
}

export function approach(value: number, goal: number, most: number): number {
  return value < goal ? Math.min(goal, value + most) : Math.max(goal, value - most);
}
