import type { BossId, HazardKind, PackKind, VehicleKind } from '../content/enemies';
import type { PowerId } from '../content/powers';
import type { Point } from '../geometry';
import type { GateSide, GateValue } from './Gates';

export type DamageSource = 'car' | 'squad' | PowerId;
/** Everything that counts as a kill of its own on the summary. */
export type EnemyKind = PackKind | VehicleKind | BossId;
export type TargetKind = 'pack' | VehicleKind | 'boss' | 'crate' | 'barricade' | 'hazard' | 'bomb';
export type GainCause = 'gate' | 'recruiter' | 'field_medic' | 'boost';
/** What a blow came from: a vehicle's body, a chain, something lying on the road, a boss's weight. */
export type BlowCause = 'rammer' | 'vehicle' | 'chain' | 'crate' | 'hazard' | 'bomb' | 'shot' | 'boss';
export type LossCause = 'gate' | 'pack' | 'barricade' | BlowCause;
export type Blocker = 'plating' | 'drone_wingman' | 'riot_shields';
export type EndReason = 'finished' | 'wrecked';

/** Raiders who left a pack, and the new one they are. */
export interface Parted {
  readonly id: number;
  readonly count: number;
}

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
  /** `soldier` is the place in the crowd that this shot came from. */
  | { type: 'squadShot'; soldier: number }
  | { type: 'gateCharged'; id: number; side: GateSide; value: GateValue; turnedGood: boolean }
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
  /** Only some of a pack ran into the squad. The rest run on as packs of their own. */
  | { type: 'packParted'; id: number; met: number; left: Parted | null; right: Parted | null }
  | { type: 'packCrushed'; x: number; z: number; count: number }
  /** A yellow warning came up; the lanes themselves are in `run.warnings`. */
  | { type: 'warning'; by: VehicleKind | BossId; x: number }
  | { type: 'charging'; by: VehicleKind | BossId; x: number }
  | { type: 'vehicleArrived'; kind: VehicleKind; id: number }
  | { type: 'vehicleDestroyed'; kind: VehicleKind; id: number; x: number; z: number }
  | { type: 'vehicleHit'; kind: VehicleKind; id: number; x: number; z: number }
  /** A shot that armour stopped, wholly or mostly. */
  | { type: 'deflected'; x: number; z: number }
  | { type: 'plateBroken'; id: number; x: number; z: number }
  | { type: 'chainSnapped'; left: Point; right: Point }
  | { type: 'drumBeat'; id: number; x: number; z: number }
  | { type: 'packLeapt'; id: number }
  | { type: 'enemyShot'; x: number; z: number }
  | { type: 'bombThrown'; id: number; x: number; z: number }
  | { type: 'bombLanded'; x: number; z: number; radius: number }
  | { type: 'bombShotDown'; x: number; z: number }
  | { type: 'hazardHit'; what: HazardKind; id: number; x: number; z: number }
  | { type: 'hazardDestroyed'; what: HazardKind; id: number; x: number; z: number }
  | { type: 'bossEntered'; id: BossId }
  /** A weak point opened up. */
  | { type: 'bossExposed'; id: BossId; x: number; z: number }
  | { type: 'bossSlammed'; id: BossId; x: number; z: number }
  /** Part of it is gone: a car, a door, a section. `left` is how many remain. */
  | { type: 'bossPartLost'; id: BossId; index: number; left: number; x: number; z: number }
  | { type: 'bossDying'; id: BossId; x: number; z: number }
  | { type: 'bossDefeated'; id: BossId; x: number; z: number }
  | { type: 'crateCracked'; id: number; stage: number }
  | { type: 'crateBroken'; id: number; x: number; z: number }
  | { type: 'crateCrashed'; id: number; x: number; z: number }
  | { type: 'draftOpened' }
  | { type: 'cardPicked'; index: number }
  | { type: 'cardsRerolled' }
  | { type: 'carHit'; damage: number; cause: LossCause }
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
  | { type: 'barricadeBroken'; index: number; cost: number; x: number; /** Through the weak spot. */ weak: boolean }
  | { type: 'barricadeHeld'; index: number; costLeft: number; x: number }
  | { type: 'runEnded'; reason: EndReason };
