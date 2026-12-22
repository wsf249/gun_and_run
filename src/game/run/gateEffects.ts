import type { GateEffectHandlers } from '../gates/GateManager';
import type { WeaponRuntime } from '../weapons/runtime';
import type { PlayerState } from './PlayerState';

/** `potency` is the store upgrade; it only scales the heal and fire-rate gates. */
export function createGateEffects(
  player: PlayerState,
  weapon: WeaponRuntime,
  potency: number,
): GateEffectHandlers {
  return {
    applyHealMaxPercent: (percent) => player.healPercentOfMax(percent * potency),
    applyWeaponFireRatePercent: (percent) => weapon.applyFireRateBonusPercent(percent * potency),
    applyWeaponDamagePercent: (percent) => weapon.applyDamageBonusPercent(percent),
    applyWeaponCritMultiplierFlat: (amount) => weapon.applyCritMultiplierFlat(amount),
    applyArmorPercent: (percent) => player.addArmorPercent(percent),
    applyMoveSpeedPercent: (percent) => player.addSpeedPercent(percent),
    applyCritChancePercentPoints: (points) => player.addCritChancePoints(points),
    applyHpRegenTimed: (durationMs, percentPerSec) => player.startRegen(durationMs, percentPerSec),
  };
}
