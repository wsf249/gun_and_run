import type { PatternId } from '../content/patterns';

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

export interface GateTuning {
  /** Size of a plain add gate, before the budget and the car's bonus. */
  readonly add: Curve;
  readonly subtract: Curve;
  /** Damage to raise a gate by one. */
  readonly costPerPoint: Curve;
  /** How far shooting can raise an add gate. Subtract gates can climb to the same size positive. */
  readonly addCharge: number;
  /** Where the squad should roughly be. Gates lean towards it: a bit richer behind, leaner ahead. */
  readonly intendedSquad: Curve;
  readonly budgetRange: readonly [number, number];
  /** The lesser of two add gates, as a share of the better one. */
  readonly lesserAdd: number;
  /** ×2 is replaced by an add gate above this squad, or once a run has used its share. */
  readonly multiplyMaxSquad: number;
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

export interface ModeConfig {
  readonly id: string;
  readonly look: LookId;
  /** Units per second. */
  readonly roadSpeed: number;
  readonly startSquad: number;
  readonly squadCap: number;
  readonly powerSlots: number;
  readonly firstPowerLevel: number;
  /** Chance that a card upgrades something you own, once you own something. */
  readonly upgradeOfferChance: number;
  readonly beats: readonly Beat[];
  readonly packSize: Curve;
  /** Packs shrink for a squad that has fallen behind and grow a little for one far ahead. */
  readonly packLean: readonly [number, number];
  /** Health of one raider. */
  readonly raiderHealth: Curve;
  readonly crateHealth: Curve;
  readonly rammerHealth: Curve;
  readonly gates: GateTuning;
  readonly finale: FinaleTuning;
  readonly score: ScoreTuning;
}
