import type { DamageSource, RunEvent } from '../../sim/run/events';
import type { Run } from '../../sim/run/Run';
import { DEBRIS, type Effects, type Spot } from './Effects';
import { COLORS } from '../art/palette';
import type { PowerViews } from './PowerViews';
import type { Projection } from './Projection';

/** Shares of a blast's reach that its fireball fills. The ring always shows all of it. */
const FIREBALL: Partial<Record<DamageSource, number>> = {
  car: 0.55,
  mortar_crew: 0.7,
  volatile_cargo: 0.65,
  last_stand: 0.45,
};
/** Things that can happen many times a second show at most this often. */
const PAUSE_MS = { lastStand: 120, skull: 420, bounce: 34, charge: 110, gear: 200, crosshair: 260, cross: 240 } as const;
const RECRUIT_PAUSE_MS = 160;
type Rare = keyof typeof PAUSE_MS;

/** Plays the moments of powers: strikes, blasts, throws and blocks. */
export class PowerFlashes {
  private readonly waitMs: Record<Rare, number> = { lastStand: 0, skull: 0, bounce: 0, charge: 0, gear: 0, crosshair: 0, cross: 0 };

  /** Recruits come one by one, so they are added up and shown together. */
  private recruits = 0;
  private recruitsMs = 0;

  constructor(
    private readonly run: Run,
    private readonly projection: Projection,
    private readonly effects: Effects,
    private readonly views: PowerViews,
  ) {}

  update(dtMs: number): void {
    for (const key of Object.keys(this.waitMs) as Rare[]) this.waitMs[key] = Math.max(0, this.waitMs[key] - dtMs);
    if (this.recruits === 0) return;
    this.recruitsMs -= dtMs;
    if (this.recruitsMs > 0) return;
    const [x, y] = this.at({ x: this.run.car.x, z: 0 });
    this.effects.number(x - 96, y - 20, `+${this.recruits}`, COLORS.goodLight, 56, 700, 60);
    this.recruits = 0;
  }

  /** Extra signs on ordinary hits, for powers that only change what a hit does. */
  hit(event: Extract<RunEvent, { type: 'damage' }>): void {
    const [x, y] = this.at(event);
    if (event.source === 'executioner' && this.now('skull')) this.effects.mark('skullMark', x + 30, y - 44, 1.1, 460, 34);
    if (event.target === 'gate' && this.run.powers.level('gate_jammer') > 0 && this.now('charge')) {
      const side = (Math.random() - 0.5) * 90;
      this.effects.mark('chevron', x + side, y + 12, 0.6, 340, 70, COLORS.goodLight, Math.PI);
    }
  }

  /** Soldiers that a power brought: a cross for the medic, a running total for the recruiter. */
  brought({ cause, count }: Extract<RunEvent, { type: 'soldiersGained' }>): void {
    const [x, y] = this.at({ x: this.run.car.x, z: 0 });
    if (cause === 'field_medic' && this.now('cross')) this.effects.mark('medicCross', x + 78, y - 30, 1.2, 620, 60);
    if (cause !== 'recruiter') return;
    this.recruits += count;
    this.recruitsMs = RECRUIT_PAUSE_MS;
  }

  /** Returns false for events that are not about powers. */
  play(event: RunEvent): boolean {
    const { effects, projection } = this;
    const car: Spot = [projection.x(this.run.car.x, 0), projection.carY];
    switch (event.type) {
      case 'teslaStrike':
        for (const point of event.points) {
          const [x, y] = this.at(point);
          effects.bolt(car[0], car[1] - 14, x, y);
          effects.glow(x, y, 70, COLORS.spark);
        }
        return true;
      case 'empPulse':
        effects.wave(projection.centerX, car[1], 0, projection.centerX * 1.75, COLORS.spark, 420);
        effects.ring(...car, 210, COLORS.spark, 380);
        return true;
      case 'lanceStarted':
        effects.jolt(0.35);
        effects.glow(car[0], car[1] - 90, 110, COLORS.playerLight, 240);
        return true;
      case 'streak':
        if (event.source !== 'ricochet' || this.now('bounce')) {
          effects.streak(...this.at(event.from), ...this.at(event.to), COLORS.playerLight, 150);
        }
        return true;
      case 'sniperShot': {
        const [x, y] = this.at(event.to);
        effects.streak(...this.at(event.from), x, y, COLORS.white, 190);
        if (this.now('crosshair')) effects.mark('crosshair', x, event.pierces ? y + 60 : y, 0.9, 300);
        return true;
      }
      case 'lobbed': {
        const bottle = event.what === 'molotov';
        const size = event.what === 'split' ? 0.45 : bottle ? 0.8 : 0.75;
        effects.lob(bottle ? 'molotov' : 'shell', size, bottle ? 0.018 : 0, this.at(event.from), this.at(event.to), event.flightMs);
        return true;
      }
      case 'explosion':
        this.explode(event);
        return true;
      case 'blocked':
        this.block(event);
        return true;
      case 'plateReady':
        effects.ring(car[0], car[1], 90, COLORS.player, 260);
        return true;
      case 'salvaged':
        if (this.now('gear')) effects.fetch('salvageGear', ...this.at(event), ...car);
        return true;
      case 'ramHit': {
        const [x, y] = this.at(event);
        effects.burst(x, y, 12, COLORS.playerLight, 620, 0.6);
        effects.ring(x, y, 110, COLORS.playerLight, 220);
        effects.jolt(0.5);
        return true;
      }
      default:
        return false;
    }
  }

  private explode({ x, z, radius, source }: Extract<RunEvent, { type: 'explosion' }>): void {
    if (source === 'last_stand' && !this.now('lastStand')) return;
    const place = this.at({ x, z });
    this.effects.ring(...place, radius, COLORS.playerLight, 260);
    const ball = FIREBALL[source];
    if (ball !== undefined) this.effects.explode(...place, radius * ball);
    else this.effects.burst(...place, 16, COLORS.player, radius * 3.5, 0.7);
  }

  private block({ by, x, z }: Extract<RunEvent, { type: 'blocked' }>): void {
    const { effects } = this;
    if (by === 'riot_shields') {
      this.views.flashShields();
      return;
    }
    const [sx, sy] = this.at({ x, z: Math.max(40, z) });
    if (by === 'drone_wingman') effects.bolt(...this.views.dronePlace, sx, sy);
    else effects.scatter(DEBRIS.plate, sx, sy, 7, 520);
    effects.ring(sx, sy, 130, COLORS.player, 300);
    effects.glow(sx, sy, 90, COLORS.playerLight, 220);
    effects.jolt(0.45);
  }

  private at({ x, z }: { readonly x: number; readonly z: number }): Spot {
    return [this.projection.x(x, z), this.projection.y(z)];
  }

  /** True at most once per pause. */
  private now(what: Rare): boolean {
    if (this.waitMs[what] > 0) return false;
    this.waitMs[what] = PAUSE_MS[what];
    return true;
  }
}
