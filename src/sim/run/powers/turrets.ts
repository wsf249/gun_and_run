import { CAR_HALF_LENGTH, SQUAD_CORE_SLOTS, crowdRadius, type Point } from '../../geometry';
import type { Foe } from '../Targets';
import { Cooldown, type ActivePower, type PowerWorld } from './ActivePower';

const BULLET_SPEED = 1250;
/** Nothing closer than this: shots couldn't turn that far. */
const TOO_CLOSE = 70;

export type Side = -1 | 1;

/** Two turrets that take what the main gun, which only fires ahead, can't reach. */
export class SideGuns implements ActivePower {
  readonly id = 'side_guns';
  readonly charge = 1;
  /** Shots fired by the left and right turret, and where each last aimed; for the view. */
  readonly shots: Record<Side, number> = { [-1]: 0, 1: 0 };
  readonly aim: Record<Side, number> = { [-1]: 0, 1: 0 };
  private readonly cooldowns: Record<Side, Cooldown> = { [-1]: new Cooldown(), 1: new Cooldown() };

  constructor(private readonly world: PowerWorld) {}

  step(dtMs: number): void {
    const guns = this.world.powers.tier(this.id);
    if (guns === null) return;
    for (const side of [-1, 1] as const) {
      const cooldown = this.cooldowns[side];
      cooldown.tick(dtMs);
      if (!cooldown.ready) continue;
      const target = this.pick(side, guns.range, guns.hitsMissiles);
      if (target === null) {
        cooldown.retrySoon();
        this.aim[side] = 0;
        continue;
      }
      cooldown.start(1000 / guns.shotsPerSecond);
      this.fire(target, side, guns.damage, guns.range);
    }
  }

  private fire(target: Foe, side: Side, damage: number, range: number): void {
    const { car, combat, guns } = this.world;
    const { body, group } = target;
    const from = { x: car.x + side * TURRET_X, z: CAR_HALF_LENGTH * 0.4 };
    this.shots[side] += 1;
    this.aim[side] = Math.atan2(body.x - from.x, body.z - from.z);
    if (group.rankOf(body) === 'missile') {
      // Bullets fly past missiles, so this one hits at once.
      combat.hit(target, damage, this.id);
      this.world.ctx.emit({ type: 'streak', from, to: { x: body.x, z: body.z }, source: this.id });
      return;
    }
    const shot = { ...from, speed: BULLET_SPEED, damage, shooter: 'turret', source: this.id } as const;
    // A barricade spans the road, so there is no need to aim at its middle.
    if (group.rankOf(body) === 'object') guns.launchAt({ ...body, x: from.x, prevX: from.x }, shot, range);
    else guns.launchAt(body, shot, range);
  }

  /** Its own side first, nearest first. Whatever the car already shoots at comes last. */
  private pick(side: Side, range: number, hitsMissiles: boolean): Foe | null {
    const { car, combat } = this.world;
    const missile = hitsMissiles ? combat.missilesWithin(range)[0] : undefined;
    if (missile !== undefined) return missile;
    const foes = combat.foesWithin(range).filter(({ body }) => body.z > TOO_CLOSE);
    const beside = foes.find(({ body }) => (body.x - car.x) * side > OWN_LANE);
    return beside ?? foes[0] ?? combat.nextBarricade(range);
  }
}
const TURRET_X = 26;
const OWN_LANE = 40;

/** Circles the squad and shoots the nearest enemy, whichever side it is on. */
export class DroneWingman implements ActivePower {
  readonly id = 'drone_wingman';
  readonly charge = 1;
  shots = 0;
  private angle = 0;
  private readonly cooldown = new Cooldown();

  constructor(private readonly world: PowerWorld) {}

  /** Relative to the car. */
  get offset(): Point {
    const reach = Math.min(crowdRadius(40, SQUAD_CORE_SLOTS), Math.max(MIN_ORBIT, this.world.squad.radius));
    return { x: Math.sin(this.angle) * reach, z: Math.cos(this.angle) * reach * 0.8 };
  }

  step(dtMs: number): void {
    const { powers, combat, car, guns } = this.world;
    const drone = powers.tier(this.id);
    if (drone === null) return;
    this.angle += dtMs * 0.0017;
    this.cooldown.tick(dtMs);
    if (!this.cooldown.ready) return;
    const near = combat.foesWithin(drone.range).find(({ body }) => body.z > TOO_CLOSE + 60);
    const target = near ?? combat.nextBarricade(drone.range);
    if (target === null) return this.cooldown.retrySoon();
    this.cooldown.start(1000 / drone.shotsPerSecond);
    this.shots += 1;
    const { x, z } = this.offset;
    const shot = { x: car.x + x, z, speed: BULLET_SPEED, damage: drone.damage, shooter: 'drone', source: this.id } as const;
    guns.launchAt(target.body, shot, drone.range);
  }
}
const MIN_ORBIT = 84;
