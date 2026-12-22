import { getPattern, type GatePairKind, type PatternExtra, type PatternId } from '../content/patterns';
import { SIGHT, clamp } from '../geometry';
import { sampleCurve, type Beat } from '../modes/types';
import type { Rng } from '../rng';
import type { Crates } from './Crates';
import type { GatePanel, GateSide, Gates } from './Gates';
import { otherSide } from './Gates';
import type { GateValue } from './gateMath';
import type { Packs } from './Packs';
import type { Rammers } from './Rammers';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';

/** Where guards and crates stand: the middle of a half of the road. */
const SIDE_X = 165;

interface Due {
  readonly atMs: number;
  spawn(): void;
}

export interface Stage {
  readonly gates: Gates;
  readonly packs: Packs;
  readonly crates: Crates;
  readonly rammers: Rammers;
  readonly squad: Squad;
}

/** Turns the mode's beats into gates, packs, crates and vehicles at the edge of sight. */
export class Director {
  private readonly beats: Beat[];
  private readonly due: Due[] = [];
  private readonly travelMs: number;
  private lastPattern: PatternId | null = null;
  private multipliesUsed = 0;

  constructor(
    private readonly ctx: RunContext,
    private readonly rng: Rng,
    private readonly stage: Stage,
  ) {
    this.travelMs = (SIGHT / ctx.mode.roadSpeed) * 1000;
    // A run that starts late skips moments already too close to appear properly.
    this.beats = ctx.mode.beats.filter((beat) => beat.atMs >= ctx.clock.nowMs + MIN_NOTICE_MS);
  }

  step(): void {
    const now = this.ctx.clock.nowMs;
    // Extras can stand up to MAX_LEAD_MS ahead of their gate, so a beat is prepared that early.
    while (this.beats.length > 0 && this.beats[0]!.atMs - this.travelMs - MAX_LEAD_MS <= now) {
      this.prepare(this.beats.shift()!);
    }
    for (let i = 0; i < this.due.length; ) {
      if (this.due[i]!.atMs <= now) this.due.splice(i, 1)[0]!.spawn();
      else i += 1;
    }
  }

  private prepare(beat: Beat): void {
    const fresh = beat.deck.filter((id) => id !== this.lastPattern);
    const id = this.rng.pick(fresh.length > 0 ? fresh : beat.deck);
    this.lastPattern = id;
    const pattern = getPattern(id);
    const best: GateSide = this.rng.chance(0.5) ? 'left' : 'right';
    for (const extra of pattern.extras) this.place(extra, best, beat.atMs);
    this.at(beat.atMs, (z) => this.spawnGates(pattern.gates, best, beat.atMs, z));
  }

  /** Runs `spawn` with the distance that makes a road-speed object arrive at `arriveMs`. */
  private at(arriveMs: number, spawn: (z: number) => void): void {
    this.due.push({
      atMs: arriveMs - this.travelMs,
      spawn: () => spawn(((arriveMs - this.ctx.clock.nowMs) / 1000) * this.ctx.mode.roadSpeed),
    });
  }

  private place(extra: PatternExtra, best: GateSide, gateMs: number): void {
    const { mode } = this.ctx;
    const arriveMs = gateMs - extra.leadMs;
    if (extra.kind === 'rammer') {
      const health = Math.round(sampleCurve(mode.rammerHealth, gateMs));
      this.due.push({ atMs: arriveMs - RAMMER_NOTICE_MS, spawn: () => this.stage.rammers.spawn(health) });
      return;
    }
    const side = extra.side === 'other' ? otherSide(best) : best;
    const x = extra.side === 'middle' ? 0 : side === 'left' ? -SIDE_X : SIDE_X;
    if (extra.kind === 'crate') {
      const health = Math.round(sampleCurve(mode.crateHealth, gateMs));
      this.at(arriveMs, (z) => this.stage.crates.spawn(x, z, health));
    } else {
      const size = sampleCurve(mode.packSize, gateMs) * extra.size * this.rng.float(0.9, 1.1);
      this.at(arriveMs, (z) => {
        const lean = clamp(Math.sqrt(1 / this.behind(gateMs)), ...mode.packLean);
        this.stage.packs.spawn(x, z, Math.max(3, Math.round(size * lean)));
      });
    }
  }

  private spawnGates(kind: GatePairKind, best: GateSide, atMs: number, z: number): void {
    const [good, bad] = this.choosePair(kind, atMs);
    const panels = best === 'left' ? [good, bad] : [bad, good];
    this.stage.gates.spawn(z, this.panel(panels[0]!, atMs), this.panel(panels[1]!, atMs));
  }

  /** Better gate first. */
  private choosePair(kind: GatePairKind, atMs: number): readonly [GateValue, GateValue] {
    const { gates } = this.ctx.mode;
    const squad = this.stage.squad.count;
    const add = this.addAmount(atMs);
    const big = plus(add);
    const small = plus(Math.max(1, Math.round(add * gates.lesserAdd)));
    const subtract = Math.max(1, Math.round(sampleCurve(gates.subtract, atMs) * this.rng.float(0.8, 1.2)));

    if (squad < gates.mercySquad && (kind === 'twoSubtracts' || kind === 'divideOrSubtract')) {
      return [big, small];
    }
    switch (kind) {
      case 'twoAdds':
        return [big, small];
      case 'addOrSubtract':
        return [big, plus(-subtract)];
      case 'twoSubtracts':
        return [plus(-Math.ceil(subtract / 2)), plus(-subtract)];
      case 'divideOrSubtract':
        return [plus(-subtract), { op: 'divide', by: 2 }];
      case 'multiplyOrAdd':
        if (squad > gates.multiplyMaxSquad || this.multipliesUsed >= gates.multipliesPerRun) {
          return [plus(Math.round(add * 1.5)), small];
        }
        this.multipliesUsed += 1;
        return [{ op: 'times', factor: 2 }, big];
      case 'finalMultiply':
        return [{ op: 'times', factor: 2 }, big];
    }
  }

  /** The budget: richer when the squad is behind where it should be, leaner when ahead. */
  private addAmount(atMs: number): number {
    const { gates } = this.ctx.mode;
    const lean = clamp(Math.pow(this.behind(atMs), 0.75), ...gates.budgetRange);
    const amount = sampleCurve(gates.add, atMs) * lean * this.rng.float(0.85, 1.15);
    return Math.max(2, Math.round(amount));
  }

  /** Above 1 when the squad is smaller than the mode intends by now. */
  private behind(atMs: number): number {
    return sampleCurve(this.ctx.mode.gates.intendedSquad, atMs) / Math.max(1, this.stage.squad.count);
  }

  private panel(base: GateValue, atMs: number): GatePanel {
    const { gates } = this.ctx.mode;
    const start = base.op === 'add' ? base.amount : 0;
    return {
      base,
      start,
      cap: start < 0 ? -start : start + gates.addCharge,
      costPerPoint: sampleCurve(gates.costPerPoint, atMs),
      banked: 0,
    };
  }
}

const MAX_LEAD_MS = 2600;
const MIN_NOTICE_MS = 2500;
/** From the warning until the rammer reaches the squad. */
const RAMMER_NOTICE_MS = 2600;

function plus(amount: number): GateValue {
  return { op: 'add', amount };
}
