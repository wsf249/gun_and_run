import { getCar, hasSoldiers, type CarId } from '../content/cars';
import { ALL_POWER_IDS, BOOSTS, type PowerId } from '../content/powers';
import { sampleCurve, type ModeConfig } from '../modes/types';
import { Rng } from '../rng';
import { Barricades } from './Barricades';
import { Car } from './Car';
import { createCarRule, type CarRule } from './CarRules';
import { Combat } from './Combat';
import { Crates } from './Crates';
import { Director } from './Director';
import { dealCards, type Card } from './draft';
import type { EndReason, RunEvent } from './events';
import { Gates } from './Gates';
import { Guard } from './Guard';
import { Guns } from './Guns';
import { Packs } from './Packs';
import { PowerBook } from './PowerBook';
import { PowerEffects } from './PowerEffects';
import { Rammers } from './Rammers';
import { Ramming } from './Ramming';
import { RunContext, type RunStats } from './RunContext';
import { computeScore } from './score';
import { Soldiers } from './Soldiers';
import { Squad } from './Squad';

export interface RunOptions {
  readonly mode: ModeConfig;
  readonly car: CarId;
  readonly seed: number;
  /** Debug head starts. Without `squad`, a late start gets the squad the mode intends by then. */
  readonly startMs?: number;
  readonly squad?: number;
  readonly powers?: ReadonlyMap<PowerId, number>;
  readonly godMode?: boolean;
  /** Powers that crates may offer; all of them unless given. */
  readonly unlocked?: readonly PowerId[];
  /** In place of the mode's own number. */
  readonly slots?: number;
}

export interface RunInput {
  /** Where the player wants the car, in road units. The car gets there at its steering speed. */
  readonly targetX: number;
}

export type RunPhase = 'driving' | 'charging' | 'ended';

export interface RunResult {
  readonly reason: EndReason;
  readonly score: number;
  readonly linesBroken: number;
  readonly squadPeak: number;
  readonly stats: RunStats;
}

/**
 * One run of any mode. Call `step` with a fixed step, `choose` when `cards` is set, and read the
 * parts to draw them. The same seed and calls always give the same run.
 */
export class Run {
  readonly car: Car;
  readonly squad: Squad;
  readonly powers: PowerBook;
  readonly gates: Gates;
  readonly packs: Packs;
  readonly crates: Crates;
  readonly rammers: Rammers;
  readonly barricades: Barricades;
  readonly guns: Guns;
  readonly guard: Guard;
  /** The car's special rule. */
  readonly rule: CarRule;
  /** Blades, mines, fires and the rest, for the view. */
  readonly effects: PowerEffects;
  /** Where a new kind of enemy registers so that everything can hit it. */
  readonly combat: Combat;
  readonly mode: ModeConfig;

  /** Cards on offer. The run stands still until one is chosen. */
  cards: readonly Card[] | null = null;
  phase: RunPhase = 'driving';
  /** Road covered, for scrolling the scenery. */
  distance = 0;
  prevDistance = 0;
  result: RunResult | null = null;

  /** What new enemies need besides `combat`: ids, events and kills, and a way to hurt the squad. */
  readonly ctx: RunContext;
  readonly soldiers: Soldiers;
  private readonly director: Director;
  private readonly draftRng: Rng;
  private pendingDrafts = 0;
  private finaleSpawned = false;

  constructor(options: RunOptions) {
    const { mode } = options;
    const startMs = Math.min(options.startMs ?? 0, mode.finale.atMs);
    this.mode = mode;
    const ctx = new RunContext(mode, getCar(options.car), startMs, options.godMode ?? false);
    this.ctx = ctx;
    // Separate streams, so what the player picks never changes what the road brings.
    const directorRng = new Rng(options.seed);
    this.draftRng = new Rng(options.seed ^ 0x5bd1e995);

    const late = Math.round(sampleCurve(mode.gates.intendedSquad, startMs));
    const onFoot = hasSoldiers(ctx.car);
    this.squad = new Squad(
      options.squad ?? (startMs > 0 ? late : mode.startSquad),
      mode.squadCap + ctx.car.squadCapBonus,
      onFoot,
    );
    this.car = new Car(ctx.car);
    this.powers = new PowerBook({
      slots: options.slots ?? mode.powerSlots,
      firstLevel: mode.firstPowerLevel,
      unlocked: options.unlocked ?? ALL_POWER_IDS,
      hasSquad: onFoot,
    });
    for (const [id, level] of options.powers ?? []) this.powers.set(id, level);
    this.guard = new Guard(ctx, this.powers);
    this.soldiers = new Soldiers(ctx, this.squad, this.car, this.powers, this.guard);
    this.gates = new Gates(ctx, this.car, this.squad, this.soldiers, this.powers);
    this.barricades = new Barricades(ctx, this.car, this.soldiers, this.powers, this.guard, mode.finale);
    this.combat = new Combat(ctx, this.gates, this.barricades, this.powers);
    const { combat, squad, car, powers, soldiers } = this;
    const ramming = new Ramming(ctx, powers, combat);
    this.packs = new Packs(ctx, car, squad, soldiers, powers, ramming);
    this.crates = new Crates(ctx, car, squad, soldiers, ramming, () => this.crateBroken());
    this.rammers = new Rammers(ctx, car, squad, soldiers, ramming);
    for (const group of [this.packs, this.crates, this.rammers]) combat.add(group);

    this.rule = createCarRule(ctx.car.rule, { ctx, car, squad, combat });
    soldiers.onHurt(() => this.rule.hurt());
    const rng = new Rng(options.seed ^ 0x2f6e2b1);
    this.guns = new Guns(car, squad, powers, combat, this.rule, rng);
    this.effects = new PowerEffects({ ctx, powers, combat, car, squad, guns: this.guns, rng }, soldiers, this.guard);
    this.director = new Director(ctx, directorRng, this);
  }

  get timeMs(): number {
    return this.ctx.clock.nowMs;
  }

  get stats(): RunStats {
    return this.ctx.stats;
  }

  get score(): number {
    return computeScore(this.mode.score, {
      timeMs: Math.min(this.timeMs, this.mode.finale.atMs),
      kills: this.stats.kills,
      rammersDestroyed: this.stats.rammersDestroyed,
      cratesBroken: this.stats.cratesBroken,
      lines: this.barricades.broken + this.barricades.partial,
    });
  }

  /** Everything that happened since the last call. */
  drainEvents(): RunEvent[] {
    return this.ctx.drainEvents();
  }

  step(dtMs: number, input: RunInput): void {
    if (this.phase === 'ended' || this.cards !== null) return;
    this.ctx.clock.advance(dtMs);
    this.squad.step(dtMs);
    this.car.steer(input.targetX, dtMs);
    this.scroll(dtMs);
    this.director.step();

    const speed = this.roadSpeed;
    // Shooting comes first: the steps after it also clear away whatever was destroyed.
    this.rule.step(dtMs);
    this.guard.step(dtMs);
    this.combat.step(dtMs);
    this.guns.step(dtMs);
    this.effects.step(dtMs, speed);
    this.gates.step(dtMs, speed);
    this.packs.step(dtMs, speed);
    this.crates.step(dtMs, speed);
    this.rammers.step(dtMs, speed);
    this.soldiers.step();
    this.stepFinale(dtMs, speed);

    if (this.car.health <= 0) this.end('wrecked');
    else if (this.pendingDrafts > 0) this.openDraft();
  }

  choose(index: number): void {
    const card = this.cards?.[index];
    if (card === undefined || this.phase === 'ended') return;
    this.cards = null;
    this.ctx.emit({ type: 'cardPicked', index });
    if (card.kind === 'power') {
      this.powers.take(card.id);
    } else {
      const boost = BOOSTS[card.id];
      this.soldiers.gain(boost.soldiers, 'boost');
      this.car.repair(boost.repair);
      this.powers.damageBoost += boost.damage;
    }
    if (this.pendingDrafts > 0) this.openDraft();
  }

  private get roadSpeed(): number {
    return this.phase === 'charging' ? this.mode.finale.chargeSpeed : this.mode.roadSpeed;
  }

  private scroll(dtMs: number): void {
    this.prevDistance = this.distance;
    this.distance += (this.roadSpeed * dtMs) / 1000;
  }

  private stepFinale(dtMs: number, speed: number): void {
    const { finale } = this.mode;
    if (!this.finaleSpawned) {
      const leftMs = Math.max(finale.atMs - this.timeMs, 0);
      if (leftMs > FINALE_NOTICE_MS) return;
      this.finaleSpawned = true;
      this.barricades.spawn((leftMs / 1000) * this.mode.roadSpeed + finale.runUp);
      return;
    }
    if (this.phase === 'driving' && this.timeMs >= finale.atMs) {
      this.phase = 'charging';
      this.ctx.emit({ type: 'chargeStarted' });
    }
    if (this.barricades.step(dtMs, speed) !== 'charging') this.end('finished');
  }

  private crateBroken(): void {
    this.pendingDrafts += 1;
  }

  private openDraft(): void {
    this.pendingDrafts -= 1;
    this.cards = dealCards(this.powers, this.draftRng, this.mode.upgradeOfferChance);
    this.ctx.emit({ type: 'draftOpened' });
  }

  private end(reason: EndReason): void {
    this.phase = 'ended';
    this.result = {
      reason,
      score: this.score,
      linesBroken: this.barricades.broken,
      squadPeak: this.squad.peak,
      stats: this.stats,
    };
    this.ctx.emit({ type: 'runEnded', reason });
  }
}

/** The lines are put on the road this long before the charge, further away than anyone can see. */
const FINALE_NOTICE_MS = 5_500;
