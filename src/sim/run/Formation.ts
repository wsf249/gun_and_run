import { CAR_HALF_LENGTH, ROAD_HALF_WIDTH, SQUAD_CORE_SLOTS, clamp, slotOffset } from '../geometry';
import type { Car } from './Car';
import type { Squad } from './Squad';

/** Nobody runs off the road, so a squad at its edge is squeezed. */
const EDGE = ROAD_HALF_WIDTH - 8;

/** The ground that the car and its squad cover. Bigger squads cover more and get hit by more. */
export class Formation {
  constructor(
    private readonly car: Car,
    private readonly squad: Squad,
  ) {}

  get x(): number {
    return this.car.x;
  }

  get halfWidth(): number {
    return Math.max(this.car.halfWidth, this.squad.radius * 0.85);
  }

  /** From the middle of the car to the front row. */
  get front(): number {
    return Math.max(CAR_HALF_LENGTH, this.squad.radius * 0.6);
  }

  /** Nobody is left to stand between a bullet and the car. */
  get alone(): boolean {
    return this.squad.soldiers === 0;
  }

  /** True where something `halfLength` long, `halfWidth` wide touches the squad. */
  touches(x: number, z: number, halfWidth: number, halfLength: number): boolean {
    return Math.abs(x - this.x) < this.halfWidth + halfWidth && z < this.front + halfLength && z > -this.front;
  }

  carBetween(left: number, right: number): boolean {
    return this.x + this.car.halfWidth > left && this.x - this.car.halfWidth < right;
  }

  /** Exactly the soldiers drawn between two edges of a strip along the road. */
  soldiersBetween(left: number, right: number): number {
    let count = 0;
    for (let i = 0; i < this.squad.soldiers; i++) {
      const x = clamp(this.x + slotOffset(i, SQUAD_CORE_SLOTS).x, -EDGE, EDGE);
      if (x > left && x < right) count += 1;
    }
    return count;
  }
}
