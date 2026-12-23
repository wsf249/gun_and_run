import { BLAST, GATE } from '../content/combat';
import { FIRE_PATCHES } from '../content/powers';
import { GUN_RANGE, type Point } from '../geometry';
import type { Barricades } from './Barricades';
import type { DamageSource } from './events';
import { gateSideAt, type GatePair, type GateSide, type Gates } from './Gates';
import type { PowerBook } from './PowerBook';
import type { RunContext } from './RunContext';
import { ignite, slow, stepStatus, type Foe, type Target, type TargetGroup, type TargetRank } from './Targets';

/** The first thing in a bullet's way; `z` is where it is stopped. */
export type Hit =
  | { readonly foe: Foe; readonly z: number }
  | { readonly gate: GatePair; readonly side: GateSide; readonly z: number };

interface Sighted {
  group: TargetGroup;
  body: Target;
  front: number;
}

export interface BlastExtras {
  readonly slowMs: number;
  readonly slowBy: number;
}

/** Tough things the Executioner works on. */
const TOUGH: ReadonlySet<TargetRank> = new Set(['vehicle', 'elite', 'boss', 'object']);
/** Behind the car by this much, powers no longer care. */
const PASSED_Z = -60;

/**
 * The one place that knows what can be hurt and what stands in front of what. All damage goes
 * through `hit`, so boosts can't be forgotten.
 */
export class Combat {
  private readonly groups: TargetGroup[] = [];
  /** What bullets could meet in this step, with the nearest that any of its edges can be. */
  private readonly sighted: Sighted[] = [];
  private sightedCount = 0;
  private nearestFront = Infinity;

  constructor(
    private readonly ctx: RunContext,
    readonly gates: Gates,
    readonly barricades: Barricades,
    private readonly powers: PowerBook,
  ) {
    this.add(barricades);
  }

  /** Makes a kind of target known to every gun and power. */
  add(group: TargetGroup): void {
    this.groups.push(group);
  }

  hit(foe: Foe, amount: number, source: DamageSource, x?: number, z?: number): void {
    const { group, body } = foe;
    if (body.health <= 0) return;
    const damage = amount * this.powers.damageBoost;
    group.damage(body, damage, source, x, z);
    const executioner = this.powers.tier('executioner');
    const rank = group.rankOf(body);
    if (executioner === null || !TOUGH.has(rank)) return;
    const finishes = rank === 'elite' && body.health < body.maxHealth * executioner.finishBelow;
    const extra = finishes ? body.health : damage * executioner.bonus;
    if (body.health > 0) group.damage(body, extra, 'executioner', x, z);
  }

  chargeGate(pair: GatePair, side: GateSide, amount: number, source: DamageSource, x: number): void {
    this.gates.charge(pair, side, amount * this.powers.damageBoost, source, x);
  }

  /**
   * Call once a step before asking what bullets hit. Most of them are over empty road, and this
   * lets `firstHit` see that without looking at everything on it.
   */
  sightTargets(): void {
    this.sightedCount = 0;
    this.nearestFront = Infinity;
    for (const group of this.groups) {
      for (const body of group.list) {
        const half = group.halfDepthAt(body, body.x);
        if (half <= 0 || body.health <= 0 || group.rankOf(body) === 'missile') continue;
        const front = body.z - half;
        this.nearestFront = Math.min(this.nearestFront, front);
        const spare = this.sighted[this.sightedCount++];
        if (spare === undefined) this.sighted.push({ group, body, front });
        else Object.assign(spare, { group, body, front });
      }
    }
    for (const gate of this.gates.list) {
      if (gate.taken === null) this.nearestFront = Math.min(this.nearestFront, gate.z - GATE.chargeHalfLength);
    }
  }

  /** Nearest thing a bullet at `x` meets between `fromZ` and `toZ`, leaving out ids in `skip`. */
  firstHit(x: number, fromZ: number, toZ: number, skip: readonly number[]): Hit | null {
    if (toZ < this.nearestFront) return null;
    let nearest = Infinity;
    let struck: Sighted | null = null;
    for (let i = 0; i < this.sightedCount; i++) {
      const sighted = this.sighted[i]!;
      if (sighted.front > toZ || sighted.front >= nearest) continue;
      const { group, body } = sighted;
      if (body.health <= 0 || skip.includes(body.id)) continue;
      const half = group.halfDepthAt(body, x);
      const front = body.z - half;
      if (half <= 0 || front > toZ || body.z + half < fromZ || front >= nearest) continue;
      nearest = front;
      struck = sighted;
    }
    for (const gate of this.gates.list) {
      const front = gate.z - GATE.chargeHalfLength;
      if (front > toZ || gate.z + GATE.chargeHalfLength < fromZ || front >= nearest) continue;
      if (gate.taken !== null || skip.includes(gate.id)) continue;
      const side = gateSideAt(x, gate);
      if (this.gates.stopsBullets(gate[side])) return { gate, side, z: Math.max(front, fromZ) };
    }
    return struck === null ? null : { foe: { group: struck.group, body: struck.body }, z: Math.max(nearest, fromZ) };
  }

  /** Hits everything within the circle once, big crowds harder. */
  blast(at: Point, radius: number, damage: number, source: DamageSource, extras?: BlastExtras): void {
    for (const foe of this.within(at, radius)) {
      if (extras !== undefined && extras.slowMs > 0) slow(foe.body.status, extras.slowMs, extras.slowBy);
      this.hit(foe, damage * crowding(foe, at, radius), source);
    }
    this.ctx.emit({ type: 'explosion', x: at.x, z: at.z, radius, source });
  }

  /** Everything alive, missiles aside, whose edge is less than `gap` from a point. */
  within(at: Point, gap: number): Foe[] {
    return this.all((group, body) => group.rankOf(body) !== 'missile' && group.gapTo(body, at) < gap);
  }

  anyWithin(at: Point, gap: number): boolean {
    return this.groups.some((group) => group.list.some((body) => body.health > 0 && group.rankOf(body) !== 'missile' && group.gapTo(body, at) < gap));
  }

  /** Living enemies on the road ahead within `range`, nearest first. Objects and missiles don't count. */
  foesWithin(range: number): Foe[] {
    return this.all((group, body) => {
      const rank = group.rankOf(body);
      return rank !== 'object' && rank !== 'missile' && body.z < range && body.z > PASSED_Z;
    }).sort(byDistance);
  }

  missilesWithin(range: number): Foe[] {
    return this.all((group, body) => group.rankOf(body) === 'missile' && body.z < range).sort(byDistance);
  }

  /** The next barricade, for powers with nothing else to aim at. */
  nextBarricade(range = GUN_RANGE): Foe | null {
    const body = this.barricades.list[0];
    return body !== undefined && body.z < range ? { group: this.barricades, body } : null;
  }

  /** Burns, and counts down stuns and slows. */
  step(dtMs: number): void {
    for (const group of this.groups) {
      // Backwards: a group may drop what dies, and a boss everything at once.
      for (let i = group.list.length - 1; i >= 0; i--) {
        const body = group.list[i];
        if (body === undefined) continue;
        const foe = { group, body };
        stepStatus(body.status, dtMs, (burn, damage) => {
          this.hit(foe, damage, burn.source);
          if (burn.spreads) this.spreadFire(body, burn.source, burn.dps);
        });
      }
    }
  }

  /** The new fire doesn't spread again, or it would never go out. */
  private spreadFire(from: Target, source: DamageSource, dps: number): void {
    for (const { group, body } of this.foesWithin(GUN_RANGE)) {
      if (body === from || group.gapTo(body, from) > FIRE_PATCHES.spreadGap) continue;
      ignite(body.status, source, dps, FIRE_PATCHES.afterburnMs, false);
    }
  }

  private all(wanted: (group: TargetGroup, body: Target) => boolean): Foe[] {
    const found: Foe[] = [];
    for (const group of this.groups) {
      for (const body of group.list) {
        if (body.health > 0 && wanted(group, body)) found.push({ group, body });
      }
    }
    return found;
  }
}

const byDistance = (a: Foe, b: Foe): number => a.body.z - b.body.z;

/** 1 for anything single, up to 2 for a crowd that is caught by the dozen. */
function crowding({ group, body }: Foe, at: Point, radius: number): number {
  return 1 + Math.min(1, (group.within?.(body, at, radius) ?? 0) / BLAST.fullCrowd);
}
