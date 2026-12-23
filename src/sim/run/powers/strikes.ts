import { GUN_RANGE, SIGHT, type Point } from '../../geometry';
import { slow, stun, type Foe } from '../Targets';
import { Cooldown, type ActivePower, type PowerWorld } from './ActivePower';

const at = ({ body }: Foe): Point => ({ x: body.x, z: body.z });

/** Lightning on the nearest few. */
export class TeslaCoil implements ActivePower {
  readonly id = 'tesla_coil';
  private readonly cooldown = new Cooldown();

  constructor(private readonly world: PowerWorld) {}

  get charge(): number {
    return this.cooldown.charge;
  }

  step(dtMs: number): void {
    const { combat, ctx, powers } = this.world;
    const tesla = powers.tier(this.id);
    this.cooldown.tick(dtMs);
    if (tesla === null || !this.cooldown.ready) return;
    const foes = combat.foesWithin(GUN_RANGE).slice(0, tesla.targets);
    const wall = combat.nextBarricade();
    if (foes.length === 0 && wall !== null) foes.push(wall);
    if (foes.length === 0) return this.cooldown.retrySoon();
    this.cooldown.start(tesla.everyMs);
    ctx.emit({ type: 'teslaStrike', points: foes.map(at) });
    // With fewer foes than bolts the rest strike the same ones again.
    for (let i = 0; i < tesla.targets; i++) {
      const foe = foes[i % foes.length]!;
      if (tesla.stunMs > 0) stun(foe.body.status, tesla.stunMs);
      combat.hit(foe, tesla.damage, this.id);
    }
  }
}

/** Slows everything in sight. Waits for something worth slowing. */
export class EmpPulse implements ActivePower {
  readonly id = 'emp_pulse';
  private readonly cooldown = new Cooldown();

  constructor(private readonly world: PowerWorld) {}

  get charge(): number {
    return this.cooldown.charge;
  }

  step(dtMs: number): void {
    const { combat, ctx, powers } = this.world;
    const emp = powers.tier(this.id);
    this.cooldown.tick(dtMs);
    if (emp === null || !this.cooldown.ready) return;
    const foes = combat.foesWithin(SIGHT);
    const wall = combat.nextBarricade();
    if (wall === null && !foes.some((foe) => foe.body.z < CLOSE_ENOUGH || foe.group.rankOf(foe.body) !== 'raiders')) return this.cooldown.retrySoon();
    this.cooldown.start(emp.everyMs);
    ctx.emit({ type: 'empPulse', slowMs: emp.slowMs });
    if (foes.length === 0 && wall !== null) foes.push(wall);
    for (const foe of foes) {
      slow(foe.body.status, emp.slowMs, emp.slowBy);
      if (emp.disarms && foe.group.rankOf(foe.body) !== 'raiders') foe.body.status.disarmedMs = emp.slowMs;
      combat.hit(foe, emp.damage, this.id);
    }
  }
}
const CLOSE_ENOUGH = 760;

/** One shot per ten soldiers at whatever is toughest. They fire one after another. */
export class Sharpshooters implements ActivePower {
  readonly id = 'sharpshooters';
  private readonly cooldown = new Cooldown();
  private readonly nextShot = new Cooldown();
  private shotsLeft = 0;

  constructor(private readonly world: PowerWorld) {}

  get charge(): number {
    return this.cooldown.charge;
  }

  step(dtMs: number): void {
    const { powers, squad } = this.world;
    const snipers = powers.tier(this.id);
    this.cooldown.tick(dtMs);
    this.nextShot.tick(dtMs);
    if (snipers === null) return;
    if (this.cooldown.ready) {
      this.shotsLeft = Math.min(squad.soldiers, Math.max(1, Math.floor(squad.soldiers / snipers.soldiersPerShot)));
      if (this.shotsLeft === 0 || this.toughest() === null) {
        this.shotsLeft = 0;
        return this.cooldown.retrySoon();
      }
      this.cooldown.start(snipers.everyMs);
    }
    if (this.shotsLeft === 0 || !this.nextShot.ready) return;
    this.shotsLeft -= 1;
    this.nextShot.start(SNIPER_GAP_MS);
    this.shoot(snipers.damage, snipers.pierces);
  }

  private toughest(): Foe | null {
    const foes = this.world.combat.foesWithin(GUN_RANGE);
    if (foes.length === 0) return this.world.combat.nextBarricade();
    return foes.reduce((a, b) => (b.body.health > a.body.health ? b : a));
  }

  private shoot(damage: number, pierces: boolean): void {
    const { combat, ctx, car, squad } = this.world;
    const target = this.toughest();
    if (target === null) return;
    const side = this.shotsLeft % 2 === 0 ? -1 : 1;
    const from = { x: car.x + side * squad.radius * 0.6, z: 0 };
    const { x, z } = target.body;
    const end = pierces ? SIGHT : z;
    const slope = z > 1 ? (x - from.x) / z : 0;
    ctx.emit({ type: 'sniperShot', from, to: { x: from.x + slope * end, z: end }, pierces });
    combat.hit(target, damage, this.id);
    if (!pierces) return;
    for (const foe of combat.foesWithin(SIGHT)) {
      const { group, body } = foe;
      const crossesAt = from.x + slope * body.z;
      if (body !== target.body && group.halfDepthAt(body, crossesAt) > 0) combat.hit(foe, damage, this.id);
    }
  }
}
const SNIPER_GAP_MS = 90;
