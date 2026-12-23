import { CAR_HALF_LENGTH, type Point } from '../geometry';
import type { FinaleTuning } from '../modes/types';
import type { Car } from './Car';
import type { DamageSource } from './events';
import type { Guard } from './Guard';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import { newStatus, type Target, type TargetGroup, type TargetRank } from './Targets';

export interface Barricade extends Target {
  readonly index: number;
  /** Soldiers it takes to break through, before shooting weakens it. */
  readonly startCost: number;
}

const HALF_DEPTH = 12;

export type ChargeResult = 'charging' | 'held' | 'allBroken';

/**
 * The finale. Each line takes soldiers equal to the number on it; once they run out the car rams
 * on with its remaining health, and the run stops at the first line neither can pay for.
 */
export class Barricades implements TargetGroup<Barricade> {
  readonly kind = 'barricade';
  readonly list: Barricade[] = [];
  broken = 0;
  /** How much of the line that held was paid, 0–1. Splits otherwise equal scores. */
  partial = 0;
  private result: ChargeResult = 'charging';

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly soldiers: Soldiers,
    private readonly powers: PowerBook,
    private readonly guard: Guard,
    private readonly tuning: FinaleTuning,
  ) {}

  spawn(firstZ: number): void {
    const { lines, spacing, firstCost, costStep, healthPerCost } = this.tuning;
    for (let index = 0; index < lines; index++) {
      const startCost = firstCost + index * costStep;
      const z = firstZ + index * spacing;
      const health = startCost * healthPerCost;
      this.list.push({
        id: this.ctx.nextId(),
        x: 0,
        z,
        prevX: 0,
        prevZ: z,
        index,
        health,
        maxHealth: health,
        status: newStatus(),
        startCost,
      });
    }
  }

  rankOf(): TargetRank {
    return 'object';
  }

  halfDepthAt(line: Barricade): number {
    return this.stopsBullets(line) ? HALF_DEPTH : 0;
  }

  gapTo(line: Barricade, from: Point): number {
    return Math.abs(from.z - line.z) - HALF_DEPTH;
  }

  costOf(line: Barricade): number {
    return Math.ceil(line.health / this.tuning.healthPerCost - 1e-9);
  }

  damage(line: Barricade, amount: number, source: DamageSource, x = 0, z = line.z): void {
    const dealt = Math.min(amount, line.health - this.floorOf(line));
    if (dealt <= 0) return;
    line.health -= dealt;
    this.ctx.recordDamage(source, dealt);
    this.ctx.emit({ type: 'damage', target: 'barricade', id: line.id, x, z, amount: dealt, source });
  }

  stopsBullets(line: Barricade): boolean {
    return line.health > this.floorOf(line);
  }

  private floorOf(line: Barricade): number {
    const { healthPerCost, unshootableShare } = this.tuning;
    return Math.ceil(line.startCost * unshootableShare) * healthPerCost;
  }

  step(dtMs: number, roadSpeed: number): ChargeResult {
    if (this.list.length === 0) return this.result;
    for (const line of this.list) {
      line.prevZ = line.z;
      line.z -= (roadSpeed * dtMs) / 1000;
    }
    while (this.list.length > 0 && this.list[0]!.z <= CAR_HALF_LENGTH) {
      if (!this.crash(this.list[0]!)) {
        this.result = 'held';
        return this.result;
      }
      this.list.shift();
      this.broken += 1;
    }
    if (this.list.length === 0) this.result = 'allBroken';
    return this.result;
  }

  private crash(line: Barricade): boolean {
    const full = this.costOf(line);
    const rammed = Math.max(0, full - (this.powers.tier('ram_plate')?.wall ?? 0));
    const cost = rammed - this.guard.softens(rammed, this.car.x, line.z);
    const paid = this.soldiers.lose(cost, 'barricade', this.car.x, line.z);
    const ramHealth = (cost - paid) * this.tuning.ramHealthPerCost;
    if (ramHealth >= this.car.health + this.car.shield && !this.ctx.godMode && ramHealth > 0) {
      const byCar = (this.car.health + this.car.shield) / this.tuning.ramHealthPerCost;
      this.partial = Math.min(1, (paid + byCar) / cost);
      this.ctx.emit({ type: 'barricadeHeld', index: line.index, costLeft: cost - paid, x: this.car.x });
      return false;
    }
    this.soldiers.damageCar(ramHealth);
    this.ctx.emit({ type: 'barricadeBroken', index: line.index, cost, x: this.car.x });
    return true;
  }
}
