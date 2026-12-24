import { FIRE_PATCHES } from '../../content/powers';
import { BEHIND, ROAD_HALF_WIDTH, clamp, type Body, type Point } from '../../geometry';
import type { DamageSource } from '../events';
import { ignite } from '../Targets';
import { removeWhere } from '../Gates';
import type { PowerWorld } from './ActivePower';

export interface FirePatch extends Body {
  readonly radius: number;
  readonly dps: number;
  readonly source: DamageSource;
  readonly spreads: boolean;
  readonly lastMs: number;
  leftMs: number;
}

export interface FireNumbers {
  readonly radius: number;
  readonly dps: number;
  readonly lastMs: number;
}

/** Burning ground. It rolls by with the road and sets fire to whatever is in it. */
export class FirePatches {
  readonly list: FirePatch[] = [];

  constructor(private readonly world: PowerWorld) {}

  light(at: Point, fire: FireNumbers, source: DamageSource, spreads: boolean): void {
    if (this.list.length >= FIRE_PATCHES.most) this.list.shift();
    const { radius, dps, lastMs } = fire;
    const { z } = at;
    // A shot may hit a barricade a hair beside the road.
    const x = clamp(at.x, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH);
    const id = this.world.ctx.nextId();
    this.list.push({ id, x, z, prevX: x, prevZ: z, radius, dps, lastMs, leftMs: lastMs, source, spreads });
  }

  step(dtMs: number, roadSpeed: number): void {
    for (const patch of this.list) {
      patch.prevZ = patch.z;
      patch.z -= (roadSpeed * dtMs) / 1000;
      patch.leftMs -= dtMs;
      for (const { body } of this.world.combat.within(patch, patch.radius * 0.7)) {
        ignite(body.status, patch.source, patch.dps, FIRE_PATCHES.afterburnMs, patch.spreads);
      }
    }
    removeWhere(this.list, (patch) => patch.leftMs <= 0 || patch.z < BEHIND);
  }
}
