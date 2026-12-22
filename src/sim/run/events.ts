import type { PowerId } from '../content/powers';
import type { GateSide, GateValue } from './Gates';

export type DamageSource = 'car' | 'squad' | PowerId;
export type TargetKind = 'pack' | 'rammer' | 'crate' | 'barricade' | 'gate';
export type GainCause = 'gate' | 'recruiter' | 'field_medic' | 'boost';
export type LossCause = 'gate' | 'pack' | 'rammer' | 'crate' | 'barricade';
export type EndReason = 'finished' | 'wrecked';

/** What happened during a step. Views, sounds and tests listen; nothing in the sim does. */
export type RunEvent =
  | { type: 'damage'; target: TargetKind; id: number; x: number; z: number; amount: number; source: DamageSource }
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
  | { type: 'teslaStrike'; points: readonly { x: number; z: number }[] }
  | { type: 'mortarFired'; x: number; z: number; flightMs: number }
  | { type: 'explosion'; x: number; z: number; radius: number; source: PowerId }
  | { type: 'chargeStarted' }
  | { type: 'barricadeBroken'; index: number; cost: number; x: number }
  | { type: 'barricadeHeld'; index: number; costLeft: number; x: number }
  | { type: 'runEnded'; reason: EndReason };
