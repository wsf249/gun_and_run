import { HAZARDS, MINE_TRIGGER, type HazardKind } from '../../content/enemies';
import { BEHIND, ROAD_HALF_WIDTH, type Point } from '../../geometry';
import type { DamageSource } from '../events';
import { removeWhere } from '../Gates';
import { box, newStatus, type Target, type TargetGroup, type TargetRank } from '../Targets';
import type { EnemyWorld } from './EnemyWorld';

export interface Hazard extends Target {
  readonly what: HazardKind;
  readonly halfWidth: number;
  readonly halfLength: number;
  /** On top of the road's own speed: something pushed it. */
  readonly speed: number;
  hasHit: boolean;
}

export interface Push {
  readonly speed: number;
  readonly halfWidth: number;
}

/** Things lying on the road, for how much room your squad needs: wrecks, mines and low walls. */
export class Hazards implements TargetGroup<Hazard> {
  readonly kind = 'hazard';
  readonly list: Hazard[] = [];

  constructor(private readonly world: EnemyWorld) {}

  rankOf(): TargetRank {
    return 'object';
  }

  halfDepthAt(hazard: Hazard, x: number): number {
    if (hazard.what === 'barrier') return 0;
    return box.halfDepthAt(hazard, x, hazard.halfWidth, hazard.halfLength);
  }

  gapTo(hazard: Hazard, from: Point): number {
    return box.gapTo(hazard, from, hazard.halfWidth, hazard.halfLength);
  }

  wreck(x: number, z: number, vehicleHealth: number, push?: Push): void {
    this.put('wreck', x, z, vehicleHealth, push?.halfWidth ?? HAZARDS.wreck.halfWidth, push?.speed ?? 0);
  }

  mine(x: number, z: number, vehicleHealth: number): void {
    this.put('mine', x, z, vehicleHealth, HAZARDS.mine.halfWidth);
  }

  /** A wall across the road with one gap in it. */
  gap(x: number, z: number, halfGap: number): void {
    for (const [from, to] of [[-ROAD_HALF_WIDTH, x - halfGap], [x + halfGap, ROAD_HALF_WIDTH]] as const) {
      if (to > from) this.put('barrier', (from + to) / 2, z, 1, (to - from) / 2);
    }
  }

  private put(what: HazardKind, x: number, z: number, vehicleHealth: number, halfWidth: number, speed = 0): void {
    const { health: share, halfLength } = HAZARDS[what];
    const health = vehicleHealth * share;
    this.list.push({
      id: this.world.ctx.nextId(), x, z, prevX: x, prevZ: z, health, maxHealth: health, status: newStatus(),
      what, halfWidth, halfLength, speed, hasHit: false,
    });
  }

  damage(hazard: Hazard, amount: number, source: DamageSource, x = hazard.x, z = hazard.z): void {
    const dealt = Math.min(amount, hazard.health);
    if (dealt <= 0 || hazard.what === 'barrier') return;
    const { ctx } = this.world;
    hazard.health -= dealt;
    ctx.recordDamage(source, dealt);
    ctx.emit({ type: 'damage', target: 'hazard', id: hazard.id, x, z, amount: dealt, source });
    if (hazard.health > 0) return;
    ctx.emit({ type: 'hazardDestroyed', what: hazard.what, id: hazard.id, x: hazard.x, z: hazard.z });
    ctx.felled({ rank: 'object', count: 1, x: hazard.x, z: hazard.z, last: true });
  }

  step(dtMs: number, roadSpeed: number): void {
    for (const hazard of this.list) {
      hazard.prevZ = hazard.z;
      hazard.z -= ((roadSpeed + hazard.speed) * dtMs) / 1000;
      if (hazard.health > 0 && !hazard.hasHit) this.tryHit(hazard);
    }
    removeWhere(this.list, (h) => h.health <= 0 || h.z < BEHIND || (h.what === 'mine' && h.hasHit));
  }

  clear(): void {
    this.list.length = 0;
  }

  private tryHit(hazard: Hazard): void {
    const { formation, soldiers, ctx } = this.world;
    const { what, halfWidth, halfLength, x, z } = hazard;
    const mine = what === 'mine';
    // Walls take their toll once the middle of the squad is squeezing through.
    const met = what === 'barrier' ? z < formation.front * 0.4 : formation.touches(x, z, halfWidth + (mine ? MINE_TRIGGER : 0), halfLength);
    if (!met) return;
    if (what === 'barrier') hazard.hasHit = true;
    const { soldiers: most, carDamage } = HAZARDS[what];
    const hit = mine
      ? this.blow(hazard, most, carDamage)
      : soldiers.sweep({ cause: 'hazard', left: x - halfWidth, right: x + halfWidth, z, most, carDamage });
    if (!hit) return;
    hazard.hasHit = true;
    ctx.emit({ type: 'hazardHit', what, id: hazard.id, x, z });
  }

  /** A mine takes a fixed number, whoever stepped on it. */
  private blow({ x, z }: Hazard, most: number, carDamage: number): true {
    const { formation, soldiers } = this.world;
    const reach = HAZARDS.mine.halfWidth + MINE_TRIGGER;
    soldiers.smash({ cause: 'hazard', soldiers: most, carDamage: formation.carBetween(x - reach, x + reach) ? carDamage : 0, x, z });
    return true;
  }
}
