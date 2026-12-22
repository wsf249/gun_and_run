import { RAMMER } from '../content/combat';
import { BEHIND, CAR_HALF_LENGTH, CAR_HALF_WIDTH, SIGHT, type Body } from '../geometry';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { removeWhere } from './Gates';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';

export interface Rammer extends Body {
  health: number;
  readonly maxHealth: number;
  warnMs: number;
  stunnedMs: number;
  hasHit: boolean;
}

/** Marks the car's lane, then charges down it. Shoot it, or be somewhere else. */
export class Rammers {
  readonly list: Rammer[] = [];
  private destroyedListener: () => void = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
  ) {}

  onDestroyed(listener: () => void): void {
    this.destroyedListener = listener;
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
      stunnedMs: 0,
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
    this.destroyedListener();
  }

  stun(rammer: Rammer, ms: number): void {
    rammer.stunnedMs = Math.max(rammer.stunnedMs, ms);
  }

  step(dtMs: number): void {
    const dt = dtMs / 1000;
    for (const rammer of this.list) {
      rammer.prevZ = rammer.z;
      if (rammer.stunnedMs > 0) {
        rammer.stunnedMs -= dtMs;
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
    const hitsCar = dx < RAMMER.halfWidth + CAR_HALF_WIDTH;
    const hitsSquad = dx < RAMMER.halfWidth + this.squad.radius * 0.85;
    if (!hitsCar && !hitsSquad) return;
    rammer.hasHit = true;
    this.soldiers.lose(RAMMER.soldiersCrushed, 'rammer', rammer.x, 0);
    if (hitsCar) this.soldiers.hitCar(RAMMER.carDamage);
    this.ctx.emit({ type: 'rammerHit', id: rammer.id, x: rammer.x, z: rammer.z });
  }
}
