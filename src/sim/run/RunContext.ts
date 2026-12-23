import type { CarDefinition } from '../content/cars';
import type { ModeConfig } from '../modes/types';
import { RunClock } from '../RunClock';
import type { DamageSource, RunEvent } from './events';
import type { TargetRank } from './Targets';

/** Totals for the end screen and the balance report. */
export interface RunStats {
  /** By the gun or power that dealt it. */
  readonly damage: Partial<Record<DamageSource, number>>;
  kills: number;
  cratesBroken: number;
  rammersDestroyed: number;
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
    kills: 0,
    cratesBroken: 0,
    rammersDestroyed: 0,
    soldiersLost: 0,
  };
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

  /** For powers and car rules that react to kills. */
  onFelled(listener: (felled: Felled) => void): void {
    this.felledListeners.push(listener);
  }

  /** Every group reports what it loses here, however it died. */
  felled(felled: Felled): void {
    for (const listener of this.felledListeners) listener(felled);
  }
}
