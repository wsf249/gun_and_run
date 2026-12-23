import type { ActivePower, PowerWorld } from './ActivePower';

const TICK_MS = 120;
const RADIANS_PER_MS = 0.0052;
/** Never tighter than this, so the blades clear a car driving alone. */
const MIN_ORBIT = 66;
/** The outer ring turns the other way. */
const OUTER_TURN = -0.7;

/** Blades just outside the squad: the bigger the squad, the wider they swing. */
export class SawBlades implements ActivePower {
  readonly id = 'saw_blades';
  readonly charge = 1;
  /** For the view. */
  angle = 0;
  private tickMs = 0;

  constructor(private readonly world: PowerWorld) {}

  /** Radius of each ring, inner first. */
  get orbits(): readonly number[] {
    const saw = this.world.powers.tier(this.id);
    if (saw === null) return [];
    const edge = Math.max(MIN_ORBIT - saw.reach, this.world.squad.radius);
    return saw.outerDps > 0 ? [edge + saw.reach, edge + saw.outerReach] : [edge + saw.reach];
  }

  /** Which way ring `index` has turned. */
  ringAngle(index: number): number {
    return this.angle * (index === 0 ? 1 : OUTER_TURN);
  }

  step(dtMs: number): void {
    const saw = this.world.powers.tier(this.id);
    if (saw === null) return;
    this.angle += dtMs * RADIANS_PER_MS;
    this.tickMs -= dtMs;
    if (this.tickMs > 0) return;
    this.tickMs += TICK_MS;
    const { car, combat } = this.world;
    const here = { x: car.x, z: 0 };
    const [inner = 0, outer = 0] = this.orbits;
    for (const foe of combat.within(here, Math.max(inner, outer))) {
      const gap = foe.group.gapTo(foe.body, here);
      const dps = (gap < inner ? saw.dps : 0) + (gap < outer ? saw.outerDps : 0);
      const toCar = Math.min(1, inner / Math.max(1, Math.hypot(foe.body.x - car.x, foe.body.z)));
      const x = car.x + (foe.body.x - car.x) * toCar;
      combat.hit(foe, (dps * TICK_MS) / 1000, this.id, x, foe.body.z * toCar);
    }
  }
}
