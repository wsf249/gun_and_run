import { CRATE } from '../content/combat';
import { BEHIND, CAR_HALF_LENGTH, CAR_HALF_WIDTH, type Body } from '../geometry';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { removeWhere } from './Gates';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';

export interface Crate extends Body {
  health: number;
  readonly maxHealth: number;
  /** 0 is whole; each stage shows more cracks. */
  stage: number;
}

export class Crates {
  readonly list: Crate[] = [];

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
    private readonly onBroken: () => void,
  ) {}

  spawn(x: number, z: number, health: number): void {
    const id = this.ctx.nextId();
    this.list.push({ id, x, z, prevX: x, prevZ: z, health, maxHealth: health, stage: 0 });
  }

  damage(crate: Crate, amount: number, source: DamageSource, x = crate.x, z = crate.z): void {
    const dealt = Math.min(amount, crate.health);
    if (dealt <= 0) return;
    crate.health -= dealt;
    this.ctx.recordDamage(source, dealt);
    this.ctx.emit({ type: 'damage', target: 'crate', id: crate.id, x, z, amount: dealt, source });
    if (crate.health <= 0) {
      this.ctx.stats.cratesBroken += 1;
      this.ctx.emit({ type: 'crateBroken', id: crate.id, x: crate.x, z: crate.z });
      this.onBroken();
      return;
    }
    const left = crate.health / crate.maxHealth;
    const stage = CRATE.crackAt.filter((fraction) => left <= fraction).length;
    if (stage > crate.stage) {
      crate.stage = stage;
      this.ctx.emit({ type: 'crateCracked', id: crate.id, stage });
    }
  }

  step(dtMs: number, roadSpeed: number): void {
    for (const crate of this.list) {
      crate.prevZ = crate.z;
      crate.z -= (roadSpeed * dtMs) / 1000;
      if (crate.health > 0 && this.hitsSquad(crate)) this.crash(crate);
    }
    removeWhere(this.list, (crate) => crate.health <= 0 || crate.z < BEHIND);
  }

  /** A bigger squad is wider, so it clips crates a small one would slip past. */
  private hitsSquad(crate: Crate): boolean {
    const halfWidth = Math.max(CAR_HALF_WIDTH, this.squad.radius * 0.85);
    const front = Math.max(CAR_HALF_LENGTH, this.squad.radius * 0.6);
    return (
      Math.abs(crate.x - this.car.x) < halfWidth + CRATE.halfWidth &&
      crate.z < front + CRATE.halfLength &&
      crate.z > -front
    );
  }

  private crash(crate: Crate): void {
    const lost = this.soldiers.lose(CRATE.soldierCost, 'crate', crate.x, crate.z);
    if (lost === 0) this.soldiers.hitCar(CRATE.carDamage);
    crate.health = 0;
    this.ctx.emit({ type: 'crateCrashed', id: crate.id, x: crate.x, z: crate.z });
  }
}
