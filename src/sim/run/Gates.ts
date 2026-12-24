import { GATE } from '../content/combat';
import { BEHIND, type Body } from '../geometry';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { applyGate, isGoodGate, type GateValue } from './gateMath';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';

export type { GateValue } from './gateMath';
export type GateSide = 'left' | 'right';

export interface GatePanel {
  base: GateValue;
  /** What it said before anyone shot at it. */
  readonly start: number;
  /** Damage for the first point; each one after it costs more. */
  readonly costPerPoint: number;
  /** Damage towards the next point. */
  banked: number;
}

/** `x` is the line between the two gates: the middle of the road, unless they slide. */
export interface GatePair extends Body {
  /** 0–1: how far through its round a sliding pair is; null for one that stands still. */
  slide: number | null;
  readonly left: GatePanel;
  readonly right: GatePanel;
  taken: GateSide | null;
}

/** What a multiplier becomes when a level 3 jammer raises it. */
export const BETTER_FACTOR: Readonly<Record<number, number>> = { 1.5: 2, 2: 3 };

/** Damage to raise an add gate from what it says now by one more. */
export function pointCost({ start, costPerPoint }: Pick<GatePanel, 'start' | 'costPerPoint'>, amount: number): number {
  return costPerPoint * (1 + GATE.steeper * Math.max(0, amount - Math.max(0, start)));
}

export function otherSide(side: GateSide): GateSide {
  return side === 'left' ? 'right' : 'left';
}

/** The one rule: whichever side of the line the middle of the car is on when the gates reach it. */
export function gateSideAt(x: number, pair: { readonly x: number }): GateSide {
  return x < pair.x ? 'left' : 'right';
}

const slideX = (slide: number): number => Math.sin(slide * Math.PI * 2) * GATE.slideReach;

export class Gates {
  readonly list: GatePair[] = [];

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
    private readonly powers: PowerBook,
  ) {}

  /** `slide` sets a pair sliding from that point of its round. */
  spawn(z: number, left: GatePanel, right: GatePanel, slide: number | null = null): void {
    const x = slide === null ? 0 : slideX(slide);
    this.list.push({ id: this.ctx.nextId(), x, z, prevX: x, prevZ: z, slide, left, right, taken: null });
  }

  /** What driving through would do right now, extras included. This is the number on the gate. */
  valueOf(panel: GatePanel): GateValue {
    const { base } = panel;
    if (base.op !== 'add' || base.amount === 0) return base;
    if (base.amount > 0) return { op: 'add', amount: base.amount + this.ctx.car.addGateBonus };
    const cut = this.powers.tier('field_medic')?.gateCut ?? 0;
    return { op: 'add', amount: -Math.ceil(-base.amount * (1 - cut)) };
  }

  /** 0–1: how far shooting has come towards the next point; null for gates that shots can't change. */
  progressOf(panel: GatePanel): number | null {
    const cost = this.nextCost(panel);
    return cost === null ? null : panel.banked / cost;
  }

  /** Gates that shots can't change let them through. */
  stopsBullets(panel: GatePanel): boolean {
    return this.nextCost(panel) !== null;
  }

  private nextCost(panel: GatePanel): number | null {
    const { base } = panel;
    if (base.op === 'add') return pointCost(panel, base.amount);
    if (base.op !== 'times' || BETTER_FACTOR[base.factor] === undefined) return null;
    return this.powers.tier('gate_jammer')?.chargesMultiply === true ? panel.costPerPoint * GATE.multiplierPoints : null;
  }

  charge(pair: GatePair, side: GateSide, damage: number, source: DamageSource, x: number): void {
    const panel = pair[side];
    this.ctx.recordDamage(source, damage);
    this.ctx.emit({ type: 'damage', target: 'gate', id: pair.id, x, z: pair.z, amount: damage, source });
    const wasGood = isGoodGate(panel.base);
    panel.banked += damage * (this.powers.tier('gate_jammer')?.rate ?? 1);

    const before = panel.base;
    for (let cost = this.nextCost(panel); cost !== null && panel.banked >= cost; cost = this.nextCost(panel)) {
      panel.banked -= cost;
      const { base } = panel;
      if (base.op === 'add') panel.base = { op: 'add', amount: base.amount + 1 };
      else if (base.op === 'times') panel.base = { op: 'times', factor: BETTER_FACTOR[base.factor]! };
    }
    if (panel.base === before) return;
    this.ctx.emit({
      type: 'gateCharged',
      id: pair.id,
      side,
      value: this.valueOf(panel),
      turnedGood: !wasGood && isGoodGate(panel.base),
    });
  }

  step(dtMs: number, speed: number): void {
    for (const pair of this.list) {
      pair.prevX = pair.x;
      pair.prevZ = pair.z;
      if (pair.slide !== null && pair.taken === null) {
        pair.slide = (pair.slide + dtMs / GATE.slidePeriodMs) % 1;
        pair.x = slideX(pair.slide);
      }
      pair.z -= (speed * dtMs) / 1000;
      if (pair.taken === null && pair.z <= 0) this.pass(pair);
    }
    removeWhere(this.list, (pair) => pair.z < BEHIND);
  }

  private pass(pair: GatePair): void {
    const side = gateSideAt(this.car.x, pair);
    pair.taken = side;
    const value = this.valueOf(pair[side]);
    const before = this.squad.count;
    const result = applyGate(value, before);
    const after = Math.min(this.squad.cap, result);
    // Before the gain or loss itself, so listeners know what caused it.
    this.ctx.emit({
      type: 'gatePassed',
      id: pair.id,
      side,
      value,
      x: this.car.x,
      before,
      after,
      overflow: result - after,
    });
    if (result > before) this.soldiers.gain(result - before, 'gate');
    else if (result < before) this.soldiers.lose(before - result, 'gate', this.car.x, 0);
  }
}

/** Removes in place, so views holding the list keep seeing the current one. */
export function removeWhere<T>(list: T[], gone: (item: T) => boolean): void {
  for (let i = list.length - 1; i >= 0; i--) {
    if (gone(list[i]!)) list.splice(i, 1);
  }
}
