import { SALVAGE, type PowerId } from '../content/powers';
import type { Hit } from './Combat';
import type { Guard } from './Guard';
import type { Bullet } from './Guns';
import type { ActivePower, PowerWorld } from './powers/ActivePower';
import { FirePatches } from './powers/FirePatches';
import { Molotovs, MortarCrew } from './powers/lobs';
import { Mines } from './powers/Mines';
import { NitroLance } from './powers/NitroLance';
import { OilFire } from './powers/OilFire';
import { SawBlades } from './powers/SawBlades';
import { EmpPulse, Sharpshooters, TeslaCoil } from './powers/strikes';
import { DroneWingman, SideGuns } from './powers/turrets';
import type { Felled } from './RunContext';
import type { Soldiers } from './Soldiers';

/**
 * Everything powers do besides changing a number. Powers with a life of their own are classes in
 * `powers/`; the ones that only answer a kill, a hit or a loss are the short methods here.
 */
export class PowerEffects {
  readonly fires: FirePatches;
  readonly mines: Mines;
  readonly lance: NitroLance;
  readonly blades: SawBlades;
  readonly sideGuns: SideGuns;
  readonly drone: DroneWingman;
  private readonly oil: OilFire;
  private readonly active: readonly ActivePower[];
  private killCarry = 0;
  /** Health the salvage crew may still hand out right now. */
  private salvageBudget = 0;

  constructor(
    private readonly world: PowerWorld,
    private readonly soldiers: Soldiers,
    private readonly guard: Guard,
  ) {
    this.fires = new FirePatches(world);
    this.mines = new Mines(world);
    this.lance = new NitroLance(world);
    this.blades = new SawBlades(world);
    this.sideGuns = new SideGuns(world);
    this.drone = new DroneWingman(world);
    this.oil = new OilFire(world, this.fires);
    this.active = [
      this.mines,
      this.lance,
      this.blades,
      this.sideGuns,
      this.drone,
      this.oil,
      new TeslaCoil(world),
      new EmpPulse(world),
      new Sharpshooters(world),
      new MortarCrew(world),
      new Molotovs(world, this.fires),
    ];
    world.ctx.onFelled((felled) => {
      this.recruit(felled);
      this.salvage(felled);
    });
    world.guns.onCarHit((hit, bullet) => this.carHit(hit, bullet));
    soldiers.onFallen((count, x, z) => this.lastStand(count, x, z));
    guard.onPlateBroken(() => this.shrapnel());
  }

  step(dtMs: number, roadSpeed: number): void {
    const salvage = this.world.powers.tier('salvage_crew');
    if (salvage !== null) {
      const earned = this.salvageBudget + (salvage.perSecond * dtMs) / 1000;
      this.salvageBudget = Math.min(salvage.perSecond, earned);
    }
    for (const power of this.active) power.step(dtMs, roadSpeed);
    this.fires.step(dtMs, roadSpeed);
  }

  /** 0–1 for the ring round a power's icon; 1 is ready, or simply always on. */
  chargeOf(id: PowerId): number {
    const { powers } = this.world;
    if (id === 'plating') {
      const plating = powers.tier(id);
      return plating === null || this.guard.plates > 0 ? 1 : 1 - this.guard.plateMs / plating.rechargeMs;
    }
    if (id === 'drone_wingman') {
      const everyMs = powers.tier(id)?.blockEveryMs ?? 0;
      return everyMs === 0 ? 1 : 1 - this.guard.droneMs / everyMs;
    }
    if (id === 'recruiter') return this.killCarry / (powers.tier(id)?.kills ?? 1);
    return this.active.find((power) => power.id === id)?.charge ?? 1;
  }

  private recruit({ rank, count }: Felled): void {
    const recruiter = this.world.powers.tier('recruiter');
    if (recruiter === null) return;
    if (rank === 'raiders') {
      this.killCarry += count;
      const recruits = Math.floor(this.killCarry / recruiter.kills);
      this.killCarry -= recruits * recruiter.kills;
      this.soldiers.gain(recruits, 'recruiter');
    } else if (rank === 'vehicle') {
      this.soldiers.gain(recruiter.vehicleBonus, 'recruiter');
    } else if (rank === 'elite' || rank === 'boss') {
      this.soldiers.gain(recruiter.eliteBonus, 'recruiter');
    }
  }

  private salvage({ rank, count, x, z }: Felled): void {
    const salvage = this.world.powers.tier('salvage_crew');
    if (salvage === null || rank === 'object' || rank === 'missile') return;
    const kills = rank === 'raiders' ? count : SALVAGE.killsPerVehicle;
    const repair = Math.min(this.salvageBudget, kills * salvage.perKill);
    this.salvageBudget -= repair;
    const { car, ctx } = this.world;
    const before = car.health + car.shield;
    const spare = car.repair(repair);
    car.shield = Math.max(car.shield, Math.min(salvage.shield, car.shield + spare));
    const amount = car.health + car.shield - before;
    if (amount > 0) ctx.emit({ type: 'salvaged', x, z, amount });
  }

  private lastStand(count: number, x: number, z: number): void {
    const stand = this.world.powers.tier('last_stand');
    if (stand !== null) this.world.combat.blast({ x, z }, stand.radius, stand.damage * count, 'last_stand', stand);
  }

  private shrapnel(): void {
    const plating = this.world.powers.tier('plating');
    if (plating === null || plating.shrapnel === 0) return;
    this.world.combat.blast({ x: this.world.car.x, z: 0 }, plating.radius, plating.shrapnel, 'plating');
  }

  private carHit(hit: Hit, bullet: Readonly<Bullet>): void {
    if (!('foe' in hit)) return;
    this.oil.onCarHit({ x: bullet.x, z: hit.z });
    this.ricochet(hit, bullet);
  }

  /** Jumps to the nearest other enemy; within a pack, to the next raider. */
  private ricochet(hit: Extract<Hit, { foe: unknown }>, bullet: Readonly<Bullet>): void {
    const { powers, combat, ctx } = this.world;
    const bounce = powers.tier('ricochet');
    if (bounce === null) return;
    let from = { x: bullet.x, z: hit.z };
    const visited = [hit.foe.body];
    for (let i = 0; i < bounce.bounces; i++) {
      const others = combat.foesWithin(from.z + bounce.reach).filter(({ body }) => !visited.includes(body));
      const next = others.find(({ body, group }) => group.gapTo(body, from) < bounce.reach);
      const { foe } = hit;
      const inPack = next === undefined && foe.group.rankOf(foe.body) === 'raiders' && foe.body.health > 0;
      const target = next ?? (inPack ? foe : null);
      if (target === null) return;
      visited.push(target.body);
      // Inside one pack, bounce from one edge of it to the other.
      const aside = inPack ? (i % 2 === 0 ? -1 : 1) * Math.sign(from.x - foe.body.x || 1) * IN_PACK_HOP : 0;
      const to = { x: target.body.x + aside, z: target.body.z };
      ctx.emit({ type: 'streak', from, to, source: 'ricochet' });
      combat.hit(target, bullet.damage * bounce.share, 'ricochet', to.x, to.z);
      from = to;
    }
  }
}
const IN_PACK_HOP = 34;
