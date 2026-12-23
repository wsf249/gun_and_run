import { BLOCK_GRACE_MS } from '../content/powers';
import type { Blocker } from './events';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';

/** What stands between a smash and the squad: plates, and now and then the drone. */
export class Guard {
  plates = 0;
  /** Counts down to the next plate while one is missing. */
  plateMs = 0;
  droneMs = 0;
  private graceMs = 0;
  private maxPlates = 0;
  private brokenListener: () => void = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly powers: PowerBook,
  ) {}

  onPlateBroken(listener: () => void): void {
    this.brokenListener = listener;
  }

  step(dtMs: number): void {
    this.graceMs = Math.max(0, this.graceMs - dtMs);
    this.droneMs = Math.max(0, this.droneMs - dtMs);
    const plating = this.powers.tier('plating');
    if (plating === null) return;
    if (plating.plates > this.maxPlates) {
      // A new level comes with its new plate.
      this.plates += plating.plates - this.maxPlates;
      this.maxPlates = plating.plates;
    }
    if (this.plates >= this.maxPlates) {
      this.plateMs = plating.rechargeMs;
      return;
    }
    this.plateMs -= dtMs;
    if (this.plateMs > 0) return;
    this.plateMs = plating.rechargeMs;
    this.plates += 1;
    this.ctx.emit({ type: 'plateReady' });
  }

  /** True if this smash, or the rest of one just blocked, costs nothing. The drone goes first. */
  blocks(x: number, z: number): boolean {
    if (this.graceMs > 0) return true;
    const everyMs = this.powers.tier('drone_wingman')?.blockEveryMs ?? 0;
    if (everyMs > 0 && this.droneMs <= 0) {
      this.droneMs = everyMs;
      return this.block('drone_wingman', x, z);
    }
    return this.breakPlate(x, z);
  }

  /** What a plate takes off a barricade's cost. */
  softens(cost: number, x: number, z: number): number {
    const wall = this.powers.tier('plating')?.wall ?? 0;
    return cost > 0 && this.breakPlate(x, z) ? Math.min(cost, wall) : 0;
  }

  private breakPlate(x: number, z: number): boolean {
    if (this.plates === 0) return false;
    this.plates -= 1;
    this.block('plating', x, z);
    this.brokenListener();
    return true;
  }

  private block(by: Blocker, x: number, z: number): true {
    this.graceMs = BLOCK_GRACE_MS;
    this.ctx.emit({ type: 'blocked', by, x, z });
    return true;
  }
}
