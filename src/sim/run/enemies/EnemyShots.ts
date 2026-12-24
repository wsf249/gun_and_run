import { ENEMY_SHOT } from '../../content/enemies';
import { ROAD_HALF_WIDTH } from '../../geometry';
import type { EnemyWorld } from './EnemyWorld';

export interface EnemyShot {
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  vx: number;
  /** Down the road, towards you. */
  speed: number;
}

/** Bullets that come at you. They cost a soldier each, or some of the car's health if none are left. */
export class EnemyShots {
  readonly list: EnemyShot[] = [];
  private readonly spare: EnemyShot[] = [];

  constructor(private readonly world: EnemyWorld) {}

  fire(x: number, z: number, vx: number, speed: number): void {
    const shot = this.spare.pop() ?? { x: 0, z: 0, prevX: 0, prevZ: 0, vx: 0, speed: 0 };
    Object.assign(shot, { x, z, prevX: x, prevZ: z, vx, speed });
    this.list.push(shot);
    this.world.ctx.emit({ type: 'enemyShot', x, z });
  }

  step(dtMs: number): void {
    const dt = dtMs / 1000;
    const { list } = this;
    for (let i = 0; i < list.length; ) {
      const shot = list[i]!;
      shot.prevX = shot.x;
      shot.prevZ = shot.z;
      shot.x += shot.vx * dt;
      shot.z -= shot.speed * dt;
      const gone = shot.z < -240 || Math.abs(shot.x) > ROAD_HALF_WIDTH + 60;
      const hits = !gone && this.world.formation.touches(shot.x, shot.z, ENEMY_SHOT.halfWidth, 0);
      if (!gone && !hits) {
        i += 1;
        continue;
      }
      // First off the list: the hit may set off a plate that finishes the boss, which clears it.
      list.splice(i, 1);
      this.spare.push(shot);
      if (hits) this.hit(shot);
    }
  }

  clear(): void {
    this.spare.push(...this.list);
    this.list.length = 0;
  }

  private hit({ x, z }: EnemyShot): void {
    const { formation, soldiers } = this.world;
    soldiers.smash({ cause: 'shot', soldiers: ENEMY_SHOT.soldiers, carDamage: formation.alone ? ENEMY_SHOT.carDamage : 0, x, z });
  }
}
