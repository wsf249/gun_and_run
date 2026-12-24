import { CALM_MS, DRUM_TRUCK, MOST_VEHICLES } from '../content/enemies';
import { getPattern, type GatePairKind, type PatternExtra, type PatternId } from '../content/patterns';
import { SIGHT, clamp } from '../geometry';
import { sampleCurve, type Beat, type BeatStream, type Meeting } from '../modes/types';
import type { Rng } from '../rng';
import type { Crates } from './Crates';
import { DeckBag } from './DeckBag';
import type { Bombers } from './enemies/Bombers';
import type { ChainPairs } from './enemies/ChainPairs';
import type { DrumTrucks } from './enemies/DrumTrucks';
import type { Hazards } from './enemies/Hazards';
import type { Rammers } from './enemies/Rammers';
import type { ShieldTrucks } from './enemies/ShieldTrucks';
import { otherSide, type GatePanel, type GateSide, type Gates } from './Gates';
import { applyGate, isGoodGate, type GateValue } from './gateMath';
import type { Packs } from './Packs';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';

/** Where guards and crates stand: the middle of a half of the road. */
const SIDE_X = 165;
/** A row of mines, and how close to the free side one may lie. */
const MINES_X = [-275, -165, -55, 55, 165, 275] as const;
const MINES_FREE = 140;
/** Gaps are narrower than a half, so they needn't be in its middle. */
const GAP_X = 175;

interface Due {
  readonly atMs: number;
  spawn(): void;
}

export interface Stage {
  readonly gates: Gates;
  readonly packs: Packs;
  readonly crates: Crates;
  /** Soldiers bought for this run: the road never holds them against the player with leaner gates and bigger packs. */
  readonly paidFor: number;
  readonly rammers: Rammers;
  readonly shieldTrucks: ShieldTrucks;
  readonly chainPairs: ChainPairs;
  readonly bombers: Bombers;
  readonly drumTrucks: DrumTrucks;
  readonly hazards: Hazards;
  readonly squad: Squad;
}

/** Turns the mode's beats into gates, packs, crates and vehicles at the edge of sight. */
export class Director {
  private readonly script: Beat[];
  private readonly due: Due[] = [];
  private readonly travelMs: number;
  private readonly bag: DeckBag;
  private readonly crateBag: DeckBag;
  private lastPattern: PatternId | null = null;
  private lastBeatMs = Infinity;
  private multipliesUsed = 0;
  /** When the next beat of the stream arrives. */
  private streamMs: number;
  private crateMs: number;
  private meetingIndex = 0;

  constructor(
    private readonly ctx: RunContext,
    private readonly rng: Rng,
    private readonly stage: Stage,
  ) {
    const { mode, roadMs } = ctx;
    this.travelMs = (SIGHT / mode.roadSpeed) * 1000;
    this.bag = new DeckBag(rng);
    this.crateBag = new DeckBag(rng);
    // A run that starts late skips moments already too close to appear properly.
    const soonest = roadMs + MIN_NOTICE_MS;
    this.script = mode.beats.filter((beat) => beat.atMs >= soonest);
    this.streamMs = Math.max(mode.stream?.fromMs ?? 0, roadMs > 0 ? soonest : 0);
    this.crateMs = mode.stream?.firstCrateMs ?? 0;
    while (roadMs > 0 && this.crateMs < soonest) this.crateMs += Math.max(1, mode.stream?.crateEveryMs ?? Infinity);
    for (let next = this.nextMeeting; next !== null && next.atMs < roadMs; next = this.nextMeeting) this.meetingIndex += 1;
  }

  step(): void {
    const now = this.ctx.roadMs;
    // Extras can stand up to MAX_LEAD_MS ahead of their gate, so a beat is prepared that early.
    const horizon = now + this.travelMs + MAX_LEAD_MS;
    while (this.script.length > 0 && this.script[0]!.atMs <= horizon) this.prepare(this.script.shift()!);
    this.dealStream(horizon);
    for (let i = 0; i < this.due.length; ) {
      if (this.due[i]!.atMs <= now) this.due.splice(i, 1)[0]!.spawn();
      else i += 1;
    }
  }

  /** The elite whose time has come, once. */
  takeMeeting(): Meeting | null {
    const next = this.nextMeeting;
    if (next === null || next.atMs > this.ctx.roadMs) return null;
    this.meetingIndex += 1;
    return next;
  }

  get nextMeeting(): Meeting | null {
    const { meetings, rota } = this.ctx.mode;
    const n = this.meetingIndex;
    if (rota === null) return meetings[n] ?? null;
    const id = rota.order[n % rota.order.length]!;
    return {
      id,
      atMs: (n + 1) * rota.everyMs,
      health: rota.first[id] * Math.pow(rota.growth, n),
      tempo: Math.min(rota.mostTempo, 1 + n * rota.tempoStep),
    };
  }

  /** A pack for right now: the mode's size at this time, leaning towards what the squad can take. */
  packSize(share: number): number {
    const now = this.ctx.roadMs;
    return this.leanPack(sampleCurve(this.ctx.mode.packSize, now) * share, now);
  }

  /** Two gates with soldiers for the final boss's breathers. */
  offerGates(): void {
    const now = this.ctx.roadMs;
    this.spawnGates('twoAdds', this.rng.chance(0.5) ? 'left' : 'right', now, SIGHT, false);
  }

  private dealStream(horizon: number): void {
    const { stream } = this.ctx.mode;
    if (stream === null) return;
    while (this.streamMs <= horizon) {
      const atMs = this.streamMs;
      const meeting = this.nextMeeting;
      if (meeting !== null && atMs > meeting.atMs - CLEAR_BEFORE_MS) {
        // Nothing may still be on its way when the elite comes, nor reach you right after it.
        const resumeMs = meeting.atMs + this.travelMs + CALM_MS - CALM_OVERLAP_MS;
        if (atMs < resumeMs) {
          this.fillUpTo(meeting.atMs - CLEAR_BEFORE_MS);
          this.streamMs = resumeMs;
          continue;
        }
      }
      this.streamMs += sampleCurve(stream.everyMs, atMs);
      if (atMs >= this.crateMs) {
        this.crateMs = Math.max(this.crateMs + stream.crateEveryMs, atMs + stream.crateEveryMs * 0.6);
        this.placePattern(this.crateBag.draw(deckAt(stream.crateDecks, atMs)), atMs);
        continue;
      }
      this.placePattern(this.bag.draw(deckAt(stream.decks, atMs)), atMs);
    }
  }

  /** One more plain gate pair where the road would lie empty for long before an elite. */
  private fillUpTo(latestMs: number): void {
    if (latestMs - this.lastBeatMs < WORTH_FILLING_MS) return;
    this.prepare({ atMs: Math.min(latestMs, this.lastBeatMs + sampleCurve(this.ctx.mode.stream!.everyMs, latestMs)), deck: FILLER_DECK });
  }

  private prepare(beat: Beat): void {
    const fresh = beat.deck.filter((id) => id !== this.lastPattern);
    this.placePattern(this.rng.pick(fresh.length > 0 ? fresh : beat.deck), beat.atMs);
  }

  private placePattern(id: PatternId, atMs: number): void {
    this.lastPattern = id;
    this.lastBeatMs = atMs;
    const pattern = getPattern(id);
    const best: GateSide = this.rng.chance(0.5) ? 'left' : 'right';
    for (const extra of pattern.extras) this.place(extra, best, atMs);
    this.at(atMs, (z) => this.spawnGates(pattern.gates, best, atMs, z, pattern.slides === true));
  }

  /** Runs `spawn` with the distance that makes a road-speed object arrive at `arriveMs`. */
  private at(arriveMs: number, spawn: (z: number) => void): void {
    this.due.push({
      atMs: arriveMs - this.travelMs,
      spawn: () => spawn(((arriveMs - this.ctx.roadMs) / 1000) * this.ctx.mode.roadSpeed),
    });
  }

  private place(extra: PatternExtra, best: GateSide, gateMs: number): void {
    const { ctx, stage } = this;
    const arriveMs = gateMs - extra.leadMs;
    const vehicleHealth = Math.round(sampleCurve(ctx.mode.vehicleHealth, gateMs) * ctx.toughness);
    if (extra.kind === 'rammer') {
      this.due.push({ atMs: arriveMs - RAMMER_NOTICE_MS, spawn: () => stage.rammers.spawn(vehicleHealth) });
      return;
    }
    const side = extra.side === 'other' ? otherSide(best) : best;
    const across = (x: number): number => (extra.side === 'middle' ? 0 : side === 'left' ? -x : x);
    const x = across(SIDE_X);
    switch (extra.kind) {
      case 'crate': {
        const health = Math.round(sampleCurve(ctx.mode.crateHealth, gateMs) * Math.sqrt(ctx.toughness) * (extra.tough ?? 1));
        this.at(arriveMs, (z) => stage.crates.spawn(x, z, health));
        return;
      }
      case 'pack': {
        const size = sampleCurve(ctx.mode.packSize, gateMs) * extra.size * this.rng.float(0.9, 1.1);
        this.at(arriveMs + RUNNERS_GAIN_MS, (z) => stage.packs.spawn(x, z, this.leanPack(size, gateMs), extra.variant));
        return;
      }
      case 'shieldTruck':
        this.vehicle(arriveMs, () => stage.shieldTrucks.spawn(x, vehicleHealth));
        return;
      case 'bomber':
        this.vehicle(arriveMs, () => stage.bombers.spawn(x, vehicleHealth));
        return;
      case 'drumTruck':
        this.vehicle(arriveMs, () => stage.drumTrucks.spawn(x, vehicleHealth, this.packSize(DRUM_TRUCK.callSize)));
        return;
      case 'chainPair':
        this.at(arriveMs, () => stage.chainPairs.spawn(side, vehicleHealth));
        return;
      case 'wreck':
        this.at(arriveMs, (z) => stage.hazards.wreck(x, z, vehicleHealth));
        return;
      case 'mines':
        this.at(arriveMs, (z) => {
          for (const mineX of MINES_X) if (Math.abs(mineX - x) > MINES_FREE) stage.hazards.mine(mineX, z, vehicleHealth);
        });
        return;
      case 'gap':
        this.at(arriveMs, (z) => stage.hazards.gap(across(GAP_X), z, extra.room / 2));
    }
  }

  /** Vehicles that stay in front of you must not pile up. */
  private vehicle(atMs: number, spawn: () => void): void {
    const { shieldTrucks, bombers, drumTrucks } = this.stage;
    this.due.push({
      atMs,
      spawn: () => {
        if (shieldTrucks.list.length + bombers.list.length + drumTrucks.list.length < MOST_VEHICLES) spawn();
      },
    });
  }

  private leanPack(size: number, atMs: number): number {
    const lean = clamp(Math.sqrt(1 / this.behind(atMs)), ...this.ctx.mode.packLean);
    return clamp(Math.round(size * lean), 3, BIGGEST_PACK);
  }

  private spawnGates(kind: GatePairKind, best: GateSide, atMs: number, z: number, slides: boolean): void {
    const pair = this.choosePair(kind, atMs);
    const { count, cap } = this.stage.squad;
    const worth = (value: GateValue): number => Math.min(cap, applyGate(value, count));
    const [good, bad] = worth(pair[0]) >= worth(pair[1]) ? pair : [pair[1], pair[0]];
    const panels = best === 'left' ? [good, bad] : [bad, good];
    const phase = slides ? this.rng.float(0, 1) : null;
    this.stage.gates.spawn(z, this.panel(panels[0]!, atMs), this.panel(panels[1]!, atMs), phase);
  }

  private choosePair(kind: GatePairKind, atMs: number): readonly [GateValue, GateValue] {
    const { gates } = this.ctx.mode;
    const squad = this.stage.squad.count;
    const add = this.addAmount(atMs);
    const big = plus(add);
    const small = plus(clamp(Math.round(add * this.rng.float(...gates.lesserAdd)), 1, add - 1));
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
        return [{ op: 'divide', by: 2 }, plus(-Math.max(2, Math.round(Math.floor(squad / 2) * this.rng.float(...gates.rivalCut))))];
      case 'multiplyOrAdd': {
        const factor = FACTORS.find((f) => squad * (f - 1) <= gates.multiplyMost && squad * (f - 1) >= 2);
        if (factor === undefined || this.multipliesUsed >= gates.multipliesPerRun) return [plus(Math.round(add * 1.4)), big];
        this.multipliesUsed += 1;
        return this.multiplier(factor, 0);
      }
      case 'finalMultiply':
        return this.multiplier(2, add);
      case 'lessonMultiply':
        return this.multiplier(2, 0);
      case 'lessonChoice':
        return [plus(5), plus(-3)];
      case 'lessonCharge':
        return [plus(-6), plus(-6)];
    }
  }

  /** A multiplier beside an add that is worth about as much to the squad as it is now, so shots can tip it. */
  private multiplier(factor: number, least: number): readonly [GateValue, GateValue] {
    const { count, cap } = this.stage.squad;
    const brings = Math.min(cap, applyGate({ op: 'times', factor }, count)) - count;
    const { rivalAdd } = this.ctx.mode.gates;
    return [{ op: 'times', factor }, plus(Math.max(1, least, Math.round(brings * this.rng.float(...rivalAdd)) - this.ctx.car.addGateBonus))];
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
    return sampleCurve(this.ctx.mode.gates.intendedSquad, atMs) / Math.max(1, this.stage.squad.count - this.stage.paidFor);
  }

  private panel(base: GateValue, atMs: number): GatePanel {
    const { gates } = this.ctx.mode;
    // A squad ahead of plan shoots harder too, and would run away with every green gate.
    const dearer = isGoodGate(base) ? Math.max(1, Math.pow(this.behind(atMs), -AHEAD_COST)) : 1;
    return { base, start: base.op === 'add' ? base.amount : 0, costPerPoint: sampleCurve(gates.costPerPoint, atMs) * dearer, banked: 0 };
  }
}

const FILLER_DECK: readonly PatternId[] = ['charge', 'guardedAdd', 'headOn'];
/** Of the multipliers, the biggest that isn't too much of a gift. */
const FACTORS = [2, 1.5] as const;
/** How steeply points get dearer for a squad that is ahead of plan. */
const AHEAD_COST = 0.4;
const WORTH_FILLING_MS = 4000;
/** More would fill the road from side to side. */
const BIGGEST_PACK = 75;
/** Raiders run towards you and get here sooner than the road would bring them; most of that is made up for. */
const RUNNERS_GAIN_MS = 700;
const MAX_LEAD_MS = 2600;
const MIN_NOTICE_MS = 2500;
/** From the warning until the rammer reaches the squad. */
const RAMMER_NOTICE_MS = 2600;
/** The last gate before an elite reaches you this long before it does. */
const CLEAR_BEFORE_MS = 1000;
/** Gates come into sight before the calm is over; it ends when the first one reaches you. */
const CALM_OVERLAP_MS = 2400;

function deckAt(decks: BeatStream['decks'], atMs: number): readonly PatternId[] {
  return decks.reduce((found, next) => (next.fromMs <= atMs ? next : found)).patterns;
}

function plus(amount: number): GateValue {
  return { op: 'add', amount };
}
