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
  /** Highest amount shooting can reach before the car's and powers' extras. */
  readonly cap: number;
  /** Where charging started, for the progress bar. */
  readonly start: number;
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

/** ×2 costs this many points' worth of damage to become ×3 with a level 3 jammer. */
const MULTIPLY_UPGRADE_POINTS = 9;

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

  /** 0–1 for gates that shooting can still change or has filled, null for the rest. */
  chargeOf(panel: GatePanel): number | null {
    if (panel.base.op !== 'add') return null;
    return (panel.base.amount - panel.start) / Math.max(1, this.capOf(panel) - panel.start);
  }

  /** Full and uncharged-type gates let bullets through. */
  stopsBullets(panel: GatePanel): boolean {
    if (panel.base.op === 'add') return panel.base.amount < this.capOf(panel);
    return (
      panel.base.op === 'times' &&
      panel.base.factor === 2 &&
      this.powers.tier('gate_jammer')?.chargesMultiply === true
    );
  }

  charge(pair: GatePair, side: GateSide, damage: number, source: DamageSource, x: number): void {
    const panel = pair[side];
    this.ctx.recordDamage(source, damage);
    this.ctx.emit({ type: 'damage', target: 'gate', id: pair.id, x, z: pair.z, amount: damage, source });
    const wasGood = isGoodGate(panel.base);
    panel.banked += damage * (this.powers.tier('gate_jammer')?.rate ?? 1);

    if (panel.base.op === 'times') {
      if (panel.banked < panel.costPerPoint * MULTIPLY_UPGRADE_POINTS) return;
      panel.base = { op: 'times', factor: 3 };
    } else if (panel.base.op === 'add') {
      const points = Math.floor(panel.banked / panel.costPerPoint);
      if (points === 0) return;
      panel.banked -= points * panel.costPerPoint;
      panel.base = { op: 'add', amount: Math.min(this.capOf(panel), panel.base.amount + points) };
    }
    const full = !this.stopsBullets(panel);
    if (full) panel.banked = 0;
    this.ctx.emit({
      type: 'gateCharged',
      id: pair.id,
      side,
      value: this.valueOf(panel),
      turnedGood: !wasGood && isGoodGate(panel.base),
      full,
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

  private capOf(panel: GatePanel): number {
    return panel.cap + (this.powers.tier('gate_jammer')?.extraCap ?? 0);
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
