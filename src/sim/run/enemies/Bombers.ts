import { BOMBER, LANES } from '../../content/enemies';
import { ROAD_HALF_WIDTH, SIGHT, clamp } from '../../geometry';
import { newStatus, slowFactor, type Target } from '../Targets';
import type { Bombs } from './Bombs';
import type { EnemyWorld } from './EnemyWorld';
import { Vehicles, approach } from './Vehicles';

export interface Bomber extends Target {
  throwsLeft: number;
  /** Counts down to the next throw; the arm swings over the last `BOMBER.windUpMs`. */
  waitMs: number;
  goalX: number;
}

/** Stays ahead of you and lobs bombs at where you are. To shoot it, you must stand where they fall. */
export class Bombers extends Vehicles<Bomber> {
  readonly kind = 'bomber';
  protected readonly halfWidth = BOMBER.halfWidth;
  protected readonly halfLength = BOMBER.halfLength;

  constructor(
    world: EnemyWorld,
    private readonly bombs: Bombs,
  ) {
    super(world);
  }

  spawn(x: number, vehicleHealth: number): void {
    const { ctx } = this.world;
    const health = vehicleHealth * BOMBER.health;
    const z = SIGHT + BOMBER.halfLength;
    const id = ctx.nextId();
    this.list.push({
      id, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(),
      throwsLeft: BOMBER.throws, waitMs: BOMBER.windUpMs * 2, goalX: x,
    });
    ctx.emit({ type: 'vehicleArrived', kind: this.kind, id });
  }

  /** Clears off: something bigger is coming. */
  retreat(): void {
    for (const bomber of this.list) bomber.throwsLeft = 0;
  }

  protected move(bomber: Bomber, dtMs: number, roadSpeed: number): void {
    if (this.drifts(bomber, dtMs, roadSpeed) || bomber.status.stunnedMs > 0) return;
    const ms = dtMs * slowFactor(bomber.status);
    const dt = ms / 1000;
    if (bomber.throwsLeft === 0) {
      bomber.z += BOMBER.leaveSpeed * dt;
      return;
    }
    bomber.z = approach(bomber.z, BOMBER.holdZ, BOMBER.arriveSpeed * dt);
    if (bomber.z > BOMBER.holdZ) return;
    bomber.x = approach(bomber.x, bomber.goalX, BOMBER.shiftSpeed * dt);
    bomber.waitMs -= ms;
    if (bomber.waitMs > 0) return;
    bomber.waitMs += BOMBER.everyMs;
    bomber.throwsLeft -= 1;
    const reach = ROAD_HALF_WIDTH - 40;
    this.bombs.throw({ x: bomber.x, z: bomber.z }, clamp(this.world.car.x, -reach, reach));
    if (bomber.throwsLeft % 2 === 1) {
      bomber.goalX = this.world.rng.pick(LANES.filter((lane) => Math.abs(lane - bomber.x) > BOMBER.halfWidth));
    }
  }
}
