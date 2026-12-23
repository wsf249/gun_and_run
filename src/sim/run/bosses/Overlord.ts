import { LANES, OVERLORD } from '../../content/enemies';
import { ROAD_HALF_WIDTH, SIGHT, clamp } from '../../geometry';
import { approach } from '../enemies/Vehicles';
import { BossFight, nearestLane, type BossPart, type BossSection, type BossStrength, type BossWorld } from './BossFight';

type Act =
  | 'track' | 'aim' | 'fire'
  | 'closed' | 'salvo' | 'open'
  | 'stalk' | 'slamAim' | 'slam' | 'overheat'
  | 'between';

export interface Turret {
  readonly part: BossPart;
  alive: boolean;
  /** Where on the car's row it points. */
  aimX: number;
  firing: boolean;
}

/** A section that has come off and rolls back past you. */
export interface LooseSection {
  readonly index: number;
  x: number;
  z: number;
  prevX: number;
  prevZ: number;
  readonly goalX: number;
  hasHit: boolean;
}

const [TURRETS, RACK, CAB] = [0, 1, 2] as const;
/** On the way in it overtakes you on the side of the road you are not on. */
const PASS_X = ROAD_HALF_WIDTH - OVERLORD.halfWidth - 6;
/** Its nose is just below the screen. */
const START_Z = -1200;
/** Shares of the way in: only the warning, then the pass, then moving over. */
const [WAIT, PASS] = [0.22, 0.8] as const;
const PULL_BACK_SPEED = 330;
const MUZZLE_Z = 40;

/**
 * An armoured road train that drives away from you, so its sections are fought back to front:
 * turrets, bomb rack, cab. Each lost section rolls back down the road while the rest pulls ahead
 * and a gate pair comes by.
 */
export class Overlord extends BossFight<Act> {
  readonly id = 'overlord';
  /** The section nearest you, and the one being fought. `z` is its middle. */
  section: 0 | 1 | 2 = TURRETS;
  readonly turrets: readonly [Turret, Turret];
  loose: LooseSection | null = null;
  /** The bomb rack or the engine is open. */
  exposed = false;
  private readonly full: readonly number[];
  private part: BossPart | null = null;
  private shooters: readonly Turret[] = [];
  private turn = 0;
  private fired = 0;
  private goalX = 0;
  private readonly passX: number;
  /** Has already run into you on its way in. */
  private passed = false;
  private freeLane = 1;
  private brokeOffMs = 0;

  constructor(world: BossWorld, strength: BossStrength) {
    super(world, strength, 'track', OVERLORD.enterMs, OVERLORD.dyingMs);
    this.full = OVERLORD.health.map((share) => strength.health * share);
    this.passX = world.car.x > 0 ? -PASS_X : PASS_X;
    this.x = this.passX;
    this.z = START_Z;
    const turret = (index: number): Turret => ({
      part: this.addPart(index, this.full[TURRETS]! / 2, (index === 0 ? -1 : 1) * OVERLORD.turretX, 0, OVERLORD.turretHalfWidth, OVERLORD.halfLength, 1),
      alive: true,
      aimX: 0,
      firing: false,
    });
    this.turrets = [turret(0), turret(1)];
  }

  protected override get rushAfterMs(): number {
    return OVERLORD.rushAfterMs;
  }

  get sections(): readonly BossSection[] {
    const left = [
      this.turrets.reduce((sum, { part }) => sum + part.health, 0),
      this.section < RACK ? this.full[RACK]! : this.section === RACK ? (this.part?.health ?? this.full[RACK]!) : 0,
      this.section < CAB ? this.full[CAB]! : (this.part?.health ?? this.full[CAB]!),
    ];
    return left.map((health, i) => ({ left: health, full: this.full[i]! }));
  }

  protected enter(t: number, dtMs: number): void {
    const { warnings, soldiers, formation } = this.world;
    if (this.attackId === 0) this.warn(this.passX);
    const passing = clamp((t - WAIT) / (PASS - WAIT), 0, 1);
    this.z = START_Z + (OVERLORD.holdZ - START_Z) * (1 - (1 - passing) ** 2);
    // Its tail is well ahead of you by now.
    if (passing === 1) this.x = approach(this.x, 0, (PASS_X / (OVERLORD.enterMs * (1 - PASS))) * dtMs);
    if (this.z - OVERLORD.halfLength > formation.front) return;
    warnings.lane(this.attackId * 4, this.passX, OVERLORD.halfWidth, SIGHT, 1);
    const nose = this.z + OVERLORD.spacing * 2 + OVERLORD.halfLength;
    if (nose < 0 || this.passed) return;
    const [left, right] = [this.x - OVERLORD.halfWidth, this.x + OVERLORD.halfWidth];
    this.passed = soldiers.sweep({ cause: 'boss', left, right, z: 0, most: OVERLORD.soldiers / 2, carDamage: OVERLORD.carDamage / 2 });
  }

  protected fight(ms: number): void {
    const dt = ms / 1000;
    this.stepLoose(dt);
    if (this.act === 'between') {
      // First ahead, then back within reach.
      const waited = this.phaseMs - this.brokeOffMs;
      const back = waited > OVERLORD.betweenMs * 0.62;
      this.z = approach(this.z, back ? OVERLORD.holdZ : OVERLORD.holdZ + OVERLORD.aheadZ, PULL_BACK_SPEED * dt);
      this.x = approach(this.x, 0, 160 * dt);
      if (waited >= OVERLORD.betweenMs && this.z === OVERLORD.holdZ) this.startSection();
      return;
    }
    if (this.section === TURRETS) this.fightTurrets(dt);
    else if (this.section === RACK) this.fightRack(dt);
    else this.fightCab(dt);
  }

  protected partLost(part: BossPart): boolean {
    if (this.section === TURRETS) {
      const turret = this.turrets[part.index]!;
      turret.alive = false;
      turret.firing = false;
      if (this.turrets.some(({ alive }) => alive)) {
        this.world.ctx.emit({ type: 'bossPartLost', id: this.id, index: TURRETS, left: 3, x: part.x, z: part.z });
        this.go('track');
        return false;
      }
    }
    this.part = null;
    this.exposed = false;
    const left = CAB - this.section;
    this.lost(this.section, left, this.x, this.z);
    if (left === 0) return true;
    this.breakOff();
    return false;
  }

  /** The wreck rolls back on the side you are not on; the rest pulls away. */
  private breakOff(): void {
    const { car, bombs, shots, offerGates } = this.world;
    const { x, z } = this;
    bombs.clear();
    shots.clear();
    const goalX = car.x > 0 ? -PASS_X : PASS_X;
    this.loose = { index: this.section, x, z, prevX: x, prevZ: z, goalX, hasHit: false };
    this.warn(goalX);
    this.section = this.section === TURRETS ? RACK : CAB;
    this.z += OVERLORD.spacing;
    this.prevZ += OVERLORD.spacing;
    this.brokeOffMs = this.phaseMs;
    this.go('between');
    offerGates();
  }

  private startSection(): void {
    const rack = this.section === RACK;
    const armor = rack ? OVERLORD.rackArmor : OVERLORD.coreArmor;
    this.part = this.addPart(0, this.full[this.section]!, 0, 0, OVERLORD.halfWidth, OVERLORD.halfLength, armor);
    this.go(rack ? 'closed' : 'stalk');
  }

  private stepLoose(dt: number): void {
    const { loose } = this;
    if (loose === null) return;
    const { warnings, soldiers, ctx, formation } = this.world;
    loose.prevX = loose.x;
    loose.prevZ = loose.z;
    loose.x = approach(loose.x, loose.goalX, 170 * dt);
    loose.z -= ctx.mode.roadSpeed * 0.95 * dt;
    if (!loose.hasHit && loose.z > 0) {
      warnings.lane(this.attackId * 4, loose.goalX, OVERLORD.halfWidth, loose.z, 1 - loose.z / OVERLORD.holdZ);
    }
    if (!loose.hasHit && formation.touches(loose.x, loose.z, OVERLORD.halfWidth, OVERLORD.halfLength)) {
      const [left, right] = [loose.x - OVERLORD.halfWidth, loose.x + OVERLORD.halfWidth];
      loose.hasHit = soldiers.sweep({ cause: 'boss', left, right, z: loose.z, most: OVERLORD.soldiers, carDamage: OVERLORD.carDamage });
    }
    if (loose.z < -700) this.loose = null;
  }

  private setExposed(on: boolean): void {
    if (on && !this.exposed) this.expose();
    this.exposed = on;
    if (this.part !== null) this.part.armor = on ? 1 : this.section === RACK ? OVERLORD.rackArmor : OVERLORD.coreArmor;
  }

  // Turrets: each locks a line across the road, then fires along it.

  private fightTurrets(dt: number): void {
    const { car, warnings } = this.world;
    const alive = this.turrets.filter((turret) => turret.alive);
    switch (this.act) {
      case 'track':
        for (const turret of alive) turret.aimX = approach(turret.aimX, car.x, 900 * dt);
        if (this.actMs < OVERLORD.trackMs) return;
        this.lockTurrets(alive);
        return;
      case 'aim':
      case 'fire': {
        const progress = this.act === 'fire' ? 1 : this.actMs / OVERLORD.aimMs;
        for (const { part, aimX } of this.shooters) {
          warnings.slant(this.attackId * 4 + part.index, part.x, part.z, aimX, OVERLORD.aimHalfWidth, progress);
        }
        if (this.act === 'fire') return this.fireTurrets();
        if (this.actMs < OVERLORD.aimMs) return;
        this.fired = 0;
        for (const turret of this.shooters) turret.firing = true;
        this.go('fire');
        return;
      }
      default:
        this.go('track');
    }
  }

  private lockTurrets(alive: readonly Turret[]): void {
    const { car } = this.world;
    this.turn += 1;
    const half = this.sections[TURRETS]!.left < this.full[TURRETS]! * 0.6;
    const both = alive.length === 2 && (half || this.turn % 3 === 0);
    this.shooters = both ? alive : [alive[this.turn % alive.length]!];
    const reach = ROAD_HALF_WIDTH - 50;
    this.shooters.forEach((turret, i) => {
      // The second one covers where you would rather go, and always leaves the other side free.
      const aside = i === 0 ? 0 : (car.x > 0 ? -1 : 1) * 210;
      turret.aimX = clamp(car.x + aside, -reach, reach);
    });
    this.go('aim');
    this.warn(this.shooters[0]!.aimX);
  }

  private fireTurrets(): void {
    const { shots } = this.world;
    const due = Math.min(OVERLORD.volleys, Math.floor((this.actMs / OVERLORD.fireMs) * OVERLORD.volleys) + 1);
    while (this.fired < due) {
      this.fired += 1;
      for (const { part, aimX } of this.shooters) {
        // From the muzzle, along the very line that was marked.
        const slope = (aimX - part.x) / part.z;
        for (const side of [-1, 1]) shots.fire(part.x + slope * MUZZLE_Z + side * 14, part.z - MUZZLE_Z, slope * OVERLORD.shotSpeed, OVERLORD.shotSpeed);
      }
    }
    if (this.actMs < OVERLORD.fireMs) return;
    for (const turret of this.turrets) turret.firing = false;
    this.go('track');
  }

  // Bomb rack: salvos that leave one lane free, a different one each time.

  private fightRack(dt: number): void {
    this.x = approach(this.x, this.goalX, 90 * dt);
    const enraged = this.part!.health < this.full[RACK]! * 0.5;
    switch (this.act) {
      case 'closed':
        if (this.actMs < OVERLORD.rackClosedMs) return;
        this.fired = 0;
        this.setExposed(true);
        this.go('salvo');
        return;
      case 'salvo':
        if (this.actMs < this.fired * OVERLORD.salvoGapMs) return;
        this.salvo();
        if (this.fired >= OVERLORD.salvos + (enraged ? 1 : 0)) this.go('open');
        return;
      case 'open':
        if (this.actMs < OVERLORD.rackOpenMs) return;
        this.setExposed(false);
        this.goalX = this.world.rng.pick([-80, 0, 80]);
        this.dropMines();
        this.go('closed');
        return;
      default:
        this.go('closed');
    }
  }

  private salvo(): void {
    const { rng, bombs, car } = this.world;
    this.fired += 1;
    const here = nearestLane(car.x);
    // Never more than one lane away.
    this.freeLane = here === 1 ? rng.pick([0, 2]) : 1;
    this.warn(this.x);
    LANES.forEach((x, lane) => {
      if (lane !== this.freeLane) bombs.throw({ x: this.x + (lane - 1) * 40, z: this.z }, x);
    });
  }

  private dropMines(): void {
    const { hazards, rng } = this.world;
    const free = rng.int(0, 2);
    LANES.forEach((x, lane) => {
      if (lane !== free) hazards.mine(x + rng.float(-40, 40), this.z - OVERLORD.halfLength, this.full[RACK]!);
    });
  }

  // Cab: brakes hard into you, and its engine glows open while it recovers.

  private fightCab(dt: number): void {
    const { car, warnings, ctx, packs } = this.world;
    const enraged = this.part!.health < this.full[CAB]! * 0.5;
    switch (this.act) {
      case 'stalk':
        this.z = approach(this.z, OVERLORD.holdZ, PULL_BACK_SPEED * dt);
        if (this.actMs < OVERLORD.stalkMs) return;
        this.turn += 1;
        this.goalX = clamp(car.x, -OVERLORD.slamX, OVERLORD.slamX);
        if (Math.abs(this.goalX) < 90) this.goalX = this.world.rng.pick([-1, 1]) * OVERLORD.slamX;
        this.warn(this.goalX);
        this.go('slamAim');
        return;
      case 'slamAim':
        this.x = approach(this.x, this.goalX, 420 * dt);
        warnings.lane(this.attackId * 4, this.goalX, OVERLORD.halfWidth, this.z - OVERLORD.halfLength, this.actMs / OVERLORD.slamWarnMs);
        if (this.actMs < OVERLORD.slamWarnMs) return;
        ctx.emit({ type: 'charging', by: this.id, x: this.goalX });
        this.go('slam');
        return;
      case 'slam': {
        warnings.lane(this.attackId * 4, this.goalX, OVERLORD.halfWidth, this.z, 1);
        this.z = approach(this.z, OVERLORD.slamZ, OVERLORD.slamSpeed * dt);
        if (this.z > OVERLORD.slamZ) return;
        const [left, right] = [this.x - OVERLORD.halfWidth, this.x + OVERLORD.halfWidth];
        this.world.soldiers.sweep({ cause: 'boss', left, right, z: 50, most: OVERLORD.soldiers, carDamage: OVERLORD.carDamage });
        ctx.emit({ type: 'bossSlammed', id: this.id, x: this.x, z: this.z - OVERLORD.halfLength });
        this.setExposed(true);
        // Every other time raiders come to its help from the free side.
        if (this.turn % 2 === 0 || enraged) {
          packs.spawn(this.goalX > 0 ? -170 : 170, SIGHT, this.world.packSize(enraged ? 0.6 : 0.45), 'raider', this.softness);
        }
        this.go('overheat');
        return;
      }
      case 'overheat':
        this.z = approach(this.z, OVERLORD.holdZ - 60, 150 * dt);
        if (this.actMs < OVERLORD.overheatMs) return;
        this.setExposed(false);
        this.go('stalk');
        return;
      default:
        this.go('stalk');
    }
  }
}
