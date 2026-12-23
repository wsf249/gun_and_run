import { SQUAD } from '../content/combat';
import { CAR_HALF_LENGTH, GUN_RANGE, ROAD_HALF_WIDTH, clamp } from '../geometry';
import type { Car } from './Car';
import type { Combat } from './Combat';
import type { PowerBook } from './PowerBook';
import type { Squad } from './Squad';

export interface Bullet {
  x: number;
  z: number;
  prevZ: number;
  speed: number;
  damage: number;
  source: 'car' | 'squad';
}

/** The car's gun and the squad's shared streams. Everything flies straight up the road. */
export class Guns {
  readonly bullets: Bullet[] = [];
  /** Car volleys fired so far, so the view knows when to recoil. */
  carVolleys = 0;
  private readonly spare: Bullet[] = [];
  private carWaitMs = 0;
  private squadWaitMs = 0;

  constructor(
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly powers: PowerBook,
    private readonly combat: Combat,
  ) {}

  step(dtMs: number): void {
    this.fly(dtMs);
    this.fireCar(dtMs);
    this.fireSquad(dtMs);
  }

  private fireCar(dtMs: number): void {
    const { gun } = this.car.definition;
    this.carWaitMs -= dtMs * this.squad.fireRate;
    if (this.carWaitMs > 0) return;
    this.carWaitMs += 1000 / gun.volleysPerSecond;
    this.carVolleys += 1;
    const extra = this.powers.tier('extra_barrel');
    const barrels = gun.barrels + (extra?.barrels ?? 0);
    const firstExtra = (extra?.barrels ?? 0) / 2;
    for (let i = 0; i < barrels; i++) {
      const x = this.car.x + (i - (barrels - 1) / 2) * gun.barrelSpacing;
      const isExtra = i < firstExtra || i >= barrels - firstExtra;
      const damage = gun.damage * (isExtra ? (extra?.damageShare ?? 1) : 1);
      this.launch(x, CAR_HALF_LENGTH, gun.bulletSpeed, damage, 'car');
    }
  }

  private fireSquad(dtMs: number): void {
    const { count } = this.squad;
    const drums = this.powers.tier('war_drums')?.fireRatePerSoldier ?? 0;
    this.squadWaitMs -= dtMs * this.squad.fireRate * (1 + drums * count);
    if (this.squadWaitMs > 0) return;
    this.squadWaitMs += 1000 / SQUAD.volleysPerSecond;
    if (count === 0) return;
    const streams = count >= SQUAD.bigFrom ? SQUAD.bigStreams : SQUAD.smallStreams;
    const damage = (count * SQUAD.damagePerSecondEach) / (SQUAD.volleysPerSecond * streams.length);
    for (const lane of streams) {
      const x = this.car.x + lane * this.squad.radius;
      this.launch(x, this.squad.radius * 0.7, SQUAD.bulletSpeed, damage, 'squad');
    }
  }

  private launch(x: number, z: number, speed: number, damage: number, source: Bullet['source']): void {
    const bullet = this.spare.pop() ?? { x, z, prevZ: z, speed, damage, source };
    bullet.x = clamp(x, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH);
    bullet.z = z;
    bullet.prevZ = z;
    bullet.speed = speed;
    bullet.damage = damage;
    bullet.source = source;
    this.bullets.push(bullet);
  }

  private fly(dtMs: number): void {
    let kept = 0;
    for (const bullet of this.bullets) {
      bullet.prevZ = bullet.z;
      bullet.z += (bullet.speed * dtMs) / 1000;
      const hit = this.combat.firstHit(bullet.x, bullet.prevZ, bullet.z);
      hit?.apply(bullet.damage, bullet.source);
      if (hit !== null || bullet.z > GUN_RANGE) this.spare.push(bullet);
      else this.bullets[kept++] = bullet;
    }
    this.bullets.length = kept;
  }
}
