import type { CarDefinition } from '../content/cars';
import type { ModeConfig } from '../modes/types';
import { RunClock } from '../RunClock';
import type { DamageSource, EnemyKind, RunEvent } from './events';
import type { TargetRank } from './Targets';

/** Totals for the end screen and the balance report. */
export interface RunStats {
  /** By the gun or power that dealt it. */
  readonly damage: Partial<Record<DamageSource, number>>;
  readonly killsByKind: Partial<Record<EnemyKind, number>>;
  /** Raiders of every kind. */
  kills: number;
  cratesBroken: number;
  vehiclesDestroyed: number;
  bossesBeaten: number;
  soldiersLost: number;
}

/** Something was beaten. Raiders fall a few at a time; `last` marks the end of a pack or vehicle. */
export interface Felled {
  readonly rank: TargetRank;
  readonly count: number;
  readonly x: number;
  readonly z: number;
  readonly last: boolean;
}

/** What every system of one run shares. */
export class RunContext {
  readonly clock: RunClock;
  readonly stats: RunStats = {
    damage: {},
    killsByKind: {},
    kills: 0,
    cratesBroken: 0,
    vehiclesDestroyed: 0,
    bossesBeaten: 0,
    soldiersLost: 0,
  };
  /** A boss is going up in flames: nothing hurts the player until that is over. */
  safe = false;
  private bossMs = 0;
  private events: RunEvent[] = [];
  private lastId = 0;
  private readonly felledListeners: ((felled: Felled) => void)[] = [];

  constructor(
    readonly mode: ModeConfig,
    readonly car: CarDefinition,
    startMs: number,
    readonly godMode: boolean,
  ) {
    this.clock = new RunClock(startMs);
  }

  /**
   * How far along its plan the mode is: the clock, standing still during boss fights. What comes
   * when, and how tough it is, follows this, so a slow fight never eats the road behind it.
   */
  get roadMs(): number {
    return this.clock.nowMs - this.bossMs;
  }

  /** Called for every step of a boss fight. */
  holdRoad(dtMs: number): void {
    this.bossMs += dtMs;
  }

  /** Multiplies enemy health; above 1 only where difficulty rises without limit. */
  get toughness(): number {
    return this.rise(this.mode.rise?.health ?? 0);
  }

  /** Multiplies what blows cost. */
  get harm(): number {
    return this.mode.harm * this.rise(this.mode.rise?.harm ?? 0);
  }

  private rise(perMinute: number): number {
    const minutes = Math.max(0, this.roadMs - (this.mode.rise?.fromMs ?? 0)) / 60_000;
    return Math.pow(1 + perMinute, minutes);
  }

  nextId(): number {
    this.lastId += 1;
    return this.lastId;
  }

  emit(event: RunEvent): void {
    this.events.push(event);
  }

  drainEvents(): RunEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  recordDamage(source: DamageSource, amount: number): void {
    this.stats.damage[source] = (this.stats.damage[source] ?? 0) + amount;
  }

  countKill(kind: EnemyKind, count = 1): void {
    this.stats.killsByKind[kind] = (this.stats.killsByKind[kind] ?? 0) + count;
  }

  /** For powers and car rules that react to kills. */
  onFelled(listener: (felled: Felled) => void): void {
    this.felledListeners.push(listener);
  }

  /** Every group reports what it loses here, however it died. */
  felled(felled: Felled): void {
    for (const listener of this.felledListeners) listener(felled);
  }
}
