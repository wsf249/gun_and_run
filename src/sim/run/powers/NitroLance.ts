import { NITRO_BURN } from '../../content/powers';
import { CAR_HALF_LENGTH } from '../../geometry';
import { ignite } from '../Targets';
import { Cooldown, type ActivePower, type PowerWorld } from './ActivePower';

const TICK_MS = 100;

/** A burn straight ahead that follows the car as you steer. */
export class NitroLance implements ActivePower {
  readonly id = 'nitro_lance';
  /** Time left of the burn going on now. */
  burnMs = 0;
  private readonly cooldown = new Cooldown();
  private tickMs = 0;

  constructor(private readonly world: PowerWorld) {}

  get charge(): number {
    return this.burnMs > 0 ? 1 : this.cooldown.charge;
  }

  step(dtMs: number): void {
    const { combat, ctx, car, powers } = this.world;
    const lance = powers.tier(this.id);
    if (lance === null) return;
    if (this.burnMs <= 0) {
      this.cooldown.tick(dtMs);
      if (!this.cooldown.ready) return;
      const worth = [...combat.foesWithin(lance.length), combat.nextBarricade(lance.length)];
      if (!worth.some((foe) => foe !== null && Math.abs(foe.body.x - car.x) < WORTH_WITHIN)) {
        return this.cooldown.retrySoon();
      }
      this.burnMs = lance.burnMs;
      this.cooldown.start(lance.everyMs);
      ctx.emit({ type: 'lanceStarted' });
    }
    this.burnMs -= dtMs;
    this.tickMs -= dtMs;
    if (this.tickMs > 0) return;
    this.tickMs += TICK_MS;
    const lane = [car.x - lance.halfWidth, car.x, car.x + lance.halfWidth];
    for (const foe of combat.within({ x: car.x, z: lance.length / 2 }, lance.length / 2)) {
      const { group, body } = foe;
      const reached = lane.some((x) => {
        const half = group.halfDepthAt(body, x);
        return half > 0 && body.z - half < CAR_HALF_LENGTH + lance.length && body.z + half > CAR_HALF_LENGTH;
      });
      if (!reached) continue;
      combat.hit(foe, (lance.dps * TICK_MS) / 1000, this.id);
      if (powers.level(this.id) === 3) ignite(body.status, this.id, lance.dps * NITRO_BURN.share, NITRO_BURN.ms, false);
    }
  }
}
const WORTH_WITHIN = 170;
