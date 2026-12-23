/** A yellow strip of the road that is about to be, or is being, dangerous. */
export interface Warning {
  /** Same for as long as it is the same attack. */
  readonly id: number;
  /** Where it starts, far up the road, and where it crosses the car's row. */
  readonly fromX: number;
  readonly fromZ: number;
  readonly x: number;
  readonly halfWidth: number;
  /** 0 when it comes up, 1 when the blow falls. */
  readonly progress: number;
}

/**
 * What the yellow on the road says right now. Whoever is about to strike shows its strip again on
 * every step, so a warning can never outlive its attacker.
 */
export class Warnings {
  readonly list: Warning[] = [];

  clear(): void {
    this.list.length = 0;
  }

  /** A strip straight down the road. */
  lane(id: number, x: number, halfWidth: number, fromZ: number, progress: number): void {
    this.list.push({ id, fromX: x, fromZ, x, halfWidth, progress });
  }

  /** A strip that crosses the road at an angle. */
  slant(id: number, fromX: number, fromZ: number, x: number, halfWidth: number, progress: number): void {
    this.list.push({ id, fromX, fromZ, x, halfWidth, progress });
  }
}
