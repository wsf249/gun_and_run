import { SIGHT } from '../../sim/geometry';
import { LOGICAL_WIDTH, getLayout } from '../layout';

/** The car stands this far down the screen, leaving the thumb the space below it. */
const CAR_AT = 0.67;
/** How much narrower the road is at the edge of sight: almost top-down. */
const TAPER = 0.16;

/** Maps the sim's one fixed road onto this screen. Taller screens only stretch it lengthwise. */
export class Projection {
  readonly centerX = LOGICAL_WIDTH / 2;
  readonly height: number;
  readonly carY: number;
  readonly lengthScale: number;

  constructor() {
    this.height = getLayout().height;
    this.carY = Math.round(this.height * CAR_AT);
    this.lengthScale = (this.carY + 40) / SIGHT;
  }

  scale(z: number): number {
    return 1 - (TAPER * z) / SIGHT;
  }

  x(x: number, z: number): number {
    return this.centerX + x * this.scale(z);
  }

  y(z: number): number {
    return this.carY - z * this.lengthScale;
  }

  /** Distance shown at the bottom edge of the screen (behind the car, so negative). */
  get nearestZ(): number {
    return (this.carY - this.height) / this.lengthScale;
  }
}

export function lerp(from: number, to: number, t: number): number {
  return from + (to - from) * t;
}
