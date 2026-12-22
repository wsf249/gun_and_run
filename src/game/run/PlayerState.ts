import type { RunClock } from '../../sim/RunClock';
import type { CharacterDefinition } from '../characters/types';
import { applyFlatArmor } from '../combat/damage';

export const PLAYER_HIT_INVULN_MS = 650;
export const REVIVE_INVULN_MS = 2200;

/** Hero health and run-level stat bonuses. All timers read the run clock. */
export class PlayerState {
  hp: number;
  private invulnUntilMs = 0;
  private armorMultiplier = 1;
  /**
   * When base `defense` is 0, `defense * multiplier` never increases; armor gates add run flat
   * armor (% of max HP) so the HUD and mitigation still scale.
   */
  private armorFlatBonus = 0;
  private speedMultiplier = 1;
  private critChanceBonus = 0;
  private regenUntilMs = 0;
  private regenPercentPerSec = 0;

  constructor(
    private readonly character: CharacterDefinition,
    private readonly clock: RunClock,
    private readonly godMode = false,
  ) {
    this.hp = character.maxHealth;
  }

  get maxHp(): number {
    return this.character.maxHealth;
  }

  get armor(): number {
    return Math.floor(this.character.defense * this.armorMultiplier) + this.armorFlatBonus;
  }

  get moveSpeed(): number {
    return this.character.moveSpeed * this.speedMultiplier;
  }

  get critChance(): number {
    return Math.min(1, Math.max(0, this.character.critChance + this.critChanceBonus));
  }

  get isInvulnerable(): boolean {
    return this.clock.nowMs < this.invulnUntilMs;
  }

  heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  healPercentOfMax(percent: number): void {
    this.heal(Math.floor(this.maxHp * (percent / 100)));
  }

  addArmorPercent(percent: number): void {
    this.armorMultiplier *= 1 + percent / 100;
    if (this.character.defense <= 0) {
      this.armorFlatBonus += Math.max(1, Math.floor((this.maxHp * percent) / 100));
    }
  }

  addSpeedPercent(percent: number): void {
    this.speedMultiplier *= 1 + percent / 100;
  }

  addCritChancePoints(points: number): void {
    this.critChanceBonus += points / 100;
  }

  startRegen(durationMs: number, percentPerSec: number): void {
    this.regenPercentPerSec = percentPerSec;
    this.regenUntilMs = this.clock.nowMs + durationMs;
  }

  updateRegen(deltaMs: number): void {
    if (this.clock.nowMs < this.regenUntilMs) {
      this.heal(this.maxHp * (this.regenPercentPerSec / 100) * (deltaMs / 1000));
    }
  }

  /** Applies armor and starts the post-hit grace period. */
  takeHit(rawDamage: number): void {
    this.startInvulnerability(PLAYER_HIT_INVULN_MS);
    if (!this.godMode) {
      this.hp = Math.max(0, this.hp - applyFlatArmor(rawDamage, this.armor));
    }
  }

  startInvulnerability(durationMs: number): void {
    this.invulnUntilMs = this.clock.nowMs + durationMs;
  }

  revive(): void {
    this.hp = this.maxHp;
    this.startInvulnerability(REVIVE_INVULN_MS);
  }
}
