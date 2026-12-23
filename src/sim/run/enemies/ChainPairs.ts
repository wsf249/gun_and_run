import { CHAIN_PAIR as PAIR } from '../../content/enemies';
import { SIGHT } from '../../geometry';
import type { DamageSource } from '../events';
import { newStatus, slowFactor, type Target } from '../Targets';
import { Vehicles } from './Vehicles';

export interface ChainCar extends Target {
  readonly side: 'left' | 'right';
  /** The car at the other end, or null once the chain is down. */
  partner: ChainCar | null;
  hasHit: boolean;
}

/** Two cars with a chain across two of the three lanes. Kill one, or take the open lane. */
export class ChainPairs extends Vehicles<ChainCar> {
  readonly kind = 'chainCar';
  protected readonly halfWidth = PAIR.halfWidth;
  protected readonly halfLength = PAIR.halfLength;

  spawn(open: 'left' | 'right', vehicleHealth: number): void {
    const { ctx } = this.world;
    const health = vehicleHealth * PAIR.health;
    const make = (side: ChainCar['side'], x: number): ChainCar => {
      const z = SIGHT + PAIR.halfLength;
      const id = ctx.nextId();
      return { id, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(), side, partner: null, hasHit: false };
    };
    const [from, to] = open === 'right' ? [-PAIR.outerX, PAIR.innerX] : [-PAIR.innerX, PAIR.outerX];
    const left = make('left', from);
    const right = make('right', to);
    left.partner = right;
    right.partner = left;
    this.list.push(left, right);
    ctx.emit({ type: 'warning', by: this.kind, x: (from + to) / 2 });
  }

  override damage(car: ChainCar, amount: number, source: DamageSource, x?: number, z?: number): void {
    super.damage(car, amount, source, x, z);
    if (car.health <= 0) this.snap(car);
  }

  protected move(car: ChainCar, dtMs: number, roadSpeed: number): void {
    const { formation, warnings, soldiers } = this.world;
    const { partner } = car;
    // Whatever slows one of them slows the other, or the chain would tear.
    const slowest = Math.min(slowFactor(car.status), partner === null ? 1 : slowFactor(partner.status));
    const stopped = car.status.stunnedMs > 0 || (partner !== null && partner.status.stunnedMs > 0);
    car.z -= ((roadSpeed + (stopped ? 0 : PAIR.speed)) * slowest * dtMs) / 1000;
    if (car.status.disarmedMs > 0) this.snap(car);

    if (car.partner !== null && car.side === 'left' && car.z > 0) {
      const [left, right] = [car.x, car.partner.x];
      warnings.lane(car.id, (left + right) / 2, (right - left) / 2, car.z, 1 - car.z / SIGHT);
      if (car.z < formation.front * 0.5) {
        soldiers.sweep({ cause: 'chain', left, right, z: car.z, most: PAIR.soldiers, carDamage: PAIR.carDamage });
        this.snap(car);
      }
    }
    if (!car.hasHit && car.health > 0 && formation.touches(car.x, car.z, PAIR.halfWidth, PAIR.halfLength)) this.crash(car);
  }

  private crash(car: ChainCar): void {
    const { ctx, ramming, soldiers } = this.world;
    car.hasHit = true;
    if (ramming.hit({ group: this, body: car })) return;
    const [left, right] = [car.x - PAIR.halfWidth, car.x + PAIR.halfWidth];
    const hit = soldiers.sweep({ cause: 'vehicle', left, right, z: car.z, most: PAIR.soldiers / 2, carDamage: PAIR.carDamage / 2 });
    if (hit) ctx.emit({ type: 'vehicleHit', kind: this.kind, id: car.id, x: car.x, z: car.z });
  }

  private snap(car: ChainCar): void {
    const { partner } = car;
    if (partner === null) return;
    car.partner = null;
    partner.partner = null;
    const [left, right] = car.side === 'left' ? [car, partner] : [partner, car];
    this.world.ctx.emit({ type: 'chainSnapped', left: { x: left.x, z: left.z }, right: { x: right.x, z: right.z } });
  }
}
