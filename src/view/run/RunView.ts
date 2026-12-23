import type Phaser from 'phaser';
import type { DamageSource, LossCause, RunEvent } from '../../sim/run/events';
import type { LookId } from '../../sim/modes/types';
import type { Run } from '../../sim/run/Run';
import { gateLabel, isGoodGate } from '../../sim/run/gateMath';
import { BossViews } from './BossViews';
import { BulletViews } from './BulletViews';
import { ensureDigits } from '../art/digits';
import { DEBRIS, Effects } from './Effects';
import { EnemyFlashes } from './EnemyFlashes';
import { GateViews } from './GateViews';
import { HazardViews } from './HazardViews';
import { LOOKS } from '../art/looks';
import { ObstacleViews } from './ObstacleViews';
import { PackViews } from './PackViews';
import { PowerFlashes } from './PowerFlashes';
import { PowerViews } from './PowerViews';
import { COLORS } from '../art/palette';
import { Projection, lerp } from './Projection';
import { RoadView } from './RoadView';
import type { RunHud } from './RunHud';
import { CAR_RIGS } from '../art/rigs';
import { SquadView } from './SquadView';
import { ThreatViews } from './ThreatViews';
import { VehicleViews } from './VehicleViews';
import { Weather } from './Weather';

/** Freezes are only for big moments, and short enough not to feel like stutter. */
const FREEZE_MS = { multiply: 90, bigPack: 60, crate: 110, barricade: 60, end: 160 } as const;
/** From here on a freeze always happens; smaller ones only after a rest. */
const BIG_FREEZE_MS = 100;
const FREEZE_REST_MS = 400;
/** Where and when a wrecked car blows up, from its middle and the moment it is lost. */
const WRECK_BLASTS = [
  { atMs: 0, x: 0, y: 0, radius: 210 },
  { atMs: 260, x: -34, y: 30, radius: 120 },
  { atMs: 470, x: 30, y: -36, radius: 150 },
] as const;
const BIG_PACK = 25;
/** Bullets whose hits spark. */
const SPARKS: ReadonlySet<DamageSource> = new Set(['car', 'squad', 'extra_barrel', 'war_drums', 'side_guns', 'drone_wingman']);
const HEAVY: ReadonlySet<LossCause> = new Set(['rammer', 'vehicle', 'chain', 'boss']);
/** How much of a car rule's extra damage shows as bigger shots. */
const SHOT_GROWTH = 0.45;

type EventOf<T extends RunEvent['type']> = Extract<RunEvent, { type: T }>;

/** Draws a run and plays its events. Never changes it. */
export class RunView {
  readonly effects: Effects;
  private readonly projection = new Projection();
  private readonly road: RoadView;
  private readonly weather: Weather;
  private readonly gates: GateViews;
  private readonly packs: PackViews;
  private readonly obstacles: ObstacleViews;
  private readonly vehicles: VehicleViews;
  private readonly hazards: HazardViews;
  private readonly threats: ThreatViews;
  private readonly bosses: BossViews;
  private readonly enemyFlashes: EnemyFlashes;
  private readonly bullets: BulletViews;
  private readonly squad: SquadView;
  private readonly powers: PowerViews;
  private readonly flashes: PowerFlashes;
  private timeMs = 0;
  private freezeMs = 0;
  private sinceFreezeMs = Infinity;
  private blastsLeft = 0;
  private blastMs = 0;
  /** Doubled soldiers split off the squad; added ones run in from the roadside. */
  private passedMultiply = false;

  constructor(
    scene: Phaser.Scene,
    private readonly run: Run,
    lookId: LookId,
    private readonly hud: RunHud,
    /** Hears everything that happens, after it has been drawn. */
    private readonly listen: (event: RunEvent) => void,
  ) {
    ensureDigits(scene);
    const { projection } = this;
    const look = LOOKS[lookId];
    this.effects = new Effects(scene, look.dust);
    this.road = new RoadView(scene, projection, lookId);
    this.weather = new Weather(scene, look);
    this.gates = new GateViews(scene, projection, run.gates);
    this.packs = new PackViews(scene, projection, this.effects, look.light);
    this.obstacles = new ObstacleViews(scene, projection, run.barricades, look.light);
    this.vehicles = new VehicleViews(scene, projection, look.light);
    this.hazards = new HazardViews(scene, projection, this.effects, look.light);
    this.threats = new ThreatViews(scene, projection);
    this.bosses = new BossViews(scene, projection, this.effects, look.light);
    this.enemyFlashes = new EnemyFlashes(projection, this.effects, (ms) => this.hold(ms));
    const rig = CAR_RIGS[run.car.definition.id];
    this.bullets = new BulletViews(scene, projection, this.effects, rig.gun.shot);
    this.squad = new SquadView(scene, projection, this.effects, run, look.light);
    this.powers = new PowerViews(scene, projection, run, rig, look.light);
    this.flashes = new PowerFlashes(run, projection, this.effects, this.powers);
    this.update(0, 1);
  }

  /** Time the sim may advance this frame: none while a big moment holds the picture. */
  takeFreeze(dtMs: number): number {
    if (this.freezeMs <= 0) {
      this.sinceFreezeMs += dtMs;
      return dtMs;
    }
    this.freezeMs -= dtMs;
    return 0;
  }

  update(dtMs: number, alpha: number): void {
    const { run } = this;
    this.timeMs += dtMs;
    for (const event of run.drainEvents()) {
      if (event.type === 'bossEntered') this.hud.announceBoss(event.id);
      this.play(event);
      this.listen(event);
    }
    this.blowUp(dtMs);
    this.road.update(lerp(run.prevDistance, run.distance, alpha), this.timeMs);
    this.weather.update(dtMs, this.timeMs);
    this.gates.update(dtMs, alpha, run.car.x);
    const frame = { dtMs, timeMs: this.timeMs, alpha };
    this.threats.update(frame, run);
    this.obstacles.update(frame, run.crates.list, run.car.x);
    this.hazards.update(frame, run.hazards);
    this.vehicles.update(frame, run);
    this.bosses.update(frame, run.bosses.fight);
    // Once it is over, raiders stop where they are.
    this.packs.update(run.phase === 'ended' ? { ...frame, dtMs: 0 } : frame, run.packs);
    this.squad.update(dtMs, this.timeMs, alpha, run);
    this.bullets.update(run.guns.bullets, dtMs, alpha, 1 + (run.rule.damage - 1) * SHOT_GROWTH, (soldier, z) => this.squad.strayOf(soldier, z));
    this.powers.update(dtMs, this.timeMs, alpha, this.squad.carView);
    this.flashes.update(dtMs);
    this.enemyFlashes.update(dtMs);
    this.effects.update(dtMs);
  }

  /** Small freezes keep their distance: several in a row would only look like a slow phone. */
  private hold(ms: number): void {
    if (ms < BIG_FREEZE_MS && this.sinceFreezeMs < FREEZE_REST_MS) return;
    this.freezeMs = Math.max(this.freezeMs, ms);
    this.sinceFreezeMs = 0;
  }

  private play(event: RunEvent): void {
    const { effects } = this;
    if (this.flashes.play(event) || this.enemyFlashes.play(event)) return;
    switch (event.type) {
      case 'damage':
        return this.hit(event);
      case 'squadShot':
        return this.squad.fired(event.soldier);
      case 'packParted':
        return this.packs.part(event);
      case 'gateCharged':
        return this.gates.bump(event.id, event.side, event.turnedGood);
      case 'gatePassed':
        return this.passGate(event);
      case 'soldiersGained':
        this.squad.joined(event.count, event.cause, this.passedMultiply);
        return this.flashes.brought(event);
      case 'soldiersLost':
        this.squad.lost(event.x, event.z);
        if (HEAVY.has(event.cause)) effects.jolt(0.8);
        else if (event.cause === 'pack') effects.jolt(0.3);
        return;
      case 'overdrive':
        return this.hud.announce('OVERDRIVE!', 1100);
      case 'packBeaten': {
        const [x, y] = this.at(event.x, event.z);
        effects.ring(x, y, 60 + event.size * 2, COLORS.enemyLight);
        if (event.size >= BIG_PACK) {
          effects.jolt(0.7);
          this.hold(FREEZE_MS.bigPack);
        }
        return;
      }
      case 'crateCracked': {
        const crate = this.run.crates.list.find(({ id }) => id === event.id);
        if (crate === undefined) return;
        const [x, y] = this.at(crate.x, crate.z);
        effects.scatter(DEBRIS.crate, x, y, 3 + event.stage, 380);
        effects.jolt(0.25);
        return;
      }
      case 'crateBroken': {
        const [x, y] = this.at(event.x, event.z);
        effects.scatter(DEBRIS.crate, x, y, 18, 620);
        effects.glow(x, y, 120, COLORS.powerLight, 260);
        effects.ring(x, y, 170, COLORS.powerLight);
        effects.jolt(0.6);
        this.hold(FREEZE_MS.crate);
        return;
      }
      case 'crateCrashed': {
        const [x, y] = this.at(event.x, event.z);
        effects.scatter(DEBRIS.crate, x, y, 10, 420);
        effects.jolt(0.6);
        return;
      }
      case 'carHit':
        this.squad.hurt();
        effects.jolt(0.55);
        return;
      case 'packCrushed': {
        const [x, y] = this.at(event.x, event.z);
        effects.ring(x, y, 130, COLORS.playerLight, 240);
        effects.burst(x, y, 10, COLORS.playerLight, 520, 0.6);
        effects.jolt(0.6);
        return;
      }
      case 'closeCall': {
        const [x, y] = this.at(this.run.car.x, 0);
        effects.ring(x, y, 84 + event.level * 10, COLORS.player, 260);
        return;
      }
      case 'closeCallsLost': {
        const [x, y] = this.at(this.run.car.x, 0);
        effects.ring(x, y, 120, COLORS.bad, 320);
        return;
      }
      case 'chargeStarted':
        effects.jolt(0.7);
        return this.hud.announce('CHARGE!', 1000);
      case 'barricadeBroken': {
        const y = this.projection.y(40);
        const x = this.projection.x(event.x, 0);
        effects.scatter(DEBRIS.barricade, x, y, 12, 700);
        this.hud.announce(`LINE ${event.index + 1}`, 1500);
        // Clean through the gap keeps its flow; a whole wall is felt.
        if (event.weak) {
          effects.ring(x, y, 170, COLORS.good, 260);
          effects.burst(x, y, 12, COLORS.goodLight, 700, 0.7);
          effects.jolt(0.4);
        } else {
          effects.jolt(1);
          this.hold(FREEZE_MS.barricade);
        }
        return;
      }
      case 'barricadeHeld':
        this.explode(this.projection.x(event.x, 0), this.projection.y(50), 160);
        return;
      case 'runEnded':
        if (event.reason === 'wrecked') {
          this.squad.wreck();
          this.blastsLeft = WRECK_BLASTS.length;
          this.blastMs = 0;
        }
        this.hold(FREEZE_MS.end);
        return;
      case 'cardPicked': {
        // The power goes into the car.
        const [x, y] = this.at(this.run.car.x, 0);
        effects.glow(x, y, 130, COLORS.powerLight, 300);
        effects.ring(x, y, 190, COLORS.power, 380);
        effects.burst(x, y, 14, COLORS.powerLight, 560, 0.7);
        return;
      }
      case 'draftOpened':
        return;
      default:
        // The rest belong to powers and were played above.
        return;
    }
  }

  /** A car goes up in several bangs, not one. */
  private blowUp(dtMs: number): void {
    if (this.blastsLeft === 0) return;
    this.blastMs += dtMs;
    const next = WRECK_BLASTS[WRECK_BLASTS.length - this.blastsLeft]!;
    if (this.blastMs < next.atMs) return;
    this.blastsLeft -= 1;
    this.explode(this.projection.x(this.run.car.x, 0) + next.x, this.projection.carY + next.y, next.radius);
  }

  private at(x: number, z: number): readonly [number, number] {
    return [this.projection.x(x, z), this.projection.y(z)];
  }

  private explode(x: number, y: number, radius: number): void {
    this.effects.explode(x, y, radius * 0.75, DEBRIS.vehicle, 14);
    this.effects.ring(x, y, radius, COLORS.enemyLight);
    this.effects.jolt(1);
  }

  private hit(event: EventOf<'damage'>): void {
    const [x, y] = this.at(event.x, event.z);
    this.flashes.hit(event);
    if (SPARKS.has(event.source)) this.effects.spark(x, y, event.source === 'car');
    if (event.target === 'pack') {
      this.packs.hit(event.id, event.x);
    } else if (event.target === 'crate' || event.target === 'barricade') {
      this.obstacles.flash(event.target, event.id);
    } else if (event.target === 'hazard') {
      this.hazards.flash(event.id);
    } else if (event.target === 'boss') {
      this.bosses.hit();
      this.effects.damage(event.id, event.amount, x, y);
    } else if (event.target !== 'gate' && event.target !== 'bomb') {
      this.vehicles.flash(event.target, event.id);
      this.effects.damage(event.id, event.amount, x, y);
    }
  }

  private passGate(event: EventOf<'gatePassed'>): void {
    const { effects } = this;
    const good = isGoodGate(event.value);
    const multiplied = event.value.op === 'times';
    this.passedMultiply = multiplied;
    const x = this.projection.x(event.x, 0);
    const y = this.projection.carY;
    const color = good ? COLORS.good : COLORS.bad;
    // Over the squad itself, so it never covers what is coming next.
    effects.number(x, y - 30, gateLabel(event.value), good ? COLORS.goodLight : 0xfca5a5, multiplied ? 170 : 120, 650, 60);
    effects.ring(x, y, multiplied ? 300 : 190, color, 420);
    effects.burst(x, y, multiplied ? 34 : 16, color, multiplied ? 900 : 600, 0.8);
    if (multiplied) {
      effects.jolt(0.7);
      this.hold(FREEZE_MS.multiply);
    } else if (!good) {
      effects.jolt(0.5);
    }
  }
}
