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
    let kept = 0;
    for (const shot of this.list) {
      shot.prevX = shot.x;
      shot.prevZ = shot.z;
      shot.x += shot.vx * dt;
      shot.z -= shot.speed * dt;
      const gone = shot.z < -240 || Math.abs(shot.x) > ROAD_HALF_WIDTH + 60;
      if (gone || this.hits(shot)) this.spare.push(shot);
      else this.list[kept++] = shot;
    }
    this.list.length = kept;
  }

  clear(): void {
    this.spare.push(...this.list);
    this.list.length = 0;
  }

  private hits({ x, z }: EnemyShot): boolean {
    const { formation, soldiers } = this.world;
    if (!formation.touches(x, z, ENEMY_SHOT.halfWidth, 0)) return false;
    soldiers.smash({ cause: 'shot', soldiers: ENEMY_SHOT.soldiers, carDamage: formation.alone ? ENEMY_SHOT.carDamage : 0, x, z });
    return true;
  }
}
