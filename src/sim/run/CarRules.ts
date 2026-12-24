import type { CarRuleDefinition } from '../content/cars';
import { CAR_HALF_LENGTH, clamp } from '../geometry';
import type { Car } from './Car';
import type { Combat } from './Combat';
import type { Pack } from './Packs';
import type { Felled, RunContext } from './RunContext';
import type { Squad } from './Squad';

/** A car's special rule. Its gun reads the multipliers, the view reads `level` and `steps`. */
export interface CarRule {
  readonly fireRate: number;
  readonly damage: number;
  /** 0–1, for the gauge at the car. */
  readonly level: number;
  /** How many marks the gauge has, or 0 for a smooth one. */
  readonly steps: number;
  step(dtMs: number): void;
  /** Something hit the car or the squad. */
  hurt(): void;
}

export interface CarRuleParts {
  readonly ctx: RunContext;
  readonly car: Car;
  readonly squad: Squad;
  readonly combat: Combat;
}

/** Keeps rounding from calling the exact edge of the lane outside. */
const EPSILON = 1e-6;
const PLAIN: CarRule = { fireRate: 1, damage: 1, level: 0, steps: 0, step: () => {}, hurt: () => {} };

export function createCarRule(rule: CarRuleDefinition, parts: CarRuleParts): CarRule {
  switch (rule.kind) {
    case 'none':
      return PLAIN;
    case 'closeCalls':
      return new CloseCalls(rule, parts);
    case 'spin':
      return new Spin(rule, parts.car);
    case 'cells':
      return new Cells(rule, parts.squad);
  }
}

type RuleOf<K extends CarRuleDefinition['kind']> = Extract<CarRuleDefinition, { kind: K }>;

/** Skitter: brave driving pays. */
class CloseCalls implements CarRule {
  readonly fireRate = 1;
  private count = 0;
  /** Smallest gap so far to each thing beside the car. */
  private readonly passing = new Map<number, number>();

  constructor(
    private readonly rule: RuleOf<'closeCalls'>,
    private readonly parts: CarRuleParts,
  ) {
    parts.ctx.onFelled((felled) => this.felled(felled));
  }

  get steps(): number {
    return this.rule.max;
  }

  get level(): number {
    return this.count / this.rule.max;
  }

  get damage(): number {
    return 1 + this.count * this.rule.step;
  }

  step(): void {
    const { car, squad, combat } = this.parts;
    const edge = Math.max(car.halfWidth, squad.radius * 0.85);
    const here = { x: car.x, z: 0 };
    const beside = combat.within(here, edge + this.rule.gap);
    for (const { group, body } of beside) {
      // Raiders who run on past a clash are no close call.
      const ranPast = group.kind === 'pack' && (body as Pack).stance === 'passing';
      if (body.z > CAR_HALF_LENGTH || group.kind === 'barricade' || ranPast) continue;
      const gap = group.gapTo(body, here) - edge;
      this.passing.set(body.id, Math.min(gap, this.passing.get(body.id) ?? Infinity));
    }
    for (const [id, gap] of this.passing) {
      if (beside.some(({ body }) => body.id === id)) continue;
      this.passing.delete(id);
      if (gap > 0) this.add(car.x, 0);
    }
  }

  hurt(): void {
    this.passing.clear();
    if (this.count === 0) return;
    this.parts.ctx.emit({ type: 'closeCallsLost', level: this.count });
    this.count = 0;
  }

  private felled({ x, z, last }: Felled): void {
    if (last && z > CAR_HALF_LENGTH && Math.hypot(x - this.parts.car.x, z) < this.rule.killRange) this.add(x, z);
  }

  private add(x: number, z: number): void {
    if (this.count >= this.rule.max) return;
    this.count += 1;
    this.parts.ctx.emit({ type: 'closeCall', level: this.count, x, z });
  }
}

/** Longhorn: hold your ground. */
class Spin implements CarRule {
  readonly damage = 1;
  readonly steps = 0;
  level = 0;
  private lane: number;

  constructor(
    private readonly rule: RuleOf<'spin'>,
    private readonly car: Car,
  ) {
    this.lane = car.x;
  }

  get fireRate(): number {
    return this.rule.idleRate + (1 - this.rule.idleRate) * this.level;
  }

  step(dtMs: number): void {
    const { lane, followSpeed, upMs, downMs } = this.rule;
    const holding = Math.abs(this.car.x - this.lane) <= lane + EPSILON;
    const follow = (followSpeed * dtMs) / 1000;
    this.level = clamp(this.level + (holding ? dtMs / upMs : -dtMs / downMs), 0, 1);
    // Leaving the lane drags it along, so stopping anywhere starts the spin again at once.
    if (holding) this.lane += clamp(this.car.x - this.lane, -follow, follow);
    else this.lane = this.car.x - Math.sign(this.car.x - this.lane) * lane;
  }

  hurt(): void {}
}

/** Nomad: the number at the car is what its gun is loaded with. */
class Cells implements CarRule {
  readonly fireRate = 1;
  readonly level = 0;
  readonly steps = 0;

  constructor(
    private readonly rule: RuleOf<'cells'>,
    private readonly squad: Squad,
  ) {}

  get damage(): number {
    return 1 + this.squad.count * this.rule.perCell;
  }

  step(): void {}
  hurt(): void {}
}
