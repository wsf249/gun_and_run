import { SHIELD_TRUCK as TRUCK } from '../../content/enemies';
import { ROAD_HALF_WIDTH, SIGHT, clamp } from '../../geometry';
import type { DamageSource } from '../events';
import { newStatus, slowFactor, type Target } from '../Targets';
import { Vehicles, approach } from './Vehicles';

export interface ShieldTruck extends Target {
  plate: number;
  readonly maxPlate: number;
  phase: 'arriving' | 'holding' | 'warning' | 'charging' | 'leaving';
  phaseMs: number;
  /** -1 to 1: how far it has turned to change lanes. */
  turn: number;
  hasHit: boolean;
}

/** Shots that come from straight ahead. Everything else gets round the plate. */
const FROM_AHEAD: ReadonlySet<DamageSource> = new Set(['car', 'squad', 'extra_barrel', 'war_drums']);
const REACH = ROAD_HALF_WIDTH - TRUCK.halfWidth;

/** Keeps its plate towards you, follows you across the road, and charges if you let it. */
export class ShieldTrucks extends Vehicles<ShieldTruck> {
  readonly kind = 'shieldTruck';
  protected readonly halfWidth = TRUCK.halfWidth;
  protected readonly halfLength = TRUCK.halfLength;

  spawn(x: number, vehicleHealth: number): void {
    const { ctx } = this.world;
    const z = SIGHT + TRUCK.halfLength;
    const health = vehicleHealth * TRUCK.bodyHealth;
    const plate = vehicleHealth * TRUCK.plateHealth;
    const id = ctx.nextId();
    this.list.push({
      id, x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(),
      plate, maxPlate: plate, phase: 'arriving', phaseMs: 0, turn: 0, hasHit: false,
    });
    ctx.emit({ type: 'vehicleArrived', kind: this.kind, id });
  }

  /** Clears off: something bigger is coming. One that already charges carries on. */
  retreat(): void {
    for (const truck of this.list) if (truck.phase !== 'charging') this.enter(truck, 'leaving');
  }

  /** True while shots from ahead land on the plate. */
  covered(truck: ShieldTruck): boolean {
    return truck.plate > 0 && Math.abs(truck.turn) < TRUCK.flankAt;
  }

  override damage(truck: ShieldTruck, amount: number, source: DamageSource, x?: number, z?: number): void {
    const { ctx, car } = this.world;
    // Only bullets say where they hit; a rail goes through anything.
    const fromAhead = x !== undefined && FROM_AHEAD.has(source) && !(car.definition.gun.pierces && source !== 'squad');
    if (!fromAhead || !this.covered(truck)) {
      super.damage(truck, amount, source, x, z);
      return;
    }
    const dealt = Math.min(amount, truck.plate);
    truck.plate -= dealt;
    ctx.recordDamage(source, dealt);
    ctx.emit({ type: 'deflected', x, z: z ?? truck.z });
    if (truck.plate <= 0) ctx.emit({ type: 'plateBroken', id: truck.id, x: truck.x, z: truck.z - TRUCK.halfLength });
  }

  protected move(truck: ShieldTruck, dtMs: number, roadSpeed: number): void {
    if (this.drifts(truck, dtMs, roadSpeed) || truck.status.stunnedMs > 0) return;
    const { ctx, car, warnings } = this.world;
    const ms = dtMs * slowFactor(truck.status);
    const dt = ms / 1000;
    truck.phaseMs += ms;
    let wantedTurn = 0;
    switch (truck.phase) {
      case 'arriving':
        truck.z = approach(truck.z, TRUCK.holdZ, TRUCK.arriveSpeed * dt);
        if (truck.z <= TRUCK.holdZ) this.enter(truck, 'holding');
        break;
      case 'holding': {
        const aside = clamp(car.x, -REACH, REACH) - truck.x;
        if (Math.abs(aside) > TRUCK.slack) {
          wantedTurn = Math.sign(aside);
          truck.x += clamp(aside, -1, 1) * TRUCK.followSpeed * Math.min(1, Math.abs(truck.turn) + 0.3) * dt;
        }
        if (truck.phaseMs >= TRUCK.holdMs) {
          this.enter(truck, 'warning');
          ctx.emit({ type: 'warning', by: this.kind, x: truck.x });
        }
        break;
      }
      case 'warning':
        if (truck.phaseMs >= TRUCK.warnMs) {
          this.enter(truck, 'charging');
          ctx.emit({ type: 'charging', by: this.kind, x: truck.x });
        }
        break;
      case 'charging':
        truck.z -= TRUCK.chargeSpeed * dt;
        if (!truck.hasHit) this.tryHit(truck);
        break;
      case 'leaving':
        truck.z += TRUCK.arriveSpeed * dt;
        break;
    }
    const turnMs = wantedTurn !== 0 ? TRUCK.turnMs : TRUCK.straightenMs;
    truck.turn = approach(truck.turn, wantedTurn, ms / turnMs);
    if ((truck.phase === 'warning' || truck.phase === 'charging') && !truck.hasHit && truck.z > 0) {
      const progress = truck.phase === 'charging' ? 1 : truck.phaseMs / TRUCK.warnMs;
      warnings.lane(truck.id, truck.x, TRUCK.halfWidth, truck.z, progress);
    }
  }

  private enter(truck: ShieldTruck, phase: ShieldTruck['phase']): void {
    truck.phase = phase;
    truck.phaseMs = 0;
  }

  private tryHit(truck: ShieldTruck): void {
    const { formation, ramming, soldiers, ctx } = this.world;
    if (!formation.touches(truck.x, truck.z, TRUCK.halfWidth, TRUCK.halfLength)) return;
    truck.hasHit = true;
    if (ramming.hit({ group: this, body: truck })) return;
    const [left, right] = [truck.x - TRUCK.halfWidth, truck.x + TRUCK.halfWidth];
    const hit = soldiers.sweep({ cause: 'vehicle', left, right, z: truck.z, most: TRUCK.soldiers, carDamage: TRUCK.carDamage });
    if (hit) ctx.emit({ type: 'vehicleHit', kind: this.kind, id: truck.id, x: truck.x, z: truck.z });
  }
}
