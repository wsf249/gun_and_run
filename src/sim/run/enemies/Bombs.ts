import { BOMB } from '../../content/enemies';
import type { Point } from '../../geometry';
import type { DamageSource } from '../events';
import { removeWhere } from '../Gates';
import { box, newStatus, slowFactor, type Target, type TargetGroup, type TargetRank } from '../Targets';
import type { EnemyWorld } from './EnemyWorld';

/** `x`, `z` are where it is above the road; the marker shows `toX`, where it comes down. */
export interface Bomb extends Target {
  readonly fromX: number;
  readonly fromZ: number;
  readonly toX: number;
  readonly flightMs: number;
  leftMs: number;
}

/** Bombs in the air. Each marks its spot from the moment it is thrown. */
export class Bombs implements TargetGroup<Bomb> {
  readonly kind = 'bomb';
  readonly list: Bomb[] = [];

  constructor(private readonly world: EnemyWorld) {}

  rankOf(): TargetRank {
    return 'missile';
  }

  halfDepthAt(bomb: Bomb, x: number): number {
    return box.halfDepthAt(bomb, x, BOMB.halfSize, BOMB.halfSize);
  }

  gapTo(bomb: Bomb, from: Point): number {
    return box.gapTo(bomb, from, BOMB.halfSize, BOMB.halfSize);
  }

  throw(from: Point, toX: number, flightMs: number = BOMB.flightMs): void {
    const { ctx } = this.world;
    const id = ctx.nextId();
    this.list.push({
      id, x: from.x, z: from.z, prevX: from.x, prevZ: from.z, health: BOMB.health, maxHealth: BOMB.health,
      status: newStatus(), fromX: from.x, fromZ: from.z, toX, flightMs, leftMs: flightMs,
    });
    ctx.emit({ type: 'bombThrown', id, x: from.x, z: from.z });
  }

  damage(bomb: Bomb, amount: number, source: DamageSource): void {
    const dealt = Math.min(amount, bomb.health);
    if (dealt <= 0) return;
    const { ctx } = this.world;
    bomb.health -= dealt;
    ctx.recordDamage(source, dealt);
    if (bomb.health > 0) return;
    ctx.emit({ type: 'bombShotDown', x: bomb.x, z: bomb.z });
    ctx.felled({ rank: 'missile', count: 1, x: bomb.x, z: bomb.z, last: true });
  }

  step(dtMs: number): void {
    for (const bomb of this.list) {
      bomb.prevX = bomb.x;
      bomb.prevZ = bomb.z;
      bomb.leftMs -= dtMs * slowFactor(bomb.status);
      const flown = Math.min(1, 1 - bomb.leftMs / bomb.flightMs);
      bomb.x = bomb.fromX + (bomb.toX - bomb.fromX) * flown;
      bomb.z = bomb.fromZ * (1 - flown);
      if (bomb.leftMs <= 0 && bomb.health > 0) this.land(bomb);
    }
    removeWhere(this.list, (bomb) => bomb.health <= 0 || bomb.leftMs <= 0);
  }

  clear(): void {
    this.list.length = 0;
  }

  private land(bomb: Bomb): void {
    const { ctx, soldiers } = this.world;
    const { radius, soldiers: most, carDamage } = BOMB;
    ctx.emit({ type: 'bombLanded', x: bomb.toX, z: 0, radius });
    soldiers.sweep({ cause: 'bomb', left: bomb.toX - radius, right: bomb.toX + radius, z: 0, most, carDamage });
  }
}
