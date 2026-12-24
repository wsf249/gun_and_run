import type { Point } from '../../src/sim/geometry';
import type { DamageSource } from '../../src/sim/run/events';
import type { Run } from '../../src/sim/run/Run';
import { box, newStatus, type Target, type TargetGroup, type TargetRank } from '../../src/sim/run/Targets';

export interface TestTarget extends Target {
  readonly rank: TargetRank;
}

/** Stand-ins for elites, bombs and other things that later modes bring: they only stand there. */
export class TestTargets implements TargetGroup<TestTarget> {
  readonly kind = 'rammer';
  readonly list: TestTarget[] = [];
  readonly taken: { source: DamageSource; amount: number }[] = [];

  constructor(private readonly run: Run) {
    run.combat.add(this);
  }

  put(rank: TargetRank, x: number, z: number, health = 1e6): TestTarget {
    const id = this.run.ctx.nextId();
    const target = { id, rank, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus() };
    this.list.push(target);
    return target;
  }

  rankOf(target: TestTarget): TargetRank {
    return target.rank;
  }

  halfDepthAt(target: TestTarget, x: number): number {
    return box.halfDepthAt(target, x, 40, 40);
  }

  gapTo(target: TestTarget, from: Point): number {
    return box.gapTo(target, from, 40, 40);
  }

  damage(target: TestTarget, amount: number, source: DamageSource): void {
    const dealt = Math.min(amount, target.health);
    target.health -= dealt;
    this.taken.push({ source, amount: dealt });
    this.run.ctx.recordDamage(source, dealt);
    if (target.health > 0) return;
    this.run.ctx.felled({ rank: target.rank, count: 1, x: target.x, z: target.z, last: true });
  }
}
