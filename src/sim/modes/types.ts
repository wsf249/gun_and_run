import type { BossId } from '../content/enemies';
import type { PatternId } from '../content/patterns';
import type { BossStrength } from '../run/bosses/BossFight';

/** `[time in ms, value]`, straight lines in between. */
export type Curve = readonly (readonly [number, number])[];

export function sampleCurve(curve: Curve, t: number): number {
  const first = curve[0]!;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < curve.length; i++) {
    const [t1, v1] = curve[i]!;
    const [t0, v0] = curve[i - 1]!;
    if (t <= t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
  }
  return curve[curve.length - 1]![1];
}

/** One moment: the gate pair reaches the car at `atMs`, using a pattern from the shuffled deck. */
export interface Beat {
  readonly atMs: number;
  readonly deck: readonly PatternId[];
}

/** Beats without a script: one pattern after another from a shuffled deck, crates in between. */
export interface BeatStream {
  readonly fromMs: number;
  /** Time from one gate pair to the next. */
  readonly everyMs: Curve;
  readonly firstCrateMs: number;
  readonly crateEveryMs: number;
  readonly crateDecks: DeckPlan;
  readonly decks: DeckPlan;
}

/** Each deck is used from its time on, until the next one's. */
export type DeckPlan = readonly { readonly fromMs: number; readonly patterns: readonly PatternId[] }[];

/** An elite or boss that comes at a set point of the road. The road waits until it is beaten. */
export interface Meeting extends BossStrength {
  readonly id: BossId;
  readonly atMs: number;
}

/** Elites for as long as the run lasts, each round tougher than the one before. */
export interface Rota {
  readonly everyMs: number;
  readonly order: readonly BossId[];
  /** Strength of the first meeting of each. */
  readonly first: Readonly<Record<BossId, number>>;
  /** Health is multiplied by this for every elite already met. */
  readonly growth: number;
  readonly tempoStep: number;
  readonly mostTempo: number;
}

/** Number `n` of a rota, counted from 0. */
export function rotaMeeting({ everyMs, order, first, growth, tempoStep, mostTempo }: Rota, n: number): Meeting {
  const id = order[n % order.length]!;
  return { id, atMs: (n + 1) * everyMs, health: first[id] * Math.pow(growth, n), tempo: Math.min(mostTempo, 1 + n * tempoStep) };
}

/** Difficulty that never stops rising. Shares are per minute and compound. */
export interface Rise {
  readonly fromMs: number;
  readonly health: number;
  readonly harm: number;
}

/** A few words on the road ahead, until the player has done it or enough time has gone by. */
export interface Lesson {
  readonly atMs: number;
  readonly words: string;
  readonly until: 'steer' | 'gate' | 'charge' | 'crate' | 'pack' | 'time';
}

type Range = readonly [number, number];

export interface GateTuning {
  /** Size of a plain add gate, before the budget and the car's bonus. */
  readonly add: Curve;
  readonly subtract: Curve;
  /** Damage to raise a gate by the first point; those after it cost more and more. */
  readonly costPerPoint: Curve;
  /** Where the squad should roughly be. Gates lean towards it: a bit richer behind, leaner ahead. */
  readonly intendedSquad: Curve;
  readonly budgetRange: readonly [number, number];
  /** The lesser of two add gates, as a share of the better one: anything between these two. */
  readonly lesserAdd: Range;
  /** Soldiers a multiplier may bring at most: a squad too big for ×2 is offered ×1.5, and past that two adds. */
  readonly multiplyMost: number;
  /** The add gate beside a multiplier, as a share of what that brings. */
  readonly rivalAdd: Range;
  /** The subtract gate beside a ÷2, as a share of what that takes. */
  readonly rivalCut: Range;
  readonly multipliesPerRun: number;
  /** Below this squad, pairs that can only cost soldiers are replaced by adds. */
  readonly mercySquad: number;
}

export interface FinaleTuning {
  /** The clock stops and the squad charges, `runUp` units before the first line. */
  readonly atMs: number;
  readonly runUp: number;
  readonly lines: number;
  readonly spacing: number;
  readonly chargeSpeed: number;
  readonly firstCost: number;
  readonly costStep: number;
  /** The cracked stretch of each line; positions and widths in road units. */
  readonly weakSpot: {
    readonly halfWidth: number;
    /** How far from the middle of the road it can be. */
    readonly reach: number;
    /** Least and most distance across the road from one line's to the next's. */
    readonly step: readonly [number, number];
    /** Of the line's cost, for a car that hits it. */
    readonly share: number;
  };
  /** Damage that takes one off a barricade's cost. */
  readonly healthPerCost: number;
  /** Shooting can't lower a line's cost below this share: the squad has to pay the rest. */
  readonly unshootableShare: number;
  /** Car health spent per point of cost once the soldiers are gone. */
  readonly ramHealthPerCost: number;
}

export interface ScoreTuning {
  readonly perSecond: number;
  readonly perKill: number;
  readonly perVehicle: number;
  readonly perCrate: number;
  readonly perLine: number;
}

/** Which road the view draws. The rules never read it. */
export type LookId = 'day' | 'dusk' | 'night';

export type ModeId = 'campaign' | 'endless' | 'sprint';

export interface ModeConfig {
  readonly id: ModeId;
  /** Campaign only: 1 to 10. */
  readonly stage: number | null;
  readonly look: LookId;
  /** Units per second. */
  readonly roadSpeed: number;
  readonly startSquad: number;
  readonly squadCap: number;
  readonly powerSlots: number;
  readonly firstPowerLevel: number;
  /** Chance that a card upgrades something you own, once you own something. */
  readonly upgradeOfferChance: number;
  /** Scripted moments, in order. */
  readonly beats: readonly Beat[];
  /** What follows once the script has run out; null for nothing. */
  readonly stream: BeatStream | null;
  readonly meetings: readonly Meeting[];
  readonly rota: Rota | null;
  /** Length of the road without boss fights, for the run bar; null for endless. */
  readonly lengthMs: number | null;
  /** Multiplies what blows cost, raiders aside. */
  readonly harm: number;
  readonly rise: Rise | null;
  readonly lessons: readonly Lesson[];
  readonly packSize: Curve;
  /** Packs shrink for a squad that has fallen behind and grow a little for one far ahead. */
  readonly packLean: readonly [number, number];
  /** Health of one raider. */
  readonly raiderHealth: Curve;
  readonly crateHealth: Curve;
  /** Rammers have exactly this; other vehicles and hazards a multiple of it. */
  readonly vehicleHealth: Curve;
  readonly gates: GateTuning;
  /** The charge at the end; null for modes that end with a boss or not at all. */
  readonly finale: FinaleTuning | null;
  /** Null: the score is the distance. */
  readonly score: ScoreTuning | null;
}
