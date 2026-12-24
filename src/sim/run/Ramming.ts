import { CAR_HALF_LENGTH } from '../geometry';
import type { Combat } from './Combat';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Foe, Target } from './Targets';

const RUN_UP_MS = 1500;

/** The Ram Plate: whatever runs into you gets hurt before it does its own damage. */
export class Ramming {
  private readonly lastHitMs = new WeakMap<Target, number>();

  constructor(
    private readonly ctx: RunContext,
    private readonly powers: PowerBook,
    private readonly combat: Combat,
  ) {}

  /** True if that finished it and the crash costs nothing. */
  hit(foe: Foe): boolean {
    const ram = this.powers.tier('ram_plate');
    const now = this.ctx.clock.nowMs;
    // A pack that is shoved back and touches again hasn't taken another run-up.
    if (ram === null || now - (this.lastHitMs.get(foe.body) ?? -Infinity) < RUN_UP_MS) return false;
    this.lastHitMs.set(foe.body, now);
    const z = Math.max(CAR_HALF_LENGTH, foe.body.z);
    this.combat.hit(foe, ram.damage, 'ram_plate', foe.body.x, z);
    this.ctx.emit({ type: 'ramHit', x: foe.body.x, z });
    return ram.free && foe.body.health <= 0;
  }
}
