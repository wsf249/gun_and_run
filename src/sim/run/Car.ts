import { SALVAGE } from '../content/powers';
import type { CarDefinition } from '../content/cars';
import { ROAD_HALF_WIDTH, clamp } from '../geometry';

export class Car {
  x = 0;
  prevX = 0;
  health: number;
  /** Extra health on top that fades away; spent first. */
  shield = 0;

  constructor(readonly definition: CarDefinition) {
    this.health = definition.maxHealth;
  }

  get maxHealth(): number {
    return this.definition.maxHealth;
  }

  get halfWidth(): number {
    return this.definition.halfWidth;
  }

  steer(targetX: number, dtMs: number): void {
    this.prevX = this.x;
    const most = (this.definition.steerSpeed * dtMs) / 1000;
    const reach = ROAD_HALF_WIDTH - this.halfWidth;
    const wanted = Number.isFinite(targetX) ? clamp(targetX, -reach, reach) : this.x;
    this.x += clamp(wanted - this.x, -most, most);
    this.shield = Math.max(0, this.shield - (SALVAGE.shieldFadePerSecond * dtMs) / 1000);
  }

  damage(amount: number): void {
    const shielded = Math.min(this.shield, amount);
    this.shield -= shielded;
    this.health = Math.max(0, this.health - (amount - shielded));
  }

  /** Returns what was more than it could use. */
  repair(amount: number): number {
    const used = Math.min(amount, this.maxHealth - this.health);
    this.health += used;
    return amount - used;
  }
}
