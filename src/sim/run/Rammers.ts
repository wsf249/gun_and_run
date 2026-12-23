import { RAMMER } from '../content/combat';
import { BEHIND, CAR_HALF_LENGTH, SIGHT, type Point } from '../geometry';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { removeWhere } from './Gates';
import type { Ramming } from './Ramming';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';
import { box, newStatus, slowFactor, type Target, type TargetGroup, type TargetRank } from './Targets';

export interface Rammer extends Target {
  warnMs: number;
  hasHit: boolean;
}

/** Marks the car's lane, then charges down it. Shoot it, or be somewhere else. */
export class Rammers implements TargetGroup<Rammer> {
  readonly kind = 'rammer';
  readonly list: Rammer[] = [];

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
    private readonly ramming: Ramming,
  ) {}

  rankOf(): TargetRank {
    return 'vehicle';
  }

  halfDepthAt(rammer: Rammer, x: number): number {
    return box.halfDepthAt(rammer, x, RAMMER.halfWidth, RAMMER.halfLength);
  }

  gapTo(rammer: Rammer, from: Point): number {
    return box.gapTo(rammer, from, RAMMER.halfWidth, RAMMER.halfLength);
  }

  /** Aims at wherever the car is now and never adjusts. */
  spawn(health: number): void {
    const id = this.ctx.nextId();
    const x = this.car.x;
    this.list.push({
      id,
      x,
      z: SIGHT + RAMMER.halfLength,
      prevX: x,
      prevZ: SIGHT + RAMMER.halfLength,
      health,
      maxHealth: health,
      warnMs: RAMMER.warnMs,
      status: newStatus(),
      hasHit: false,
    });
    this.ctx.emit({ type: 'rammerWarning', id, x });
  }

  damage(rammer: Rammer, amount: number, source: DamageSource, x = rammer.x, z = rammer.z): void {
    const dealt = Math.min(amount, rammer.health);
    if (dealt <= 0) return;
    rammer.health -= dealt;
    this.ctx.recordDamage(source, dealt);
    this.ctx.emit({ type: 'damage', target: 'rammer', id: rammer.id, x, z, amount: dealt, source });
    if (rammer.health > 0) return;
    this.ctx.stats.rammersDestroyed += 1;
    this.car.repair(RAMMER.repair);
    this.ctx.emit({ type: 'rammerDestroyed', id: rammer.id, x: rammer.x, z: rammer.z });
    this.ctx.felled({ rank: 'vehicle', count: 1, x: rammer.x, z: rammer.z, last: true });
  }

  step(dtMs: number, roadSpeed: number): void {
    for (const rammer of this.list) {
      rammer.prevZ = rammer.z;
      const dt = (dtMs / 1000) * slowFactor(rammer.status);
      if (rammer.status.disarmedMs > 0) {
        rammer.z -= roadSpeed * dt;
      } else if (rammer.status.stunnedMs > 0) {
        // Stands still ahead of you, engine stalled.
      } else if (rammer.warnMs > 0) {
        rammer.warnMs -= dtMs;
        rammer.z = Math.max(RAMMER.holdZ, rammer.z - RAMMER.chargeSpeed * 0.5 * dt);
        if (rammer.warnMs <= 0) this.ctx.emit({ type: 'rammerCharging', id: rammer.id, x: rammer.x });
      } else {
        rammer.z -= RAMMER.chargeSpeed * dt;
        if (!rammer.hasHit) this.tryHit(rammer);
      }
    }
    removeWhere(this.list, (rammer) => rammer.health <= 0 || rammer.z < BEHIND);
  }

  private tryHit(rammer: Rammer): void {
    const front = Math.max(CAR_HALF_LENGTH, this.squad.radius * 0.7) + RAMMER.halfLength;
    if (Math.abs(rammer.z) > front) return;
    const dx = Math.abs(rammer.x - this.car.x);
    const hitsCar = dx < RAMMER.halfWidth + this.car.halfWidth;
    const hitsSquad = dx < RAMMER.halfWidth + this.squad.radius * 0.85;
    if (!hitsCar && !hitsSquad) return;
    rammer.hasHit = true;
    if (this.ramming.hit({ group: this, body: rammer })) return;
    const landed = this.soldiers.smash({
      cause: 'rammer',
      soldiers: RAMMER.soldiersCrushed,
      carDamage: hitsCar ? RAMMER.carDamage : 0,
      x: rammer.x,
      z: 0,
    });
    if (landed) this.ctx.emit({ type: 'rammerHit', id: rammer.id, x: rammer.x, z: rammer.z });
  }
}
