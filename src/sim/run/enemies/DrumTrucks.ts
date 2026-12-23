import { DRUM_TRUCK as DRUMS } from '../../content/enemies';
import { ROAD_HALF_WIDTH, SIGHT, clamp } from '../../geometry';
import { newStatus, slowFactor, type Target } from '../Targets';
import { Vehicles, approach } from './Vehicles';

export interface DrumTruck extends Target {
  leftMs: number;
  /** Since the last beat, for the drummer's arms. */
  beatMs: number;
  callMs: number;
  /** Raiders that answer each call. */
  readonly callSize: number;
}

const CALL_ASIDE = 135;

/** While it drums, every raider on the road runs faster, and more keep coming. */
export class DrumTrucks extends Vehicles<DrumTruck> {
  readonly kind = 'drumTruck';
  protected readonly halfWidth = DRUMS.halfWidth;
  protected readonly halfLength = DRUMS.halfLength;

  spawn(x: number, vehicleHealth: number, callSize: number): void {
    const { ctx } = this.world;
    const health = vehicleHealth * DRUMS.health;
    const z = SIGHT + DRUMS.halfLength;
    const id = ctx.nextId();
    this.list.push({
      id, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(),
      leftMs: DRUMS.stayMs, beatMs: 0, callMs: DRUMS.callEveryMs / 2, callSize,
    });
    ctx.emit({ type: 'vehicleArrived', kind: this.kind, id });
  }

  override step(dtMs: number, roadSpeed: number): void {
    super.step(dtMs, roadSpeed);
    this.world.packs.rallied = this.list.some((truck) => this.drums(truck));
  }

  /** Clears off: something bigger is coming. */
  retreat(): void {
    for (const truck of this.list) truck.leftMs = 0;
  }

  drums(truck: DrumTruck): boolean {
    return truck.health > 0 && truck.leftMs > 0 && truck.status.stunnedMs <= 0 && truck.status.disarmedMs <= 0;
  }

  protected move(truck: DrumTruck, dtMs: number, roadSpeed: number): void {
    if (this.drifts(truck, dtMs, roadSpeed) || truck.status.stunnedMs > 0) return;
    const { ctx, packs, rng } = this.world;
    const ms = dtMs * slowFactor(truck.status);
    if (truck.leftMs <= 0) {
      truck.z += (DRUMS.leaveSpeed * ms) / 1000;
      return;
    }
    truck.z = approach(truck.z, DRUMS.holdZ, (DRUMS.arriveSpeed * ms) / 1000);
    truck.beatMs += ms;
    if (truck.beatMs >= DRUMS.beatMs) {
      truck.beatMs -= DRUMS.beatMs;
      ctx.emit({ type: 'drumBeat', id: truck.id, x: truck.x, z: truck.z });
    }
    if (truck.z > DRUMS.holdZ) return;
    truck.leftMs -= ms;
    truck.callMs -= ms;
    if (truck.callMs > 0) return;
    truck.callMs += DRUMS.callEveryMs;
    const side = rng.chance(0.5) ? -1 : 1;
    const reach = ROAD_HALF_WIDTH - 60;
    packs.spawn(clamp(truck.x + side * CALL_ASIDE, -reach, reach), SIGHT, truck.callSize);
  }
}
