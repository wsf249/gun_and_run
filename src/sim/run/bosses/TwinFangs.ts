import { FANGS, LANES } from '../../content/enemies';
import { BEHIND, SIGHT } from '../../geometry';
import { approach } from '../enemies/Vehicles';
import { BossFight, easeOut, nearestLane, type BossPart, type BossSection, type BossStrength, type BossWorld } from './BossFight';

type Act = 'swap' | 'aim' | 'fire' | 'chargeAim' | 'charge' | 'return';

export interface Fang {
  readonly part: BossPart;
  lane: number;
  /** In the middle of a burst, for the muzzle flashes. */
  firing: boolean;
  alive: boolean;
}

/** Two cars that take turns to fire down your lane. The one that is left gets faster, and charges. */
export class TwinFangs extends BossFight<Act> {
  readonly id = 'fangs';
  readonly fangs: readonly [Fang, Fang];
  private shooters: readonly Fang[] = [];
  private turn = 0;
  private volleysFired = 0;

  constructor(world: BossWorld, strength: BossStrength) {
    super(world, strength, 'swap', FANGS.enterMs, FANGS.dyingMs);
    this.z = SIGHT + 160;
    const fang = (index: number, lane: number): Fang => ({
      part: this.addPart(index, strength.health / 2, LANES[lane]!, 0, FANGS.halfWidth, FANGS.halfLength, 1),
      lane,
      firing: false,
      alive: true,
    });
    this.fangs = [fang(0, 0), fang(1, 2)];
  }

  get sections(): readonly BossSection[] {
    return this.fangs.map(({ part }) => ({ left: part.health, full: part.maxHealth }));
  }

  private get alive(): readonly Fang[] {
    return this.fangs.filter((fang) => fang.alive);
  }

  protected override get pace(): number {
    return super.pace * (this.alive.length === 1 ? FANGS.survivorTempo : 1);
  }

  protected enter(t: number): void {
    this.z = SIGHT + 160 + (FANGS.holdZ - SIGHT - 160) * easeOut(t);
    if (t >= 1) this.nextTurn();
  }

  protected fight(ms: number): void {
    const dt = ms / 1000;
    const { ctx, warnings, car } = this.world;
    this.fangs.forEach((fang, i) => {
      fang.part.dx = approach(fang.part.dx, LANES[fang.lane]!, 620 * dt);
      // One passes in front of the other.
      const passing = this.act === 'swap' && this.alive.length === 2;
      const aside = passing ? (i === 0 ? 1 : -1) * 78 * Math.sin(Math.min(1, this.actMs / FANGS.swapMs) * Math.PI) : 0;
      if (this.act !== 'charge' && this.act !== 'return') fang.part.dz = approach(fang.part.dz, aside, 420 * dt);
    });
    switch (this.act) {
      case 'swap':
        if (this.actMs < FANGS.swapMs) return;
        this.go('aim');
        this.warn(LANES[this.shooters[0]!.lane]!);
        return;
      case 'aim':
      case 'fire': {
        const progress = this.act === 'fire' ? 1 : this.actMs / FANGS.aimMs;
        for (const { part, lane } of this.shooters) {
          warnings.lane(this.attackId * 4 + lane, LANES[lane]!, FANGS.laneHalfWidth, part.z - FANGS.halfLength, progress);
        }
        if (this.act === 'fire') return this.fire();
        if (this.actMs < FANGS.aimMs) return;
        this.volleysFired = 0;
        for (const fang of this.shooters) fang.firing = true;
        this.go('fire');
        return;
      }
      case 'chargeAim':
      case 'charge': {
        const [fang] = this.alive;
        const lane = LANES[fang!.lane]!;
        const { part } = fang!;
        if (part.z > 0) warnings.lane(this.attackId * 4, lane, FANGS.halfWidth + 8, part.z, this.act === 'charge' ? 1 : this.actMs / FANGS.aimMs);
        if (this.act === 'chargeAim') {
          if (this.actMs < FANGS.aimMs) return;
          ctx.emit({ type: 'charging', by: this.id, x: lane });
          this.go('charge');
          return;
        }
        const before = part.z;
        part.dz -= FANGS.chargeSpeed * dt;
        this.crash(part, before);
        if (this.z + part.dz > BEHIND) return;
        fang!.lane = nearestLane(-car.x);
        part.dx = LANES[fang!.lane]!;
        part.dz = SIGHT + 120 - this.z;
        // It has jumped, so nothing should be drawn, or led, in between.
        part.x = this.x + part.dx;
        part.z = this.z + part.dz;
        this.go('return');
        return;
      }
      case 'return': {
        const { part } = this.alive[0]!;
        part.dz = approach(part.dz, 0, FANGS.chargeSpeed * dt);
        if (part.dz === 0) this.nextTurn();
        return;
      }
    }
  }

  protected partLost(part: BossPart): boolean {
    const fang = this.fangs[part.index]!;
    fang.alive = false;
    fang.firing = false;
    const left = this.alive.length;
    this.lost(part.index, left, part.x, part.z);
    if (left > 0) this.nextTurn();
    return left === 0;
  }

  private nextTurn(): void {
    this.turn += 1;
    for (const fang of this.fangs) fang.firing = false;
    const { car, rng } = this.world;
    const { alive } = this;
    const mine = nearestLane(car.x);
    if (alive.length === 1) {
      alive[0]!.lane = mine;
      this.shooters = alive;
      if (this.turn % 2 === 0) {
        this.go('chargeAim');
        this.warn(LANES[mine]!);
      } else this.go('swap');
      return;
    }
    const shooter = alive[this.turn % 2]!;
    const other = alive[(this.turn + 1) % 2]!;
    shooter.lane = mine;
    other.lane = rng.pick([0, 1, 2].filter((lane) => lane !== mine));
    this.shooters = this.turn % FANGS.bothEvery === 0 ? alive : [shooter];
    this.go('swap');
  }

  private fire(): void {
    const { shots } = this.world;
    const due = Math.min(FANGS.volleys, Math.floor((this.actMs / FANGS.fireMs) * FANGS.volleys) + 1);
    while (this.volleysFired < due) {
      this.volleysFired += 1;
      for (const { part } of this.shooters) {
        for (const side of [-1, 1]) shots.fire(part.x + side * FANGS.muzzleX, part.z - FANGS.halfLength, 0, FANGS.shotSpeed);
      }
    }
    if (this.actMs >= FANGS.fireMs) this.nextTurn();
  }

  /** Once per charge, at the moment it reaches the car's row. */
  private crash(part: BossPart, before: number): void {
    const { formation, soldiers, ctx } = this.world;
    const meets = formation.front * 0.5 + FANGS.halfLength;
    const after = this.z + part.dz;
    if (before < meets || after >= meets) return;
    const [left, right] = [part.x - FANGS.halfWidth, part.x + FANGS.halfWidth];
    const hit = soldiers.sweep({ cause: 'boss', left, right, z: 30, most: FANGS.soldiers, carDamage: FANGS.carDamage });
    if (hit) ctx.emit({ type: 'bossSlammed', id: this.id, x: part.x, z: 30 });
  }
}
