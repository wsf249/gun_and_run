import { PACK } from '../content/combat';
import { BEHIND, CAR_HALF_LENGTH, PACK_CORE_SLOTS, clamp, crowdRadius, type Body } from '../geometry';
import type { Car } from './Car';
import type { DamageSource } from './events';
import { removeWhere } from './Gates';
import type { RunContext } from './RunContext';
import type { Soldiers } from './Soldiers';
import type { Squad } from './Squad';

export interface Pack extends Body {
  /** Raiders left. Whole, like the squad. */
  count: number;
  readonly startCount: number;
  /** Shared by the pack; a raider falls each time a full raider's worth is gone. */
  health: number;
  stunnedMs: number;
  /** Trades per second, fixed when contact starts so any clash takes about the same time. */
  tradeRate: number;
  tradeCarry: number;
  inContact: boolean;
}

export type KillListener = (count: number) => void;

/** Two crowds overlap a little before they count as touching, so the front rows really meet. */
const OVERLAP = 0.86;

export function packRadius(count: number): number {
  return crowdRadius(count, PACK_CORE_SLOTS);
}

/** The tiny allowance keeps rounding errors from leaving a raider with no health standing. */
function raidersLeft(health: number): number {
  return Math.ceil(health / PACK.health - 1e-9);
}

export class Packs {
  readonly list: Pack[] = [];
  private killListener: KillListener = () => {};

  constructor(
    private readonly ctx: RunContext,
    private readonly car: Car,
    private readonly squad: Squad,
    private readonly soldiers: Soldiers,
  ) {}

  onKilled(listener: KillListener): void {
    this.killListener = listener;
  }

  spawn(x: number, z: number, count: number): void {
    this.list.push({
      id: this.ctx.nextId(),
      x,
      z,
      prevX: x,
      prevZ: z,
      count,
      startCount: count,
      health: count * PACK.health,
      stunnedMs: 0,
      tradeRate: 0,
      tradeCarry: 0,
      inContact: false,
    });
  }

  damage(pack: Pack, amount: number, source: DamageSource, x = pack.x, z = pack.z): void {
    const dealt = Math.min(amount, pack.health);
    if (dealt <= 0) return;
    pack.health -= dealt;
    this.ctx.recordDamage(source, dealt);
    this.ctx.emit({ type: 'damage', target: 'pack', id: pack.id, x, z, amount: dealt, source });
    this.fell(pack, pack.count - raidersLeft(pack.health), false);
  }

  stun(pack: Pack, ms: number): void {
    pack.stunnedMs = Math.max(pack.stunnedMs, ms);
  }

  step(dtMs: number, roadSpeed: number): void {
    const dt = dtMs / 1000;
    for (const pack of this.list) {
      pack.prevX = pack.x;
      pack.prevZ = pack.z;
      const stunned = pack.stunnedMs > 0;
      pack.stunnedMs = Math.max(0, pack.stunnedMs - dtMs);
      pack.z -= (roadSpeed + (stunned ? 0 : PACK.runSpeed)) * dt;
      if (!stunned && pack.z > 0 && pack.z < PACK.chaseWithin) {
        const most = PACK.chaseSpeed * dt;
        pack.x += clamp(this.car.x - pack.x, -most, most);
      }
      this.meetSquad(pack, dt);
    }
    removeWhere(this.list, (pack) => pack.count === 0 || pack.z < BEHIND);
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
      const meeting = Math.min(pack.count, this.squad.count || pack.count);
      pack.tradeRate = Math.max(PACK.minTradesPerSecond, (meeting * 1000) / PACK.tradeMs);
    }
    pack.tradeCarry += pack.tradeRate * dt;
    const due = Math.min(Math.floor(pack.tradeCarry), pack.count);
    if (due === 0) return;
    pack.tradeCarry -= due;
    this.trade(pack, due);
  }

  /** One soldier for one raider. Raiders nobody is left to stop go for the car. */
  private trade(pack: Pack, raiders: number): void {
    const [x, z] = [(pack.x + this.car.x) / 2, pack.z / 2];
    const blocked = this.soldiers.lose(raiders, 'pack', x, z);
    this.soldiers.hitCar((raiders - blocked) * PACK.carDamageEach);
    // Fallen soldiers may have blown some of these raiders up already.
    const fallen = Math.min(raiders, pack.count);
    pack.health = Math.max(0, pack.health - fallen * PACK.health);
    this.fell(pack, pack.count - raidersLeft(pack.health), true);
  }

  private fell(pack: Pack, count: number, inMelee: boolean): void {
    if (count <= 0) return;
    pack.count -= count;
    this.ctx.stats.kills += count;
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
    this.killListener(count);
  }
}
