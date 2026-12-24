import { LANES, PLOW } from '../../content/enemies';
import { SIGHT } from '../../geometry';
import { approach } from '../enemies/Vehicles';
import { BossFight, easeOut, nearestLane, type BossPart, type BossSection, type BossStrength, type BossWorld } from './BossFight';

/** Pushes wrecks down two of three lanes, then its engine lies open until it has cooled. */
export class Plow extends BossFight<'stalk' | 'warn' | 'push' | 'exposed'> {
  readonly id = 'plow';
  /** The lane without a wreck, for this push. */
  freeLane = 1;
  private readonly body: BossPart;
  private pushesLeft = 1;
  private goalX = 0;

  constructor(world: BossWorld, strength: BossStrength) {
    super(world, strength, 'stalk', PLOW.enterMs, PLOW.dyingMs);
    this.z = SIGHT + 260;
    this.body = this.addPart(0, strength.health, 0, 0, PLOW.halfWidth, PLOW.halfLength, PLOW.closedArmor);
  }

  get enraged(): boolean {
    return this.body.health < this.body.maxHealth * PLOW.enragedBelow;
  }

  get sections(): readonly BossSection[] {
    return [{ left: this.body.health, full: this.body.maxHealth }];
  }

  protected enter(t: number): void {
    this.z = SIGHT + 260 + (PLOW.holdZ - SIGHT - 260) * easeOut(t);
  }

  protected fight(ms: number): void {
    const { warnings, ctx, hazards, rng } = this.world;
    const dt = ms / 1000;
    this.x = approach(this.x, this.goalX, PLOW.slideSpeed * dt);
    const goalZ = this.act === 'exposed' ? PLOW.exposedZ : PLOW.holdZ;
    this.z = approach(this.z, goalZ, PLOW.slideSpeed * dt);
    switch (this.act) {
      case 'stalk':
        if (this.actMs < PLOW.stalkMs) return;
        this.pushesLeft = this.enraged ? 2 : 1;
        this.aim();
        return;
      case 'warn': {
        this.blocked((x) => warnings.lane(this.attackId * 4 + x, x, PLOW.wreckHalfWidth, this.z - PLOW.halfLength, this.actMs / PLOW.warnMs));
        if (this.actMs < PLOW.warnMs) return;
        ctx.emit({ type: 'charging', by: this.id, x: this.x });
        const push = { speed: PLOW.wreckSpeed, halfWidth: PLOW.wreckHalfWidth };
        this.blocked((x) => hazards.wreck(x, this.z - PLOW.halfLength, this.body.maxHealth, push));
        this.go('push');
        return;
      }
      case 'push':
        if (this.actMs < PLOW.pushMs) return;
        this.pushesLeft -= 1;
        if (this.pushesLeft > 0) return this.aim();
        this.go('exposed');
        this.body.armor = 1;
        this.expose();
        return;
      case 'exposed':
        if (this.actMs < PLOW.exposedMs) return;
        this.body.armor = PLOW.closedArmor;
        this.goalX = rng.pick([-140, 0, 140]);
        this.go('stalk');
        return;
    }
  }

  protected partLost(): boolean {
    this.lost(0, 0, this.x, this.z);
    return true;
  }

  /** Never leaves the lane you are in free, so every push has to be answered. */
  private aim(): void {
    const { car, rng } = this.world;
    const here = nearestLane(car.x);
    this.freeLane = here === 1 ? rng.pick([0, 2]) : 1;
    this.go('warn');
    this.warn(this.x);
  }

  private blocked(each: (x: number) => void): void {
    LANES.forEach((x, lane) => {
      if (lane !== this.freeLane) each(x);
    });
  }
}
