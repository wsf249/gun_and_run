import { MOLOTOV_FLIGHT_MS, MORTAR } from '../../content/powers';
import { SIM_STEP_MS } from '../../FixedStep';
import { GUN_RANGE, type Point } from '../../geometry';
import type { Foe, Target } from '../Targets';
import { Cooldown, type ActivePower, type PowerWorld } from './ActivePower';
import type { FirePatches } from './FirePatches';

/** Things in the air: each does something where it comes down. */
class Flights {
  private readonly flying: { atMs: number; land(): void }[] = [];

  constructor(private readonly world: PowerWorld) {}

  throw(what: 'shell' | 'split' | 'molotov', from: Point, to: Point, flightMs: number, land: () => void): void {
    const { ctx } = this.world;
    this.flying.push({ atMs: ctx.clock.nowMs + flightMs, land });
    ctx.emit({ type: 'lobbed', what, from, to, flightMs });
  }

  step(): void {
    const now = this.world.ctx.clock.nowMs;
    // Landing may throw more, so look again from the start each time.
    for (;;) {
      const i = this.flying.findIndex((f) => f.atMs <= now);
      if (i < 0) return;
      this.flying.splice(i, 1)[0]!.land();
    }
  }
}

/** Where a target will be after `ms`. */
function lead({ x, z, prevZ }: Target, ms: number): Point {
  return { x, z: Math.max(0, z + ((z - prevZ) * ms) / SIM_STEP_MS) };
}

/** Shells the biggest crowd, or the next barricade. */
export class MortarCrew implements ActivePower {
  readonly id = 'mortar_crew';
  private readonly cooldown = new Cooldown();
  private readonly flights: Flights;

  constructor(private readonly world: PowerWorld) {
    this.flights = new Flights(world);
  }

  get charge(): number {
    return this.cooldown.charge;
  }

  step(dtMs: number): void {
    this.flights.step();
    this.cooldown.tick(dtMs);
    const mortar = this.world.powers.tier(this.id);
    if (mortar === null || !this.cooldown.ready) return;
    const { combat, car } = this.world;
    const foes = combat.foesWithin(GUN_RANGE);
    const target = foes.length > 0 ? foes.reduce((a, b) => (crowd(b) > crowd(a) ? b : a)) : combat.nextBarricade();
    if (target === null) return this.cooldown.retrySoon();
    this.cooldown.start(mortar.everyMs);
    const to = lead(target.body, MORTAR.flightMs);
    this.flights.throw('shell', { x: car.x, z: 0 }, to, MORTAR.flightMs, () => {
      combat.blast(to, mortar.radius, mortar.damage, this.id);
      for (let i = 0; i < mortar.split; i++) this.split(to, (i / mortar.split) * Math.PI * 2, mortar.splitDamage);
    });
  }

  private split(from: Point, angle: number, damage: number): void {
    const to = { x: from.x + Math.sin(angle) * MORTAR.splitReach, z: from.z + Math.cos(angle) * MORTAR.splitReach };
    this.flights.throw('split', from, to, MORTAR.splitFlightMs, () =>
      this.world.combat.blast(to, MORTAR.splitRadius, damage, this.id),
    );
  }
}

const crowd = ({ body }: Foe): number => body.health;

/** Bottles for the nearest pack; the second one at level 3 goes to the next. */
export class Molotovs implements ActivePower {
  readonly id = 'molotovs';
  private readonly cooldown = new Cooldown();
  private readonly flights: Flights;

  constructor(
    private readonly world: PowerWorld,
    private readonly fires: FirePatches,
  ) {
    this.flights = new Flights(world);
  }

  get charge(): number {
    return this.cooldown.charge;
  }

  step(dtMs: number): void {
    this.flights.step();
    this.cooldown.tick(dtMs);
    const { combat, powers, squad, car } = this.world;
    const molotov = powers.tier(this.id);
    if (molotov === null || !this.cooldown.ready) return;
    const wall = combat.nextBarricade(THROW_RANGE);
    const foes = combat.foesWithin(THROW_RANGE);
    if (foes.length === 0 && wall !== null) foes.push(wall);
    if (foes.length === 0 || squad.soldiers === 0) return this.cooldown.retrySoon();
    this.cooldown.start(molotov.everyMs);
    for (let i = 0; i < molotov.throws; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const to = lead(foes[i % foes.length]!.body, MOLOTOV_FLIGHT_MS);
      // Two bottles for one pack land side by side.
      if (i >= foes.length) to.x += to.x > 0 ? -THROW_APART : THROW_APART;
      const from = { x: car.x + side * squad.radius * 0.7, z: squad.radius * 0.4 };
      this.flights.throw('molotov', from, to, MOLOTOV_FLIGHT_MS, () => {
        for (const foe of combat.within(to, molotov.radius * 0.6)) combat.hit(foe, molotov.impact, this.id);
        this.fires.light(to, molotov, this.id, false);
      });
    }
  }
}
const THROW_RANGE = 640;
const THROW_APART = 80;
