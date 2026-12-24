import type { PowerId } from '../../content/powers';
import type { Rng } from '../../rng';
import type { Car } from '../Car';
import type { Combat } from '../Combat';
import type { Guns } from '../Guns';
import type { PowerBook } from '../PowerBook';
import type { RunContext } from '../RunContext';
import type { Squad } from '../Squad';

/** What a power may use. */
export interface PowerWorld {
  readonly ctx: RunContext;
  readonly powers: PowerBook;
  readonly combat: Combat;
  readonly car: Car;
  readonly squad: Squad;
  readonly guns: Guns;
  readonly rng: Rng;
}

/** A power that acts by itself. Those that only change a number are read where it is used. */
export interface ActivePower {
  readonly id: PowerId;
  /** Called every step, owned or not, so what it left on the road can finish. */
  step(dtMs: number, roadSpeed: number): void;
  /** 0–1: how far its cooldown has come, for the ring round its icon. */
  readonly charge: number;
}

/** After finding nothing to aim at, look again this soon rather than waiting a full turn. */
const RETRY_MS = 120;

/** Starts ready, so a new power shows what it does at once. */
export class Cooldown {
  private leftMs = 0;
  private fullMs = 1;

  tick(dtMs: number): void {
    this.leftMs = Math.max(0, this.leftMs - dtMs);
  }

  get ready(): boolean {
    return this.leftMs <= 0;
  }

  get charge(): number {
    return 1 - this.leftMs / this.fullMs;
  }

  start(ms: number): void {
    this.leftMs = ms;
    this.fullMs = ms;
  }

  retrySoon(): void {
    this.leftMs = RETRY_MS;
    this.fullMs = RETRY_MS * 1000;
  }
}
