import { BURN_TICK_MS } from '../content/combat';
import type { Body, Point } from '../geometry';
import type { DamageSource, TargetKind } from './events';

/**
 * What a target counts as. Bullets fly past missiles; only powers that say so shoot them down.
 * Powers never aim at objects, but blasts and bullets still hurt them.
 */
export type TargetRank = 'raiders' | 'vehicle' | 'elite' | 'boss' | 'missile' | 'object';

interface Burn {
  readonly source: DamageSource;
  dps: number;
  leftMs: number;
  /** Time burnt since the last tick of damage. */
  sinceTickMs: number;
  /** Jumps to others standing close. */
  spreads: boolean;
}

/** Everything that can be done to a target besides hurting it. `Combat` counts these down. */
export interface Status {
  stunnedMs: number;
  slowMs: number;
  /** Share of its speed it loses while slowed. */
  slowBy: number;
  /** A disarmed vehicle rolls along harmlessly. */
  disarmedMs: number;
  readonly burns: Burn[];
}

export function newStatus(): Status {
  return { stunnedMs: 0, slowMs: 0, slowBy: 0, disarmedMs: 0, burns: [] };
}

/** What to multiply a target's approach by. A stun is up to the target: it may still roll on. */
export function slowFactor(status: Status): number {
  return status.slowMs > 0 ? 1 - status.slowBy : 1;
}

export function slow(status: Status, ms: number, by: number): void {
  status.slowBy = status.slowMs > 0 ? Math.max(status.slowBy, by) : by;
  status.slowMs = Math.max(status.slowMs, ms);
}

export function stun(status: Status, ms: number): void {
  status.stunnedMs = Math.max(status.stunnedMs, ms);
}

/** Each power keeps one fire going per target; more of the same only makes it last. */
export function ignite(status: Status, source: DamageSource, dps: number, ms: number, spreads: boolean): void {
  const burn = status.burns.find((b) => b.source === source);
  if (burn === undefined) {
    status.burns.push({ source, dps, leftMs: ms, sinceTickMs: 0, spreads });
    return;
  }
  burn.dps = Math.max(burn.dps, dps);
  burn.leftMs = Math.max(burn.leftMs, ms);
  burn.spreads ||= spreads;
}

/** Something on the road that can be hurt. */
export interface Target extends Body {
  health: number;
  readonly maxHealth: number;
  readonly status: Status;
}

/**
 * One kind of target and its rules. Add a group to `Combat` and every gun and power works on it.
 * Methods take only targets from the group's own list.
 */
export interface TargetGroup<T extends Target = Target> {
  readonly kind: TargetKind;
  readonly list: readonly T[];
  rankOf(target: T): TargetRank;
  /** Half its length along the road at `x`, or 0 where a shot flying up that column misses it. */
  halfDepthAt(target: T, x: number): number;
  /** From a point to its edge; negative inside. */
  gapTo(target: T, from: Point): number;
  /** For groups of many bodies: how many stand within the circle. */
  within?(target: T, at: Point, radius: number): number;
  /** Takes the damage as it is: boosts are already in. `x`, `z` say where, for the view. */
  damage(target: T, amount: number, source: DamageSource, x?: number, z?: number): void;
}

/** A target with the group that knows its rules. */
export interface Foe {
  readonly group: TargetGroup;
  readonly body: Target;
}

/** For groups whose targets are boxes. */
export const box = {
  halfDepthAt: (target: Point, x: number, halfWidth: number, halfLength: number): number =>
    Math.abs(x - target.x) < halfWidth ? halfLength : 0,
  gapTo: (target: Point, from: Point, halfWidth: number, halfLength: number): number =>
    Math.max(Math.abs(from.x - target.x) - halfWidth, Math.abs(from.z - target.z) - halfLength),
} as const;

/** Counts a status down and reports the burning that is due. */
export function stepStatus(status: Status, dtMs: number, onBurn: (burn: Burn, damage: number) => void): void {
  status.stunnedMs = Math.max(0, status.stunnedMs - dtMs);
  status.slowMs = Math.max(0, status.slowMs - dtMs);
  status.disarmedMs = Math.max(0, status.disarmedMs - dtMs);
  for (let i = status.burns.length - 1; i >= 0; i--) {
    const burn = status.burns[i]!;
    burn.leftMs -= dtMs;
    burn.sinceTickMs += dtMs;
    if (burn.sinceTickMs >= BURN_TICK_MS) {
      burn.sinceTickMs -= BURN_TICK_MS;
      onBurn(burn, (burn.dps * BURN_TICK_MS) / 1000);
    }
    if (burn.leftMs <= 0) status.burns.splice(i, 1);
  }
}
