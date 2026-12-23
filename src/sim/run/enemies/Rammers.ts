import { RAMMER } from '../../content/combat';
import { SIGHT } from '../../geometry';
import { newStatus, slowFactor, type Target } from '../Targets';
import { Vehicles } from './Vehicles';

export interface Rammer extends Target {
  warnMs: number;
  hasHit: boolean;
}

/** Marks the car's lane, then charges down it. Shoot it, or be somewhere else. */
export class Rammers extends Vehicles<Rammer> {
  readonly kind = 'rammer';
  protected readonly halfWidth = RAMMER.halfWidth;
  protected readonly halfLength = RAMMER.halfLength;
  protected override readonly repair = RAMMER.repair;

  /** Aims at wherever the car is now and never adjusts. */
  spawn(health: number): void {
    const { ctx, car } = this.world;
    const id = ctx.nextId();
    const { x } = car;
    const z = SIGHT + RAMMER.halfLength;
    this.list.push({ id, x, z, prevX: x, prevZ: z, health, maxHealth: health, warnMs: RAMMER.warnMs, status: newStatus(), hasHit: false });
    ctx.emit({ type: 'warning', by: this.kind, x });
  }

  protected move(rammer: Rammer, dtMs: number, roadSpeed: number): void {
    const { ctx, warnings } = this.world;
    if (this.drifts(rammer, dtMs, roadSpeed)) return;
    if (!rammer.hasHit && rammer.z > 0) {
      warnings.lane(rammer.id, rammer.x, RAMMER.halfWidth, rammer.z, 1 - Math.max(0, rammer.warnMs) / RAMMER.warnMs);
    }
    // Stunned, it stands still ahead of you with its engine stalled.
    if (rammer.status.stunnedMs > 0) return;
    const dt = (dtMs / 1000) * slowFactor(rammer.status);
    if (rammer.warnMs > 0) {
      rammer.warnMs -= dtMs;
      rammer.z = Math.max(RAMMER.holdZ, rammer.z - RAMMER.chargeSpeed * 0.5 * dt);
      if (rammer.warnMs <= 0) ctx.emit({ type: 'charging', by: this.kind, x: rammer.x });
      return;
    }
    rammer.z -= RAMMER.chargeSpeed * dt;
    if (!rammer.hasHit && rammer.health > 0) this.tryHit(rammer);
  }

  private tryHit(rammer: Rammer): void {
    const { formation, ramming, soldiers, ctx } = this.world;
    if (!formation.touches(rammer.x, rammer.z, RAMMER.halfWidth, RAMMER.halfLength)) return;
    rammer.hasHit = true;
    if (ramming.hit({ group: this, body: rammer })) return;
    const left = rammer.x - RAMMER.halfWidth;
    const right = rammer.x + RAMMER.halfWidth;
    const landed = soldiers.smash({
      cause: 'rammer',
      soldiers: RAMMER.soldiersCrushed,
      carDamage: formation.carBetween(left, right) ? RAMMER.carDamage : 0,
      x: rammer.x,
      z: 0,
    });
    if (landed) ctx.emit({ type: 'vehicleHit', kind: this.kind, id: rammer.id, x: rammer.x, z: rammer.z });
  }
}
