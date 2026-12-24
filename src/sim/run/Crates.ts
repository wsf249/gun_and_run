import { CRATE } from '../content/combat';
import { BEHIND, type Point } from '../geometry';
import type { DamageSource } from './events';
import type { Formation } from './Formation';
import { removeWhere } from './Gates';
import type { Ramming } from './Ramming';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';
import { box, newStatus, type Target, type TargetGroup, type TargetRank } from './Targets';

export interface Crate extends Target {
  /** 0 is whole; each stage shows more cracks. */
  stage: number;
}

export class Crates implements TargetGroup<Crate> {
  readonly kind = 'crate';
  readonly list: Crate[] = [];

  constructor(
    private readonly ctx: RunContext,
    private readonly formation: Formation,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
    private readonly ramming: Ramming,
    private readonly onBroken: () => void,
  ) {}

  spawn(x: number, z: number, health: number): void {
    const id = this.ctx.nextId();
    this.list.push({ id, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(), stage: 0 });
  }

  rankOf(): TargetRank {
    return 'object';
  }

  halfDepthAt(crate: Crate, x: number): number {
    return box.halfDepthAt(crate, x, CRATE.halfWidth, CRATE.halfLength);
  }

  gapTo(crate: Crate, from: Point): number {
    return box.gapTo(crate, from, CRATE.halfWidth, CRATE.halfLength);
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
      this.ctx.felled({ rank: 'object', count: 1, x: crate.x, z: crate.z, last: true });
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
      const { halfWidth, halfLength } = CRATE;
      if (crate.health > 0 && this.formation.touches(crate.x, crate.z, halfWidth, halfLength)) this.crash(crate);
    }
    removeWhere(this.list, (crate) => crate.health <= 0 || crate.z < BEHIND);
  }

  private crash(crate: Crate): void {
    if (this.ramming.hit({ group: this, body: crate })) return;
    this.soldiers.smash({
      cause: 'crate',
      soldiers: CRATE.soldierCost,
      carDamage: this.squad.soldiers === 0 ? CRATE.carDamage : 0,
      x: crate.x,
      z: crate.z,
    });
    if (crate.health <= 0) return;
    crate.health = 0;
    this.ctx.emit({ type: 'crateCrashed', id: crate.id, x: crate.x, z: crate.z });
  }
}
