import { getCar, hasSoldiers, type CarId } from '../content/cars';
import { ALL_POWER_IDS, BOOSTS, type PowerId } from '../content/powers';
import { scrapFor } from '../content/scrap';
import { NO_SUPPLIES, SUPPLY, fitSupplies, powersFor, withPlates, type Supplies } from '../content/supplies';
import { NO_UPGRADES, PER_LEVEL, scrapMultiplier, upgradeCar, type RunUpgrades } from '../content/upgrades';
import { sampleCurve, type FinaleTuning, type ModeConfig, type ModeId } from '../modes/types';
import { Rng } from '../rng';
import { Barricades } from './Barricades';
import { Bosses } from './bosses/Bosses';
import { Car } from './Car';
import { createCarRule, type CarRule } from './CarRules';
import { Combat } from './Combat';
import { Crates } from './Crates';
import { Director } from './Director';
import { dealCards, type Card } from './draft';
import { Bombers } from './enemies/Bombers';
import { Bombs } from './enemies/Bombs';
import { ChainPairs } from './enemies/ChainPairs';
import { DrumTrucks } from './enemies/DrumTrucks';
import { EnemyShots } from './enemies/EnemyShots';
import type { EnemyWorld } from './enemies/EnemyWorld';
import { Hazards } from './enemies/Hazards';
import { Rammers } from './enemies/Rammers';
import { ShieldTrucks } from './enemies/ShieldTrucks';
import type { EndReason, RunEvent } from './events';
import { Formation } from './Formation';
import { Gates } from './Gates';
import { Guard } from './Guard';
import { Guns } from './Guns';
import { Packs } from './Packs';
import { PowerBook } from './PowerBook';
import { PowerEffects } from './PowerEffects';
import { Ramming } from './Ramming';
import { RunContext, type RunStats } from './RunContext';
import { computeScore } from './score';
import { Soldiers } from './Soldiers';
import { Squad } from './Squad';
import type { Target, TargetGroup } from './Targets';
import { Warnings } from './Warnings';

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
  readonly upgrades?: RunUpgrades;
  /** What the store has sold for this one run. */
  readonly supplies?: Supplies;
}

export interface RunInput {
  /** Where the player wants the car, in road units. The car gets there at its steering speed. */
  readonly targetX: number;
}

export type RunPhase = 'driving' | 'charging' | 'ended';

/** Road units to the metre shown to players. */
export const UNITS_PER_METRE = 20;

export interface RunResult {
  readonly mode: ModeId;
  /** Campaign only. */
  readonly stage: number | null;
  readonly reason: EndReason;
  /** The last boss of a stage is beaten, or a sprint reached its charge. Endless is never won. */
  readonly won: boolean;
  readonly timeMs: number;
  /** In metres. */
  readonly distance: number;
  /** Points in the sprint, metres everywhere else. */
  readonly score: number;
  readonly scrap: number;
  /** How close it came to winning, 0–1: the road makes up the first part, the last boss the rest. */
  readonly reached: number;
  /** How much of the boss that was in the way was left, 0–1; null if there was none. */
  readonly bossLeft: number | null;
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
  readonly shieldTrucks: ShieldTrucks;
  readonly chainPairs: ChainPairs;
  readonly bombers: Bombers;
  readonly drumTrucks: DrumTrucks;
  readonly hazards: Hazards;
  readonly bombs: Bombs;
  readonly enemyShots: EnemyShots;
  readonly bosses: Bosses;
  /** The yellow strips on the road right now. */
  readonly warnings = new Warnings();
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
  /** How many more times this run the cards on offer may be swapped for others. */
  rerollsLeft: number;
  phase: RunPhase = 'driving';
  /** Road covered, for scrolling the scenery. */
  distance = 0;
  prevDistance = 0;
  result: RunResult | null = null;

  /** What new enemies need besides `combat`: ids, events and kills, and a way to hurt the squad. */
  readonly ctx: RunContext;
  readonly soldiers: Soldiers;
  private readonly director: Director;
  /** Everything on wheels that isn't a boss. */
  private readonly traffic: readonly (TargetGroup & { step(dtMs: number, roadSpeed: number): void })[];
  private readonly draftRng: Rng;
  readonly paidFor: number;
  private readonly scrapRate: number;
  /** The power that every draft offers. */
  private readonly order: PowerId | null;
  private pendingDrafts = 0;
  private finaleSpawned = false;
  private bossesLeft: number;

  constructor(options: RunOptions) {
    const { mode } = options;
    const upgrades = options.upgrades ?? NO_UPGRADES;
    const { shared } = upgrades;
    const base = getCar(options.car);
    const onFoot = hasSoldiers(base);
    const pool = powersFor(options.unlocked ?? ALL_POWER_IDS, onFoot);
    const supplies = fitSupplies(options.supplies ?? NO_SUPPLIES, pool);
    this.order = supplies.order;
    this.rerollsLeft = shared.rerolls * PER_LEVEL.rerolls + (supplies.rerolls ? SUPPLY.rerolls : 0);
    this.scrapRate = scrapMultiplier(shared);
    const startMs = Math.min(options.startMs ?? 0, mode.finale?.atMs ?? mode.lengthMs ?? Infinity);
    this.mode = mode;
    const upgraded = upgradeCar(base, upgrades.car);
    const ctx = new RunContext(mode, supplies.plates ? withPlates(upgraded) : upgraded, startMs, options.godMode ?? false);
    this.ctx = ctx;
    // Separate streams, so what the player picks never changes what the road brings.
    const directorRng = new Rng(options.seed);
    this.draftRng = new Rng(options.seed ^ 0x5bd1e995);

    const late = Math.round(sampleCurve(mode.gates.intendedSquad, startMs));
    const start = options.squad ?? (startMs > 0 ? late : mode.startSquad + shared.start_squad * PER_LEVEL.start_squad);
    this.paidFor = supplies.soldiers ? SUPPLY.soldiers : 0;
    this.squad = new Squad(
      start + this.paidFor,
      mode.squadCap + ctx.car.squadCapBonus + shared.squad_cap * PER_LEVEL.squad_cap,
      onFoot,
    );
    this.car = new Car(ctx.car);
    this.powers = new PowerBook({
      slots: options.slots ?? mode.powerSlots,
      firstLevel: mode.firstPowerLevel,
      unlocked: pool.filter((id) => !supplies.leave_out.includes(id)),
      hasSquad: onFoot,
    });
    if (supplies.start_power !== null) this.powers.take(supplies.start_power);
    for (const [id, level] of options.powers ?? []) this.powers.set(id, level);
    this.guard = new Guard(ctx, this.powers);
    const formation = new Formation(this.car, this.squad);
    this.soldiers = new Soldiers(ctx, this.squad, this.car, this.powers, this.guard, formation);
    this.gates = new Gates(ctx, this.car, this.squad, this.soldiers, this.powers);
    this.barricades = new Barricades(ctx, this.car, this.soldiers, this.powers, this.guard, mode.finale ?? NO_CHARGE, new Rng(options.seed ^ 0x2c1b3c6d));
    this.combat = new Combat(ctx, this.gates, this.barricades, this.powers);
    const { combat, squad, car, powers, soldiers } = this;
    const ramming = new Ramming(ctx, powers, combat);
    const enemyRng = new Rng(options.seed ^ 0x1f83d9ab);
    this.packs = new Packs(ctx, car, squad, formation, soldiers, powers, ramming, enemyRng);
    this.crates = new Crates(ctx, formation, squad, soldiers, ramming, () => this.earnDraft());
    const { packs, warnings } = this;
    const world: EnemyWorld = { ctx, car, formation, soldiers, powers, ramming, warnings, packs, rng: enemyRng };
    this.rammers = new Rammers(world);
    this.shieldTrucks = new ShieldTrucks(world);
    this.chainPairs = new ChainPairs(world);
    this.bombs = new Bombs(world);
    this.bombers = new Bombers(world, this.bombs);
    this.drumTrucks = new DrumTrucks(world);
    this.hazards = new Hazards(world);
    this.enemyShots = new EnemyShots(world);
    const arena = {
      ...world,
      bombs: this.bombs,
      shots: this.enemyShots,
      hazards: this.hazards,
      packSize: (share: number) => this.director.packSize(share),
      offerGates: () => this.director.offerGates(),
    };
    this.bosses = new Bosses(arena, () => this.bossBeaten());
    this.bossesLeft = mode.meetings.filter((meeting) => meeting.atMs >= startMs).length;
    this.traffic = [this.rammers, this.shieldTrucks, this.chainPairs, this.bombers, this.drumTrucks];
    for (const group of [packs, this.crates, ...this.traffic, this.bosses, this.hazards, this.bombs]) combat.add(group);

    this.rule = createCarRule(ctx.car.rule, { ctx, car, squad, combat });
    soldiers.onHurt(() => this.rule.hurt());
    const rng = new Rng(options.seed ^ 0x2f6e2b1);
    this.guns = new Guns(ctx, car, squad, powers, combat, this.rule, rng);
    this.effects = new PowerEffects({ ctx, powers, combat, car, squad, guns: this.guns, rng }, soldiers, this.guard);
    this.director = new Director(ctx, directorRng, this);
  }

  get timeMs(): number {
    return this.ctx.clock.nowMs;
  }

  get stats(): RunStats {
    return this.ctx.stats;
  }

  /** Every raider vehicle on the road, bosses aside. */
  get vehicles(): readonly Target[] {
    return this.traffic.flatMap((group) => group.list);
  }

  /** Metres so far. */
  get metres(): number {
    return Math.floor(this.distance / UNITS_PER_METRE);
  }

  /** Share of the road behind you, 0–1; 0 where it has no end. */
  get progress(): number {
    const { lengthMs } = this.mode;
    return lengthMs === null ? 0 : Math.min(1, this.ctx.roadMs / lengthMs);
  }

  get score(): number {
    const { score, finale } = this.mode;
    if (score === null) return this.metres;
    return computeScore(score, {
      timeMs: Math.min(this.timeMs, finale?.atMs ?? Infinity),
      kills: this.stats.kills,
      vehiclesDestroyed: this.stats.vehiclesDestroyed,
      cratesBroken: this.stats.cratesBroken,
      lines: this.barricades.broken + this.barricades.partial,
    });
  }

  /** What the run has earned so far; it only ever grows. */
  get scrap(): number {
    const { mode, timeMs, stats } = this;
    return scrapFor({ mode, won: this.result?.won ?? false, timeMs, linesBroken: this.barricades.broken, stats }, this.scrapRate);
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
    this.warnings.clear();
    this.meetBoss(dtMs);
    this.director.step();

    const speed = this.roadSpeed;
    // Shooting comes first: the steps after it also clear away whatever was destroyed.
    this.rule.step(dtMs);
    this.guard.step(dtMs);
    this.combat.step(dtMs);
    this.guns.step(dtMs);
    this.effects.step(dtMs, speed);
    this.gates.step(dtMs, speed);
    this.crates.step(dtMs, speed);
    for (const vehicles of this.traffic) vehicles.step(dtMs, speed);
    this.bosses.step(dtMs);
    this.hazards.step(dtMs, speed);
    this.bombs.step(dtMs);
    this.enemyShots.step(dtMs);
    // After everything that can cost soldiers: the fallen may take raiders with them.
    this.packs.step(dtMs, speed);
    this.soldiers.step();
    this.stepFinale(dtMs, speed);

    if (this.result !== null) return;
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

  /** There is a reroll left, and it would bring something that isn't on the table already. */
  get canReroll(): boolean {
    const { cards, powers } = this;
    if (cards === null || this.rerollsLeft <= 0) return false;
    return powers.pool.some((id) => powers.canTake(id) && !cards.some((card) => card.id === id));
  }

  /** Swaps the cards on offer for others, as far as there are any. */
  reroll(): void {
    if (!this.canReroll) return;
    this.rerollsLeft -= 1;
    this.cards = dealCards(this.powers, this.draftRng, this.mode.upgradeOfferChance, { seen: this.cards ?? [], order: this.order });
    this.ctx.emit({ type: 'cardsRerolled' });
  }

  get roadSpeed(): number {
    const { finale, roadSpeed } = this.mode;
    return this.phase === 'charging' && finale !== null ? finale.chargeSpeed : roadSpeed;
  }

  /** Brings the next elite when its time has come. The road ahead waits until it is beaten. */
  private meetBoss(dtMs: number): void {
    if (this.bosses.fight !== null) {
      this.ctx.holdRoad(dtMs);
      return;
    }
    const meeting = this.director.takeMeeting();
    if (meeting === null) return;
    for (const group of [this.shieldTrucks, this.bombers, this.drumTrucks]) group.retreat();
    this.bosses.start(meeting.id, meeting);
  }

  private bossBeaten(): void {
    this.bossesLeft -= 1;
    if (this.bossesLeft === 0 && this.mode.rota === null && this.mode.finale === null) this.end('finished');
    else this.earnDraft();
  }

  private scroll(dtMs: number): void {
    this.prevDistance = this.distance;
    this.distance += (this.roadSpeed * dtMs) / 1000;
  }

  private stepFinale(dtMs: number, speed: number): void {
    const { finale } = this.mode;
    if (finale === null || this.result !== null) return;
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

  private earnDraft(): void {
    this.pendingDrafts += 1;
  }

  private openDraft(): void {
    this.pendingDrafts -= 1;
    this.cards = dealCards(this.powers, this.draftRng, this.mode.upgradeOfferChance, { order: this.order });
    this.ctx.emit({ type: 'draftOpened' });
  }

  private reached(bossLeft: number | null): number {
    return this.progress * ROAD_SHARE + (this.progress < 1 ? 0 : (1 - ROAD_SHARE) * (1 - (bossLeft ?? 1)));
  }

  private end(reason: EndReason): void {
    this.phase = 'ended';
    const { mode, timeMs, stats } = this;
    const won = reason === 'finished' && mode.rota === null;
    const linesBroken = this.barricades.broken;
    const sections = this.bosses.fight?.sections;
    const bossLeft = sections === undefined ? null : sections.reduce((n, s) => n + s.left, 0) / sections.reduce((n, s) => n + s.full, 0);
    this.result = {
      mode: mode.id,
      stage: mode.stage,
      reason,
      won,
      timeMs,
      distance: this.metres,
      score: this.score,
      scrap: scrapFor({ mode, won, timeMs, linesBroken, stats }, this.scrapRate),
      reached: won ? 1 : this.reached(bossLeft),
      bossLeft,
      linesBroken,
      squadPeak: this.squad.peak,
      stats,
    };
    this.ctx.emit({ type: 'runEnded', reason });
  }
}

/** How much of a stage is the road; the rest is the boss at its end. */
const ROAD_SHARE = 0.8;
/** The lines are put on the road this long before the charge, further away than anyone can see. */
const FINALE_NOTICE_MS = 5_500;
/** For modes without barricades; none are ever put up. */
const NO_CHARGE: FinaleTuning = {
  atMs: Infinity,
  runUp: 0,
  lines: 0,
  spacing: 0,
  chargeSpeed: 0,
  firstCost: 0,
  costStep: 0,
  weakSpot: { halfWidth: 0, reach: 0, step: [0, 0], share: 1 },
  healthPerCost: 1,
  unshootableShare: 0,
  ramHealthPerCost: 0,
};
