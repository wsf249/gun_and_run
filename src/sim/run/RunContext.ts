import type { CarDefinition } from '../content/cars';
import type { ModeConfig } from '../modes/types';
import { RunClock } from '../RunClock';
import type { DamageSource, RunEvent } from './events';

/** Totals for the end screen and the balance report. */
export interface RunStats {
  readonly damage: Partial<Record<DamageSource, number>>;
  kills: number;
  cratesBroken: number;
  rammersDestroyed: number;
  soldiersLost: number;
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
}
