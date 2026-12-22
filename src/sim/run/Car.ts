import type { CarDefinition } from '../content/cars';
import { CAR_HALF_WIDTH, ROAD_HALF_WIDTH, clamp } from '../geometry';

const REACH = ROAD_HALF_WIDTH - CAR_HALF_WIDTH;

export class Car {
  x = 0;
  prevX = 0;
  health: number;

  constructor(readonly definition: CarDefinition) {
    this.health = definition.maxHealth;
  }

  get maxHealth(): number {
    return this.definition.maxHealth;
  }

  steer(targetX: number, dtMs: number): void {
    this.prevX = this.x;
    const most = (this.definition.steerSpeed * dtMs) / 1000;
    const wanted = Number.isFinite(targetX) ? clampToRoad(targetX) : this.x;
    this.x += clamp(wanted - this.x, -most, most);
  }

  damage(amount: number): void {
    this.health = Math.max(0, this.health - amount);
  }

  repair(amount: number): void {
    this.health = Math.min(this.maxHealth, this.health + amount);
  }
}

export function clampToRoad(x: number): number {
  return clamp(x, -REACH, REACH);
}
