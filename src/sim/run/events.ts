import type { PowerId } from '../content/powers';
import type { Point } from '../geometry';
import type { GateSide, GateValue } from './Gates';

export type DamageSource = 'car' | 'squad' | PowerId;
/** The enemy types and elites of later modes add theirs here. */
export type TargetKind = 'pack' | 'rammer' | 'crate' | 'barricade';
export type GainCause = 'gate' | 'recruiter' | 'field_medic' | 'boost';
export type LossCause = 'gate' | 'pack' | 'rammer' | 'crate' | 'barricade' | 'bomb' | 'shot';
export type Blocker = 'plating' | 'drone_wingman' | 'riot_shields';
export type EndReason = 'finished' | 'wrecked';

/** What happened during a step. Views, sounds and tests listen; nothing in the sim does. */
export type RunEvent =
  | {
      type: 'damage';
      target: TargetKind | 'gate';
      id: number;
      x: number;
      z: number;
      amount: number;
      source: DamageSource;
    }
  | { type: 'gateCharged'; id: number; side: GateSide; value: GateValue; turnedGood: boolean; full: boolean }
  | {
      type: 'gatePassed';
      id: number;
      side: GateSide;
      value: GateValue;
      x: number;
      before: number;
      after: number;
      overflow: number;
    }
  | { type: 'soldiersGained'; count: number; cause: GainCause }
  | { type: 'soldiersLost'; count: number; cause: LossCause; x: number; z: number }
  | { type: 'overdrive'; addedMs: number }
  | { type: 'packBeaten'; id: number; x: number; z: number; size: number; inMelee: boolean }
  | { type: 'packCrushed'; x: number; z: number; count: number }
  | { type: 'rammerWarning'; id: number; x: number }
  | { type: 'rammerCharging'; id: number; x: number }
  | { type: 'rammerDestroyed'; id: number; x: number; z: number }
  | { type: 'rammerHit'; id: number; x: number; z: number }
  | { type: 'crateCracked'; id: number; stage: number }
  | { type: 'crateBroken'; id: number; x: number; z: number }
  | { type: 'crateCrashed'; id: number; x: number; z: number }
  | { type: 'draftOpened' }
  | { type: 'cardPicked'; index: number }
  | { type: 'carHit'; damage: number }
  /** Something was stopped before it cost anything. */
  | { type: 'blocked'; by: Blocker; x: number; z: number }
  | { type: 'plateReady' }
  /** The salvage crew brought something back from here. */
  | { type: 'salvaged'; x: number; z: number; amount: number }
  | { type: 'closeCall'; level: number; x: number; z: number }
  | { type: 'closeCallsLost'; level: number }
  | { type: 'teslaStrike'; points: readonly Point[] }
  | { type: 'empPulse'; slowMs: number }
  | { type: 'lanceStarted' }
  /** A shot too quick to follow: a bounce, or a turret picking off a missile. */
  | { type: 'streak'; from: Point; to: Point; source: PowerId }
  | { type: 'sniperShot'; from: Point; to: Point; pierces: boolean }
  | { type: 'ramHit'; x: number; z: number }
  /** Shells and bottles on their way; `split` pieces start from the first blast. */
  | { type: 'lobbed'; what: 'shell' | 'split' | 'molotov'; from: Point; to: Point; flightMs: number }
  | { type: 'explosion'; x: number; z: number; radius: number; source: DamageSource }
  | { type: 'chargeStarted' }
  | { type: 'barricadeBroken'; index: number; cost: number; x: number }
  | { type: 'barricadeHeld'; index: number; costLeft: number; x: number }
  | { type: 'runEnded'; reason: EndReason };
