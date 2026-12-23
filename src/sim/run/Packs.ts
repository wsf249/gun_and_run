import { PACK } from '../content/combat';
import { DRUM_TRUCK, LEAPER, WEAVER, type PackKind } from '../content/enemies';
import { BEHIND, CAR_HALF_LENGTH, PACK_CORE_SLOTS, ROAD_HALF_WIDTH, clamp, crowdRadius, type Point } from '../geometry';
import { sampleCurve } from '../modes/types';
import type { Rng } from '../rng';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { removeWhere } from './Gates';
import type { PowerBook } from './PowerBook';
import type { Ramming } from './Ramming';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';
import { newStatus, slowFactor, type Target, type TargetGroup, type TargetRank } from './Targets';

export interface Pack extends Target {
  /** Raiders left. Whole, like the squad. */
  count: number;
  readonly variant: PackKind;
  /** Time until a leaper pack jumps again. */
  leapMs: number;
  /** Left of the jump it is in; 0 on the ground. */
  airMs: number;
  /** Where the jump ends, or the middle of a weaver's sway. */
  goalX: number;
  swayMs: number;
  readonly startCount: number;
  /** The pack shares its health; a raider falls each time this much is gone. */
  readonly raiderHealth: number;
  /** Trades per second, fixed when contact starts so any clash takes about the same time. */
  tradeRate: number;
  tradeCarry: number;
  inContact: boolean;
  /** Losses the riot shields can still take from this pack; null until they meet. */
  shieldsLeft: number | null;
}

/** Two crowds overlap a little before they count as touching, so the front rows really meet. */
const OVERLAP = 0.86;

export function packRadius(count: number): number {
  return crowdRadius(count, PACK_CORE_SLOTS);
}

/** The tiny allowance keeps rounding errors from leaving a raider with no health standing. */
function raidersLeft(pack: Pack): number {
  return Math.ceil(pack.health / pack.raiderHealth - 1e-9);
}

export class Packs implements TargetGroup<Pack> {
  readonly kind = 'pack';
  readonly list: Pack[] = [];
  /** A drum truck is beating: everyone runs faster. */
  rallied = false;

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
    private readonly powers: PowerBook,
    private readonly ramming: Ramming,
    private readonly rng: Rng,
  ) {}

  rankOf(): TargetRank {
    return 'raiders';
  }

  halfDepthAt(pack: Pack, x: number): number {
    // Bullets pass under a pack in the air.
    if (pack.airMs > 0) return 0;
    const r = packRadius(pack.count);
    const dx = x - pack.x;
    return Math.abs(dx) < r ? Math.sqrt(r * r - dx * dx) : 0;
  }

  gapTo(pack: Pack, from: Point): number {
    return Math.hypot(pack.x - from.x, pack.z - from.z) - packRadius(pack.count);
  }

  spawn(x: number, z: number, count: number, variant: PackKind = 'raider'): void {
    const raiderHealth = sampleCurve(this.ctx.mode.raiderHealth, this.ctx.roadMs) * this.ctx.toughness;
    this.list.push({
      id: this.ctx.nextId(),
      x,
      z,
      prevX: x,
      prevZ: z,
      count,
      variant,
      leapMs: LEAPER.everyMs * this.rng.float(0.5, 1),
      airMs: 0,
      goalX: x,
      swayMs: 0,
      startCount: count,
      raiderHealth,
      health: count * raiderHealth,
      maxHealth: count * raiderHealth,
      status: newStatus(),
      tradeRate: 0,
      tradeCarry: 0,
      inContact: false,
      shieldsLeft: null,
    });
  }

  damage(pack: Pack, amount: number, source: DamageSource, x = pack.x, z = pack.z): void {
    const dealt = Math.min(amount, pack.health);
    if (dealt <= 0) return;
    pack.health -= dealt;
    this.ctx.recordDamage(source, dealt);
    this.ctx.emit({ type: 'damage', target: 'pack', id: pack.id, x, z, amount: dealt, source });
    this.fell(pack, pack.count - raidersLeft(pack), false);
  }

  step(dtMs: number, roadSpeed: number): void {
    const dt = dtMs / 1000;
    for (const pack of this.list) {
      pack.prevX = pack.x;
      pack.prevZ = pack.z;
      const stunned = pack.status.stunnedMs > 0;
      const running = stunned ? 0 : PACK.runSpeed + (this.rallied ? DRUM_TRUCK.runSpeed : 0);
      pack.z -= (roadSpeed + running) * slowFactor(pack.status) * dt;
      if (!stunned) this.runAside(pack, dtMs * slowFactor(pack.status));
      this.meetSquad(pack, dt);
    }
    removeWhere(this.list, (pack) => pack.count === 0 || pack.z < BEHIND);
  }

  /** Everyone left on the road drops out at once: their boss is dead. */
  rout(): void {
    for (const pack of this.list) {
      this.ctx.emit({ type: 'packBeaten', id: pack.id, x: pack.x, z: pack.z, size: pack.startCount, inMelee: false });
    }
    this.list.length = 0;
  }

  /** How each kind moves across the road. */
  private runAside(pack: Pack, ms: number): void {
    const dt = ms / 1000;
    const near = pack.z > 0 && pack.z < PACK.chaseWithin;
    const chase = (this.rallied ? DRUM_TRUCK.chase : 1) * dt;
    if (pack.variant === 'leaper' && !pack.inContact && (pack.airMs > 0 || pack.z > LEAPER.stopZ)) {
      this.leap(pack, ms);
    } else if (pack.variant === 'weaver' && !pack.inContact && pack.z > 0) {
      pack.swayMs += ms;
      if (near) pack.goalX += clamp(this.car.x - pack.goalX, -WEAVER.chaseSpeed * chase, WEAVER.chaseSpeed * chase);
      const reach = ROAD_HALF_WIDTH - 60;
      pack.x = clamp(pack.goalX + Math.sin((pack.swayMs / WEAVER.periodMs) * Math.PI * 2) * WEAVER.reach, -reach, reach);
    } else if (near) {
      pack.x += clamp(this.car.x - pack.x, -PACK.chaseSpeed * chase, PACK.chaseSpeed * chase);
    }
  }

  private leap(pack: Pack, ms: number): void {
    if (pack.airMs > 0) {
      pack.x += ((pack.goalX - pack.x) * Math.min(ms, pack.airMs)) / pack.airMs;
      pack.airMs = Math.max(0, pack.airMs - ms);
      return;
    }
    pack.leapMs -= ms;
    if (pack.leapMs > 0 || pack.z > LEAPER.startZ) return;
    pack.leapMs = LEAPER.everyMs;
    pack.airMs = LEAPER.airMs;
    const reach = ROAD_HALF_WIDTH - 70;
    // Away from the nearer edge, or it would soon have nowhere to go.
    const side = Math.abs(pack.x) > reach - LEAPER.reach ? -Math.sign(pack.x) : this.rng.chance(0.5) ? 1 : -1;
    pack.goalX = clamp(pack.x + side * LEAPER.reach, -reach, reach);
    this.ctx.emit({ type: 'packLeapt', id: pack.id });
  }

  private meetSquad(pack: Pack, dt: number): void {
    const defenders = this.squad.radius || CAR_HALF_LENGTH;
    const reach = (defenders + packRadius(pack.count)) * OVERLAP;
    const dx = pack.x - this.car.x;
    const touching = pack.count > 0 && pack.z > -defenders && dx * dx + pack.z * pack.z < reach * reach;
    if (!touching) {
      pack.inContact = false;
      return;
    }
    const heldAt = Math.sqrt(reach * reach - dx * dx);
    pack.z = Math.min(heldAt, pack.z + PACK.shoveSpeed * dt);
    if (!pack.inContact) {
      pack.inContact = true;
      this.collide(pack);
      if (pack.count === 0) return;
      const meeting = Math.min(pack.count, this.squad.soldiers || pack.count);
      pack.tradeRate = Math.max(PACK.minTradesPerSecond, (meeting * 1000) / PACK.tradeMs);
    }
    pack.tradeCarry += pack.tradeRate * dt;
    const due = Math.min(Math.floor(pack.tradeCarry), pack.count);
    if (due === 0) return;
    pack.tradeCarry -= due;
    this.trade(pack, due);
  }

  /** The first touch: before anyone trades, the car itself ploughs in. */
  private collide(pack: Pack): void {
    this.ramming.hit({ group: this, body: pack });
    if (pack.count === 0 || pack.count > this.ctx.car.crushes) return;
    this.ctx.emit({ type: 'packCrushed', x: pack.x, z: pack.z, count: pack.count });
    pack.health = 0;
    this.fell(pack, pack.count, true);
  }

  /** One soldier for one raider. Raiders nobody is left to stop go for the car. */
  private trade(pack: Pack, raiders: number): void {
    const [x, z] = [(pack.x + this.car.x) / 2, pack.z / 2];
    const shielded = this.shield(pack, raiders, x, z);
    const blocked = shielded + this.soldiers.lose(raiders - shielded, 'pack', x, z);
    this.soldiers.hitCar((raiders - blocked) * PACK.carDamageEach * this.ctx.car.raiderDamage, x, z);
    // Fallen soldiers may have blown some of these raiders up already.
    const fallen = Math.min(raiders, pack.count);
    pack.health = Math.max(0, pack.health - fallen * pack.raiderHealth);
    this.fell(pack, pack.count - raidersLeft(pack), true);
  }

  /** Riot shields hold off the first few of every pack. Returns how many. */
  private shield(pack: Pack, raiders: number, x: number, z: number): number {
    const shields = this.powers.tier('riot_shields');
    if (shields === null || this.squad.soldiers === 0) return 0;
    pack.shieldsLeft ??= shields.absorbs;
    const held = Math.min(raiders, pack.shieldsLeft);
    pack.shieldsLeft -= held;
    if (held > 0) this.ctx.emit({ type: 'blocked', by: 'riot_shields', x, z });
    return held;
  }

  private fell(pack: Pack, count: number, inMelee: boolean): void {
    if (count <= 0) return;
    pack.count -= count;
    this.ctx.stats.kills += count;
    this.ctx.countKill(pack.variant, count);
    if (pack.count === 0) {
      pack.health = 0;
      this.ctx.emit({
        type: 'packBeaten',
        id: pack.id,
        x: pack.x,
        z: pack.z,
        size: pack.startCount,
        inMelee,
      });
    }
    this.ctx.felled({ rank: 'raiders', count, x: pack.x, z: pack.z, last: pack.count === 0 });
  }
}
