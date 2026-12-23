import { CRIT_DAMAGE, SQUAD } from '../content/combat';
import type { GunDefinition } from '../content/cars';
import { SIM_STEP_MS as STEP_MS } from '../FixedStep';
import { CAR_HALF_LENGTH, GUN_RANGE, RIFLE, ROAD_HALF_WIDTH, SOLDIER_EDGE, SQUAD_CORE_SLOTS, SQUAD_STRETCH, clamp, slotOffset } from '../geometry';
import type { Rng } from '../rng';
import type { Car } from './Car';
import type { CarRule } from './CarRules';
import type { Combat, Hit } from './Combat';
import type { DamageSource } from './events';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import type { Squad } from './Squad';
import type { Target } from './Targets';

/** Who fired it, which decides how it looks. What it counts as is `source`. */
export type Shooter = 'car' | 'squad' | 'turret' | 'drone';

export interface Shot {
  x: number;
  z: number;
  /** Units per second across the road; most shots fly straight. */
  vx: number;
  speed: number;
  damage: number;
  shooter: Shooter;
  source: DamageSource;
  /** Gone past this distance. */
  range: number;
  farDamage: number;
  splash: number;
  pierces: boolean;
  crit: boolean;
  /** Which soldier fired it; -1 for everything else. */
  soldier: number;
}

export interface Bullet extends Shot {
  prevX: number;
  prevZ: number;
  /** Ids it has gone through. */
  readonly struck: number[];
}

const PLAIN = { vx: 0, range: GUN_RANGE, farDamage: 1, splash: 0, pierces: false, crit: false, soldier: -1 } as const;
/** Aimed shots reach a target at least this much later, so nothing flies sideways. */
const MIN_FLIGHT_S = 0.12;

export type CarHitListener = (hit: Hit, bullet: Readonly<Bullet>) => void;

/**
 * How far through the crowd the next shooter is, as a share of it. Not the golden ratio: the places
 * lie on a golden spiral, and at 34 or 55 soldiers neighbours would fire one after another.
 */
const TURN = 0.48426;

/** The car's gun, the soldiers' rifles, and every bullet a power fires. */
export class Guns {
  readonly bullets: Bullet[] = [];
  /** Volleys and rifle shots fired so far, for whoever shows or sounds them. */
  carVolleys = 0;
  squadShots = 0;
  private readonly spare: Bullet[] = [];
  private carWaitMs = 0;
  private squadWaitMs = 0;
  /** Shares of a volley that War Drums have earned. */
  private readonly drummed = { car: 0, squad: 0 };
  private carHitListener: CarHitListener = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly powers: PowerBook,
    private readonly combat: Combat,
    private readonly rule: CarRule,
    private readonly rng: Rng,
  ) {}

  /** Called after each hit by a shot from the car's own gun. */
  onCarHit(listener: CarHitListener): void {
    this.carHitListener = listener;
  }

  step(dtMs: number): void {
    this.fly(dtMs);
    this.fireCar(dtMs);
    this.fireSquad(dtMs);
  }

  launch(shot: Shot): void {
    const { x, z } = shot;
    const bullet = this.spare.pop();
    if (bullet === undefined) {
      this.bullets.push({ ...shot, prevX: x, prevZ: z, struck: [] });
      return;
    }
    Object.assign(bullet, shot, { prevX: x, prevZ: z });
    bullet.struck.length = 0;
    this.bullets.push(bullet);
  }

  /** Fires at where a target will be by the time the shot gets there. */
  launchAt(target: Target, shot: Omit<Shot, keyof typeof PLAIN>, range: number): void {
    const closing = ((target.prevZ - target.z) * 1000) / STEP_MS;
    const flight = Math.max(MIN_FLIGHT_S, (target.z - shot.z) / (shot.speed + closing));
    const drift = ((target.x - target.prevX) * 1000) / STEP_MS;
    this.launch({ ...PLAIN, ...shot, vx: (target.x - shot.x) / flight + drift, range });
  }

  private fireCar(dtMs: number): void {
    const { gun } = this.car.definition;
    const drums = 1 + (this.powers.tier('war_drums')?.carRate ?? 0);
    this.carWaitMs -= dtMs * this.squad.fireRate * this.rule.fireRate * drums;
    if (this.carWaitMs > 0) return;
    this.carWaitMs += 1000 / gun.volleysPerSecond;
    this.carVolleys += 1;
    const source = this.isDrummed('car', drums) ? 'war_drums' : 'car';
    const extra = this.extraShots(gun);
    const extraDamage = extra === 0 ? 0 : ((this.powers.tier('extra_barrel')?.damageShare ?? 0) * gun.barrels) / extra;
    const shots = gun.barrels + extra;
    const extraLeft = Math.ceil(extra / 2);
    for (let i = 0; i < shots; i++) {
      const isExtra = i < extraLeft || i >= shots - (extra - extraLeft);
      const side = i - (shots - 1) / 2;
      const crit = gun.critChance > 0 && this.rng.chance(gun.critChance);
      const angle = shots > 1 ? (side / ((shots - 1) / 2)) * gun.spread : 0;
      this.launch({
        x: clamp(this.car.x + side * gun.barrelSpacing, -ROAD_HALF_WIDTH, ROAD_HALF_WIDTH),
        z: CAR_HALF_LENGTH,
        vx: Math.sin(angle) * gun.bulletSpeed,
        speed: Math.cos(angle) * gun.bulletSpeed,
        damage: gun.damage * this.rule.damage * (isExtra ? extraDamage : 1) * (crit ? CRIT_DAMAGE : 1),
        shooter: 'car',
        source: isExtra ? 'extra_barrel' : source,
        range: gun.range,
        farDamage: gun.farDamage,
        splash: gun.splash,
        pierces: gun.pierces,
        crit,
        soldier: -1,
      });
    }
  }

  /** Shots the car fires at once, extra barrels included. */
  get shotsPerVolley(): number {
    const { gun } = this.car.definition;
    return gun.barrels + this.extraShots(gun);
  }

  private extraShots(gun: GunDefinition): number {
    const level = this.powers.level('extra_barrel');
    return level === 0 ? 0 : gun.extraShots[level - 1]!;
  }

  /** Every shot comes from one of the soldiers on the road, who take turns. */
  private fireSquad(dtMs: number): void {
    const { soldiers, firepower } = this.squad;
    this.squadWaitMs -= dtMs;
    if (soldiers === 0) {
      this.squadWaitMs = 0;
      return;
    }
    const tier = this.powers.tier('war_drums');
    const drums = tier === null ? 1 : 1 + tier.fireRate + tier.perSoldier * soldiers;
    const tempo = this.squad.fireRate * drums;
    const shotsPerSecond = Math.min(SQUAD.mostShots, (SQUAD.shots + SQUAD.shotsEach * soldiers) * tempo);
    const damage = (firepower * tempo * this.car.definition.squadDamage) / shotsPerSecond;
    for (; this.squadWaitMs <= 0; this.squadWaitMs += 1000 / shotsPerSecond) {
      this.squadShots += 1;
      const soldier = Math.floor(((this.squadShots * TURN) % 1) * soldiers);
      const place = slotOffset(soldier, SQUAD_CORE_SLOTS);
      this.launch({
        ...PLAIN,
        x: clamp(this.car.x + place.x, -SOLDIER_EDGE, SOLDIER_EDGE) + RIFLE.x,
        z: place.z * SQUAD_STRETCH + RIFLE.z,
        vx: (-place.x * SQUAD.converge * SQUAD.bulletSpeed) / GUN_RANGE,
        speed: SQUAD.bulletSpeed,
        damage,
        shooter: 'squad',
        source: this.isDrummed('squad', drums) ? 'war_drums' : 'squad',
        soldier,
      });
      this.ctx.emit({ type: 'squadShot', soldier });
    }
  }

  /** Whether this volley or shot is one that only the drums' `rate` has made possible. */
  private isDrummed(who: 'car' | 'squad', rate: number): boolean {
    this.drummed[who] += 1 - 1 / rate;
    if (this.drummed[who] < 1) return false;
    this.drummed[who] -= 1;
    return true;
  }

  private fly(dtMs: number): void {
    const dt = dtMs / 1000;
    let kept = 0;
    this.combat.sightTargets();
    for (const bullet of this.bullets) {
      bullet.prevX = bullet.x;
      bullet.prevZ = bullet.z;
      bullet.x += bullet.vx * dt;
      bullet.z += bullet.speed * dt;
      const onRoad = bullet.z <= bullet.range && Math.abs(bullet.x) <= ROAD_HALF_WIDTH + 20;
      if (this.collide(bullet) || !onRoad) this.spare.push(bullet);
      else this.bullets[kept++] = bullet;
    }
    this.bullets.length = kept;
  }

  /** True when the bullet is spent. */
  private collide(bullet: Bullet): boolean {
    for (;;) {
      const hit = this.combat.firstHit(bullet.x, bullet.prevZ, bullet.z, bullet.struck);
      if (hit === null) return false;
      this.strike(bullet, hit);
      if (!bullet.pierces) return true;
      bullet.struck.push('foe' in hit ? hit.foe.body.id : hit.gate.id);
    }
  }

  private strike(bullet: Bullet, hit: Hit): void {
    const far = clamp(hit.z / bullet.range, 0, 1);
    const damage = bullet.damage * (1 - (1 - bullet.farDamage) * far);
    const { x, source } = bullet;
    if ('gate' in hit) this.combat.chargeGate(hit.gate, hit.side, damage, source, x);
    else if (bullet.splash > 0) this.combat.blast({ x, z: hit.z }, bullet.splash, damage, source);
    else this.combat.hit(hit.foe, damage, source, x, hit.z);
    if (bullet.shooter === 'car') this.carHitListener(hit, bullet);
  }
}
