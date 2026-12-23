import { MINE } from '../../content/powers';
import { BEHIND, ROAD_HALF_WIDTH, clamp, type Body } from '../../geometry';
import { removeWhere } from '../Gates';
import type { Felled } from '../RunContext';
import type { ActivePower, PowerWorld } from './ActivePower';

export interface Mine extends Body {
  armMs: number;
  /** Counts down once a neighbour has gone off; null until then. */
  chainMs: number | null;
  damage: number;
}

/** Volatile Cargo: raiders sometimes drop one, and it waits for the next to step on it. */
export class Mines implements ActivePower {
  readonly id = 'volatile_cargo';
  readonly charge = 1;
  readonly list: Mine[] = [];

  constructor(private readonly world: PowerWorld) {
    world.ctx.onFelled((felled) => this.drop(felled));
  }

  step(dtMs: number, roadSpeed: number): void {
    const cargo = this.world.powers.tier(this.id);
    if (cargo === null) return;
    const { combat } = this.world;
    const blown: Mine[] = [];
    for (const mine of this.list) {
      mine.prevZ = mine.z;
      mine.z -= (roadSpeed * dtMs) / 1000;
      mine.armMs -= dtMs;
      if (mine.chainMs !== null) mine.chainMs -= dtMs;
      const stepped = mine.armMs <= 0 && combat.within(mine, MINE.triggerGap).length > 0;
      if (stepped || (mine.chainMs !== null && mine.chainMs <= 0)) blown.push(mine);
    }
    removeWhere(this.list, (mine) => blown.includes(mine) || mine.z < BEHIND);
    for (const mine of blown) {
      if (cargo.chains) this.setOff(mine);
      combat.blast(mine, cargo.radius, mine.damage, this.id);
    }
  }

  private setOff(blown: Mine): void {
    for (const mine of this.list) {
      if (mine.chainMs !== null || Math.hypot(mine.x - blown.x, mine.z - blown.z) > MINE.chainReach) continue;
      mine.chainMs = MINE.chainDelayMs;
      mine.damage *= MINE.chainBonus;
    }
  }

  private drop({ rank, count, x, z }: Felled): void {
    const cargo = this.world.powers.tier(this.id);
    if (cargo === null || rank === 'object' || rank === 'missile' || z < 0) return;
    const { rng, ctx } = this.world;
    for (let i = 0; i < count; i++) {
      if (!rng.chance(cargo.chance) || this.list.length >= MINE.most) continue;
      const at = {
        x: clamp(x + rng.float(-SCATTER, SCATTER), -ROAD_HALF_WIDTH + 20, ROAD_HALF_WIDTH - 20),
        z: z + rng.float(-SCATTER, SCATTER),
      };
      this.list.push({
        id: ctx.nextId(),
        ...at,
        prevX: at.x,
        prevZ: at.z,
        armMs: MINE.armMs,
        chainMs: null,
        damage: cargo.damage,
      });
    }
  }
}
const SCATTER = 45;
