import { CAR_HALF_LENGTH, clamp, type Point } from '../geometry';
import type { FinaleTuning } from '../modes/types';
import type { Rng } from '../rng';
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
  /** Middle of the cracked stretch that a well-aimed car goes through for less. */
  readonly weakX: number;
}

const HALF_DEPTH = 12;

export type ChargeResult = 'charging' | 'held' | 'allBroken';

/**
 * The finale. Each line takes soldiers equal to the number on it; once they run out the car rams
 * on with its remaining health, and the run stops at the first line neither can pay for. Every line
 * has a weak spot, one steer away from the last, so the thumb still decides how far the charge gets.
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
    private readonly rng: Rng,
  ) {}

  spawn(firstZ: number): void {
    const { lines, spacing, firstCost, costStep, healthPerCost, weakSpot } = this.tuning;
    let weakX = this.rng.float(-weakSpot.reach, weakSpot.reach);
    for (let index = 0; index < lines; index++) {
      if (index > 0) weakX = this.nextWeakSpot(weakX);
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
        weakX,
      });
    }
  }

  /** Always to the side, never further than there is time for, and back again at the edge. */
  private nextWeakSpot(from: number): number {
    const { reach, step } = this.tuning.weakSpot;
    const move = this.rng.float(step[0], step[1]) * (this.rng.chance(0.5) ? 1 : -1);
    const next = from + move;
    return clamp(Math.abs(next) > reach ? from - move : next, -reach, reach);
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

  /** What breaking through costs from here. This is the number on the line. */
  costOf(line: Barricade, x = this.car.x): number {
    const full = Math.ceil(line.health / this.tuning.healthPerCost - 1e-9);
    return this.isWeakAt(line, x) ? Math.ceil(full * this.tuning.weakSpot.share) : full;
  }

  /** Like at a gate, only the middle of the car counts. */
  isWeakAt(line: Barricade, x = this.car.x): boolean {
    return Math.abs(x - line.weakX) <= this.tuning.weakSpot.halfWidth;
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
    this.soldiers.damageCar(ramHealth, 'barricade');
    this.ctx.emit({ type: 'barricadeBroken', index: line.index, cost, x: this.car.x, weak: this.isWeakAt(line) });
    return true;
  }
}
