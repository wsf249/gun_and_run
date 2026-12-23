import { BOSS_RUSH, LANES, type BossId } from '../../content/enemies';
import { clamp } from '../../geometry';
import type { DamageSource } from '../events';
import type { Bombs } from '../enemies/Bombs';
import type { EnemyShots } from '../enemies/EnemyShots';
import type { EnemyWorld } from '../enemies/EnemyWorld';
import type { Hazards } from '../enemies/Hazards';
import { newStatus, type Target } from '../Targets';

/** How hard this meeting is. The same boss comes back later with bigger numbers. */
export interface BossStrength {
  /** All parts together. */
  readonly health: number;
  /** Speeds up attacks and shortens warnings; 1 is normal. */
  readonly tempo: number;
}

export interface BossWorld extends EnemyWorld {
  readonly bombs: Bombs;
  readonly shots: EnemyShots;
  readonly hazards: Hazards;
  /** Raiders in a pack of this share of the mode's usual size, leaning towards what the squad can take. */
  packSize(share: number): number;
  /** Sends a gate pair with soldiers down the road. */
  offerGates(): void;
}

/** Something on a boss that can be hit. */
export interface BossPart extends Target {
  readonly index: number;
  /** From the middle of the boss. */
  dx: number;
  dz: number;
  readonly halfWidth: number;
  readonly halfLength: number;
  /** Share of the damage that gets through. */
  armor: number;
}

/** One stretch of the health bar. */
export interface BossSection {
  readonly left: number;
  readonly full: number;
}

export type BossPhase = 'entering' | 'fighting' | 'dying' | 'gone';

/** Not even a stunned, slowed and disarmed boss is slower than this. */
const SLOWEST = 0.45;

/**
 * One meeting with an elite or the final boss. Each boss is a loop of acts: `act` names what it is
 * doing, `actMs` how long it has been at it.
 */
export abstract class BossFight<Act extends string = string> {
  abstract readonly id: BossId;
  /** What can be hit right now. Parts leave the list as they are destroyed. */
  readonly parts: BossPart[] = [];
  phase: BossPhase = 'entering';
  phaseMs = 0;
  act: Act;
  actMs = 0;
  /** Middle of the boss. */
  x = 0;
  z = 0;
  prevX = 0;
  prevZ = 0;
  /** Time spent fighting. */
  fightMs = 0;
  protected attackId = 0;

  constructor(
    protected readonly world: BossWorld,
    readonly strength: BossStrength,
    firstAct: Act,
    private readonly enterMs: number,
    private readonly dyingMs: number,
  ) {
    this.act = firstAct;
  }

  abstract get sections(): readonly BossSection[];
  /** The way in, `t` from 0 to 1. */
  protected abstract enter(t: number, dtMs: number): void;
  protected abstract fight(dtMs: number): void;
  /** A part has just run out of health. Returns true if that was the end of the boss. */
  protected abstract partLost(part: BossPart): boolean;
  /** Set where the parts are after the boss has moved. */
  protected placeParts(): void {
    for (const part of this.parts) {
      part.prevX = part.x;
      part.prevZ = part.z;
      part.x = this.x + part.dx;
      part.z = this.z + part.dz;
    }
  }

  step(dtMs: number): void {
    this.prevX = this.x;
    this.prevZ = this.z;
    this.phaseMs += dtMs;
    if (this.phase === 'entering') {
      const t = Math.min(1, this.phaseMs / this.enterMs);
      this.enter(t, dtMs);
      if (t >= 1) this.begin('fighting');
    } else if (this.phase === 'fighting') {
      this.fightMs += dtMs;
      const ms = dtMs * this.pace;
      this.actMs += ms;
      this.fight(ms);
    } else if (this.phase === 'dying' && this.phaseMs >= this.dyingMs) {
      this.begin('gone');
    }
    this.placeParts();
  }

  /** Returns what it really cost, or 0 where nothing gets through. */
  hurt(part: BossPart, amount: number, source: DamageSource, x?: number, z?: number): number {
    if (this.phase !== 'fighting') return 0;
    const dealt = Math.min(part.health, amount * part.armor * this.softness);
    part.health -= dealt;
    const { ctx } = this.world;
    ctx.recordDamage(source, dealt);
    ctx.emit({ type: 'damage', target: 'boss', id: part.id, x: x ?? part.x, z: z ?? part.z, amount: dealt, source });
    if (part.armor < 1 && x !== undefined) ctx.emit({ type: 'deflected', x, z: z ?? part.z });
    if (part.health > 0) return dealt;
    this.parts.splice(this.parts.indexOf(part), 1);
    if (this.partLost(part)) this.begin('dying');
    return dealt;
  }

  /** Seconds that the fight has gone on for too long. */
  private get overtime(): number {
    return Math.max(0, this.fightMs - this.rushAfterMs) / 1000;
  }

  /** How much more every hit does, to the boss and to the raiders it calls: a wall of them must not hold for ever. */
  protected get softness(): number {
    return 1 + this.overtime * BOSS_RUSH.damagePerSecond;
  }

  protected get rushAfterMs(): number {
    return BOSS_RUSH.afterMs;
  }

  /** How fast its acts go by: quicker in tougher meetings, slower while something has hold of it. */
  protected get pace(): number {
    let held = 1;
    for (const { status } of this.parts) {
      const slowed = status.slowMs > 0 ? 1 - status.slowBy / 2 : 1;
      const stunned = status.stunnedMs > 0 ? 0.6 : 1;
      const disarmed = status.disarmedMs > 0 ? 0.7 : 1;
      held = Math.min(held, slowed * stunned * disarmed);
    }
    const rush = Math.min(BOSS_RUSH.mostTempo, 1 + this.overtime * BOSS_RUSH.tempoPerSecond);
    return Math.max(SLOWEST, held) * this.strength.tempo * rush;
  }

  protected addPart(index: number, health: number, dx: number, dz: number, halfWidth: number, halfLength: number, armor: number): BossPart {
    const [x, z] = [this.x + dx, this.z + dz];
    const id = this.world.ctx.nextId();
    const part: BossPart = {
      id, index, x, z, prevX: x, prevZ: z, dx, dz, halfWidth, halfLength, armor,
      health, maxHealth: health, status: newStatus(),
    };
    this.parts.push(part);
    return part;
  }

  protected go(act: Act): void {
    this.act = act;
    this.actMs = 0;
  }

  /** Announces an attack and gives its warning strips an id of their own. */
  protected warn(x: number): void {
    const { ctx } = this.world;
    this.attackId = ctx.nextId();
    ctx.emit({ type: 'warning', by: this.id, x });
  }

  protected expose(): void {
    this.world.ctx.emit({ type: 'bossExposed', id: this.id, x: this.x, z: this.z });
  }

  protected lost(index: number, left: number, x: number, z: number): void {
    const { ctx } = this.world;
    ctx.emit({ type: 'bossPartLost', id: this.id, index, left, x, z });
    if (left > 0) ctx.felled({ rank: 'vehicle', count: 1, x, z, last: true });
  }

  private begin(phase: BossPhase): void {
    this.phase = phase;
    this.phaseMs = 0;
    this.actMs = 0;
    if (phase === 'dying') this.parts.length = 0;
  }
}

/** Index of the lane that `x` is in. */
export function nearestLane(x: number): number {
  return LANES.reduce((best, lane, i) => (Math.abs(lane - x) < Math.abs(LANES[best]! - x) ? i : best), 0);
}

/** Fast at first, then settling: how heavy things arrive. */
export function easeOut(t: number): number {
  return 1 - Math.pow(1 - clamp(t, 0, 1), 3);
}
