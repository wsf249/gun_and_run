import type { Point } from '../../geometry';
import { Cooldown, type ActivePower, type PowerWorld } from './ActivePower';
import type { FirePatches } from './FirePatches';

/** Now and then a hit by the car's gun spills burning oil. */
export class OilFire implements ActivePower {
  readonly id = 'oil_fire';
  private readonly cooldown = new Cooldown();

  constructor(
    private readonly world: PowerWorld,
    private readonly fires: FirePatches,
  ) {}

  get charge(): number {
    return this.cooldown.charge;
  }

  onCarHit(at: Point): void {
    const oil = this.world.powers.tier(this.id);
    if (oil === null || !this.cooldown.ready) return;
    this.cooldown.start(oil.everyMs);
    this.fires.light(at, oil, this.id, oil.spreads);
  }

  step(dtMs: number): void {
    this.cooldown.tick(dtMs);
  }
}
