import { PACK } from '../content/combat';
import { DRUM_TRUCK, LEAPER, WEAVER, type PackKind } from '../content/enemies';
import { BEHIND, CAR_HALF_LENGTH, ROAD_HALF_WIDTH, SOLDIER_EDGE, clamp, packHalfDepth, packHalfWidth, packSlot, type Point } from '../geometry';
import { sampleCurve } from '../modes/types';
import type { Rng } from '../rng';
import type { Car } from './Car';
import type { DamageSource, Parted } from './events';
import type { Formation } from './Formation';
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
  startCount: number;
  /** The pack shares its health; a raider falls each time this much is gone. */
  readonly raiderHealth: number;
  /** Trades per second, fixed when contact starts so any clash takes about the same time. */
  tradeRate: number;
  tradeCarry: number;
  inContact: boolean;
  /** Losses the riot shields can still take from this pack; null until they meet. */
  shieldsLeft: number | null;
  spread: number;
  /** `fighting` ones have picked their fight; `passing` ones got by the squad and only run on. */
  stance: 'coming' | 'fighting' | 'passing';
}

/** Where the middle of a pack that runs past can be; at the edge of the road it is squeezed. */
const PAST_EDGE = SOLDIER_EDGE - 22;

/** Two crowds overlap a little before they count as touching, so the front rows really meet. */
const OVERLAP = 0.86;

/** Raiders of a pack, by where they stand compared to the ones that meet the squad. */
interface Meeting {
  readonly met: number;
  /** Where those are, on average. */
  readonly x: number;
  readonly left: number;
  readonly right: number;
}

/** Close enough to go for it. */
export function rushing({ stance, variant, z }: Pick<Pack, 'stance' | 'variant' | 'z'>): boolean {
  return variant === 'raider' && stance === 'coming' && z > 0 && z < PACK.rushWithin;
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
    private readonly formation: Formation,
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
    const across = (x - pack.x) / packHalfWidth(pack);
    return Math.abs(across) < 1 ? packHalfDepth(pack.count) * Math.sqrt(1 - across * across) : 0;
  }

  gapTo(pack: Pack, from: Point): number {
    const [dx, dz] = [pack.x - from.x, pack.z - from.z];
    const away = Math.hypot(dx, dz);
    if (away < 1) return -packHalfDepth(pack.count);
    // The pack's edge in this direction; from inside it is all behind you.
    return away - away / Math.hypot(dx / packHalfWidth(pack), dz / packHalfDepth(pack.count));
  }

  within(pack: Pack, at: Point, radius: number): number {
    let count = 0;
    for (let i = 0; i < pack.count; i++) {
      const { x, z } = packSlot(i, pack.spread);
      if (Math.hypot(pack.x + x - at.x, pack.z + z - at.z) < radius) count += 1;
    }
    return count;
  }

  /** `softness` divides their health. */
  spawn(x: number, z: number, count: number, variant: PackKind = 'raider', softness = 1): void {
    const raiderHealth = (sampleCurve(this.ctx.mode.raiderHealth, this.ctx.roadMs) * this.ctx.toughness) / softness;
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
      spread: PACK.spread,
      stance: 'coming',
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
    // Not those that part from a pack on the way: it has already moved for them.
    for (const pack of this.list.slice()) {
      pack.prevX = pack.x;
      pack.prevZ = pack.z;
      const stunned = pack.status.stunnedMs > 0;
      const running = stunned ? 0 : PACK.runSpeed + (rushing(pack) ? PACK.rushSpeed : 0) + (this.rallied ? DRUM_TRUCK.runSpeed : 0);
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
    if (pack.stance === 'passing') return;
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
      const reach = (rushing(pack) ? PACK.rushChase : pack.variant === 'leaper' ? LEAPER.chaseSpeed : PACK.chaseSpeed) * chase;
      pack.x += clamp(this.car.x - pack.x, -reach, reach);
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
    const reach = (defenders + packHalfDepth(pack.count)) * OVERLAP;
    const across = (pack.x - this.car.x) / ((defenders + packHalfWidth(pack)) * OVERLAP);
    const along = pack.z / reach;
    let touching = pack.count > 0 && pack.z > -defenders && across * across + along * along < 1;
    if (touching && !pack.inContact) touching = this.clash(pack);
    if (!touching) {
      pack.inContact = false;
      return;
    }
    if (pack.count === 0) return;
    const heldAt = reach * Math.sqrt(Math.max(0, 1 - across * across));
    pack.z = Math.min(heldAt, pack.z + PACK.shoveSpeed * dt);
    pack.tradeCarry += pack.tradeRate * dt;
    const due = Math.min(Math.floor(pack.tradeCarry), pack.count);
    if (due === 0) return;
    pack.tradeCarry -= due;
    this.trade(pack, due);
  }

  /** The first touch. False if everyone in the pack is far enough aside to run past. */
  private clash(pack: Pack): boolean {
    const meeting = this.meetingOf(pack);
    if (meeting.met === 0) return false;
    pack.inContact = true;
    const crushed = pack.count <= this.ctx.car.crushes;
    if (!crushed) this.part(pack, meeting);
    pack.stance = 'fighting';
    pack.spread = PACK.bunched;
    // Before anyone trades, the car itself ploughs in.
    this.ramming.hit({ group: this, body: pack });
    if (crushed && pack.count > 0) {
      this.ctx.emit({ type: 'packCrushed', x: pack.x, z: pack.z, count: pack.count });
      pack.health = 0;
      this.fell(pack, pack.count, true);
    }
    const traders = Math.min(pack.count, this.squad.soldiers || pack.count);
    // A fight that lost touch for a moment goes on at the pace it had.
    pack.tradeRate = Math.max(PACK.minTradesPerSecond, pack.tradeRate, (traders * 1000) / PACK.tradeMs);
    return true;
  }

  /** Who of a pack runs into the squad where it stands now, and how many go past on either side. */
  private meetingOf(pack: Pack): Meeting {
    if (pack.stance === 'fighting') return { met: pack.count, x: pack.x, left: 0, right: 0 };
    // Those who were let past once don't turn round for you.
    const reach = this.formation.halfWidth + (pack.stance === 'passing' ? 0 : PACK.grab);
    let [left, right, sum] = [0, 0, 0];
    for (let i = 0; i < pack.count; i++) {
      const x = clamp(pack.x + packSlot(i, pack.spread).x, -SOLDIER_EDGE, SOLDIER_EDGE);
      if (x < this.car.x - reach) left += 1;
      else if (x > this.car.x + reach) right += 1;
      else sum += x;
    }
    const met = pack.count - left - right;
    if (met === 0) return { met, x: pack.x, left, right };
    return { met, x: sum / met, left: left < PACK.leastParted ? 0 : left, right: right < PACK.leastParted ? 0 : right };
  }

  /** The ones that miss the squad go on as packs of their own, so that a half dodge costs half. */
  private part(pack: Pack, { x, left, right }: Meeting): void {
    if (left + right === 0) return;
    const gone = (left + right) * pack.raiderHealth;
    const parted = { left: this.runPast(pack, left, -1), right: this.runPast(pack, right, 1) };
    pack.count -= left + right;
    pack.startCount = pack.count;
    pack.health = Math.max(pack.raiderHealth * (pack.count - 1) + 1e-3, pack.health - gone);
    pack.x = pack.prevX = x;
    this.ctx.emit({ type: 'packParted', id: pack.id, met: pack.count, ...parted });
  }

  private runPast(from: Pack, count: number, side: 1 | -1): Parted | null {
    if (count === 0) return null;
    const id = this.ctx.nextId();
    const x = clamp(this.car.x + side * (this.formation.halfWidth + PACK.grab + packHalfWidth({ count, spread: PACK.bunched })), -PAST_EDGE, PAST_EDGE);
    const health = count * from.raiderHealth;
    const { slowMs, slowBy, stunnedMs } = from.status;
    this.list.push({ ...from, id, x, prevX: x, count, startCount: count, health, maxHealth: health, status: { ...newStatus(), slowMs, slowBy, stunnedMs }, airMs: 0, inContact: false, spread: PACK.bunched, stance: 'passing' });
    return { id, count };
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
